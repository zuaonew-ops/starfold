#!/usr/bin/env python3
"""Starfold relay: device registry + HTTP-over-WebSocket tunnel.

Only binds loopback. nginx on the public port routes:
  /relay/api/*  -> 127.0.0.1:10500
  /relay/agent  -> 127.0.0.1:10502 (WebSocket)
  /d/<id>/...    -> 127.0.0.1:10500 (raw HTTP tunnel, prefix stripped)
The device list is guarded by an optional server password kept in
/etc/dirwise-relay.conf (DIRWISE_RELAY_PASSWORD). Without that key the list
stays open, exactly like older builds. The tunnel itself needs a device token,
which the client only gets from the (now guarded) device list. The shared
directory is served by a separate File Browser instance; the server root is
never exposed by this relay.
"""
import asyncio
import hmac
import json
import os
import re
import threading
import time
from dataclasses import dataclass, field
from typing import Dict, Optional

import websockets

# 公网地址：部署时用环境变量覆盖（默认值是给模板用的示例主机名）。
PUBLIC_IP = os.environ.get("DIRWISE_RELAY_PUBLIC_IP", "relay.example.com")
PUBLIC_PORT = int(os.environ.get("DIRWISE_RELAY_PUBLIC_PORT", "10499"))
PUBLIC_SUFFIX = PUBLIC_IP + ".nip.io"
HTTP_HOST, HTTP_PORT = "127.0.0.1", 10500
WS_HOST, WS_PORT = "127.0.0.1", 10502
PATH_RE = re.compile(r"^/d/([a-z0-9]{6,32})(/.*)?$")
ID_RE = re.compile(r"^[a-z0-9]{6,32}$")

# 设备列表密码：只放在服务器配置文件里。每次请求按 mtime/size 检查，改完保存立即生效。
CONFIG_PATH = os.environ.get("DIRWISE_RELAY_CONFIG", "/etc/dirwise-relay.conf")
PASSWORD_HEADER = "x-dirwise-password"
_password_cache = {"key": None, "value": ""}
_password_lock = threading.Lock()


def relay_password() -> str:
    try:
        info = os.stat(CONFIG_PATH)
    except OSError:
        return os.environ.get("DIRWISE_RELAY_PASSWORD", "").strip()
    key = (info.st_mtime_ns, info.st_size)
    with _password_lock:
        if _password_cache["key"] == key:
            return _password_cache["value"]
    value = ""
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as handle:
            for line in handle:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                name, _, raw = line.partition("=")
                if name.strip() == "DIRWISE_RELAY_PASSWORD":
                    value = raw.strip().strip('"').strip("'")
    except OSError:
        value = ""
    with _password_lock:
        _password_cache["key"] = key
        _password_cache["value"] = value
    return value

# 服务器共享盘：作为一台合成设备出现在设备列表里，客户端像连普通设备一样连它。
SHARE_DEVICE = {
    "id": "sharebox0001",
    "name": "服务器共享盘",
    "version": "2.0",
    "url": f"http://{PUBLIC_IP}:{PUBLIC_PORT}/share",
    "token": os.environ.get("DIRWISE_SHARE_TOKEN", "change-me-share-token"),
    "online": True,
    "share_url": f"http://{PUBLIC_IP}:{PUBLIC_PORT}/share/",
}


def log(*args):
    print(time.strftime("%Y-%m-%d %H:%M:%S"), *args, flush=True)


def frame(sid: int, data: bytes) -> bytes:
    return sid.to_bytes(4, "big") + data


def rewrite_request(header: bytes, new_path: str) -> bytes:
    text = header.decode("latin1")
    first, sep, rest = text.partition("\r\n")
    parts = first.split(" ", 2)
    if len(parts) != 3:
        return header
    return (f"{parts[0]} {new_path} {parts[2]}" + sep + rest).encode("latin1")


def http_redirect(location: str) -> bytes:
    return (
        "HTTP/1.1 301 Moved Permanently\r\n"
        f"Location: {location}\r\n"
        "Content-Length: 0\r\n"
        "Connection: close\r\n\r\n"
    ).encode("latin1")


@dataclass
class Stream:
    sid: int
    queue: asyncio.Queue = field(default_factory=lambda: asyncio.Queue(maxsize=256))
    opened: asyncio.Event = field(default_factory=asyncio.Event)
    error: Optional[str] = None


@dataclass
class Device:
    id: str
    name: str
    version: str
    token: str
    ws: object
    out: asyncio.Queue
    streams: Dict[int, Stream] = field(default_factory=dict)
    next_stream: int = 1
    connected_at: float = field(default_factory=time.time)

    def alloc(self) -> int:
        sid = self.next_stream
        self.next_stream = 1 if sid >= 0xFFFFFFFE else sid + 1
        return sid


devices: Dict[str, Device] = {}


async def sender(ws, q: asyncio.Queue):
    try:
        while True:
            msg = await q.get()
            await ws.send(msg)
    except asyncio.CancelledError:
        raise
    except Exception as exc:
        log("sender ended:", repr(exc))


def close_stream(stream: Stream):
    try:
        stream.queue.put_nowait(None)
    except asyncio.QueueFull:
        pass


async def agent_handler(ws):
    device = None
    sender_task = None
    try:
        raw = await asyncio.wait_for(ws.recv(), timeout=10)
        if not isinstance(raw, str):
            await ws.close(code=1008, reason="hello required")
            return
        hello = json.loads(raw)
        if not isinstance(hello, dict) or hello.get("t") != "hello":
            await ws.close(code=1008, reason="hello required")
            return
        did = str(hello.get("id") or "").lower()
        if not ID_RE.fullmatch(did):
            await ws.close(code=1008, reason="bad id")
            return
        name = str(hello.get("name") or did)[:64]
        version = str(hello.get("version") or "")[:32]
        token = str(hello.get("token") or "")[:128]

        old = devices.get(did)
        if old is not None and old.ws is not ws:
            try:
                await old.ws.close(code=1000, reason="replaced")
            except Exception:
                pass

        q = asyncio.Queue(maxsize=1024)
        device = Device(did, name, version, token, ws, q)
        devices[did] = device
        log("device online:", did, name, version)
        sender_task = asyncio.create_task(sender(ws, q))

        async for msg in ws:
            if isinstance(msg, str):
                try:
                    ctl = json.loads(msg)
                except Exception:
                    continue
                if not isinstance(ctl, dict):
                    continue
                sid = ctl.get("s")
                if not isinstance(sid, int):
                    continue
                stream = device.streams.get(sid)
                if stream is None:
                    continue
                kind = ctl.get("t")
                if kind == "open-ok":
                    stream.opened.set()
                elif kind == "error":
                    stream.error = str(ctl.get("msg") or "agent error")[:200]
                    stream.opened.set()
                elif kind == "close":
                    close_stream(stream)
            else:
                if len(msg) < 4:
                    continue
                sid = int.from_bytes(msg[:4], "big")
                stream = device.streams.get(sid)
                if stream is not None:
                    await stream.queue.put(bytes(msg[4:]))
    except asyncio.CancelledError:
        raise
    except Exception as exc:
        log("agent error:", repr(exc))
    finally:
        if sender_task is not None:
            sender_task.cancel()
        if device is not None and devices.get(device.id) is device:
            devices.pop(device.id, None)
            for stream in list(device.streams.values()):
                close_stream(stream)
            log("device offline:", device.id)
        try:
            await ws.close()
        except Exception:
            pass


def http_response(status: int, body: bytes, ctype: str = "text/plain; charset=utf-8") -> bytes:
    reason = {200: "OK", 204: "No Content", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found",
              405: "Method Not Allowed", 426: "Upgrade Required", 502: "Bad Gateway",
              504: "Gateway Timeout"}.get(status, "OK")
    return (
        f"HTTP/1.1 {status} {reason}\r\n"
        f"Content-Type: {ctype}\r\n"
        f"Content-Length: {len(body)}\r\n"
        "Access-Control-Allow-Origin: *\r\n"
        "Access-Control-Allow-Methods: GET, OPTIONS\r\n"
        "Access-Control-Allow-Headers: Content-Type, X-Dirwise-Password\r\n"
        "Cache-Control: no-store\r\n"
        "Connection: close\r\n\r\n"
    ).encode("latin1") + body


def parse_request(raw: bytes):
    text = raw.decode("latin1", "replace")
    lines = text.split("\r\n")
    parts = lines[0].split(" ", 2)
    if len(parts) < 2:
        raise ValueError("bad request line")
    method, path = parts[0], parts[1]
    headers = {}
    for line in lines[1:]:
        if ":" in line:
            key, value = line.split(":", 1)
            headers[key.strip().lower()] = value.strip()
    return method, path, headers


async def send_bytes(writer, payload: bytes):
    writer.write(payload)
    await writer.drain()


def devices_json() -> bytes:
    items = []
    for dev in sorted(devices.values(), key=lambda d: d.name.lower()):
        items.append({
            "id": dev.id,
            "name": dev.name,
            "version": dev.version,
            "url": f"http://{PUBLIC_IP}:{PUBLIC_PORT}/d/{dev.id}/",
            "token": dev.token,
            "online": True,
            "share_url": f"http://{PUBLIC_IP}:{PUBLIC_PORT}/share/",
        })
    items.append(dict(SHARE_DEVICE))
    items.sort(key=lambda d: d["name"].lower())
    return json.dumps({"devices": items}, ensure_ascii=False).encode("utf-8")


def password_ok(headers) -> bool:
    expected = relay_password()
    if not expected:
        return True
    got = headers.get(PASSWORD_HEADER, "")
    if not got:
        return False
    return hmac.compare_digest(expected.encode("utf-8"), got.encode("utf-8"))


async def handle_api(method: str, path: str, headers, writer):
    if method == "OPTIONS":
        await send_bytes(writer, http_response(204, b""))
        return
    if method != "GET":
        await send_bytes(writer, http_response(405, b"method not allowed"))
        return
    if not password_ok(headers):
        body = json.dumps({"error": "需要服务器密码。", "need_password": True},
                          ensure_ascii=False).encode("utf-8")
        await send_bytes(writer, http_response(401, body, "application/json; charset=utf-8"))
        return
    if path.startswith("/relay/api/devices"):
        await send_bytes(writer, http_response(200, devices_json(), "application/json; charset=utf-8"))
        return
    if path.startswith("/relay/api/health"):
        body = json.dumps({"ok": True, "devices": len(devices),
                           "password": bool(relay_password())}).encode()
        await send_bytes(writer, http_response(200, body, "application/json; charset=utf-8"))
        return
    await send_bytes(writer, http_response(404, "not found".encode()))


async def tunnel(reader, writer, header: bytes, device_id: str):
    dev = devices.get(device_id)
    if dev is None:
        body = (
            "<!doctype html><meta charset=utf-8><title>设备不在线</title>"
            "<body style='font:16px system-ui;background:#111;color:#eee;padding:40px'>"
            "<h2>设备不在线</h2><p>这台电脑的 Starfold 没有连接到中转服务器，或设备 ID 不对。</p>"
            "</body>"
        ).encode("utf-8")
        await send_bytes(writer, http_response(404, body, "text/html; charset=utf-8"))
        return
    sid = dev.alloc()
    stream = Stream(sid)
    dev.streams[sid] = stream
    try:
        await dev.out.put(json.dumps({"t": "open", "s": sid}))
    except Exception:
        dev.streams.pop(sid, None)
        await send_bytes(writer, http_response(502, b"relay queue closed"))
        return
    try:
        await asyncio.wait_for(stream.opened.wait(), timeout=6)
    except asyncio.TimeoutError:
        dev.streams.pop(sid, None)
        try:
            await dev.out.put(json.dumps({"t": "close", "s": sid}))
        except Exception:
            pass
        await send_bytes(writer, http_response(504, b"device did not answer"))
        return
    if stream.error:
        dev.streams.pop(sid, None)
        await send_bytes(writer, http_response(502, ("device error: " + stream.error).encode("utf-8")))
        return

    await dev.out.put(frame(sid, header))

    async def client_to_agent():
        try:
            while True:
                data = await reader.read(65536)
                if not data:
                    break
                await dev.out.put(frame(sid, data))
        except Exception:
            pass
        finally:
            try:
                await dev.out.put(json.dumps({"t": "close", "s": sid}))
            except Exception:
                pass

    async def agent_to_client():
        try:
            while True:
                data = await stream.queue.get()
                if data is None:
                    break
                writer.write(data)
                await writer.drain()
        except Exception:
            pass

    t1 = asyncio.create_task(client_to_agent())
    t2 = asyncio.create_task(agent_to_client())
    try:
        done, pending = await asyncio.wait({t1, t2}, return_when=asyncio.FIRST_COMPLETED)
        for task in pending:
            task.cancel()
        if pending:
            await asyncio.gather(*pending, return_exceptions=True)
    finally:
        dev.streams.pop(sid, None)
        try:
            await dev.out.put(json.dumps({"t": "close", "s": sid}))
        except Exception:
            pass
        try:
            writer.close()
            await writer.wait_closed()
        except Exception:
            pass


async def client_handler(reader, writer):
    try:
        header = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=15)
    except Exception:
        try:
            writer.close()
        except Exception:
            pass
        return
    try:
        method, path, headers = parse_request(header)
        if path.startswith("/relay/api/"):
            await handle_api(method, path, headers, writer)
            return
        path_only, _, query = path.partition("?")
        match = PATH_RE.match(path_only)
        if match:
            device_id = match.group(1)
            rest = match.group(2)
            if rest is None:
                target = f"/d/{device_id}/" + (("?" + query) if query else "")
                await send_bytes(writer, http_redirect(target))
                return
            new_path = rest + (("?" + query) if query else "")
            await tunnel(reader, writer, rewrite_request(header, new_path), device_id)
        else:
            await send_bytes(writer, http_response(404, b"not found"))
    except Exception as exc:
        log("client error:", repr(exc))
        try:
            await send_bytes(writer, http_response(400, b"bad request"))
        except Exception:
            pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def main():
    http_server = await asyncio.start_server(client_handler, HTTP_HOST, HTTP_PORT, limit=1024 * 1024)
    ws_server = await websockets.serve(
        agent_handler, WS_HOST, WS_PORT,
        max_size=16 * 1024 * 1024, max_queue=64,
        ping_interval=20, ping_timeout=20,
    )
    log(f"relay http on {HTTP_HOST}:{HTTP_PORT}, ws on {WS_HOST}:{WS_PORT}")
    await asyncio.gather(http_server.serve_forever(), ws_server.wait_closed())


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
