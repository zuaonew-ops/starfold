#!/usr/bin/env python3
# Starfold 共享盘服务：把 /srv/dirwise-shared 以"远程设备"的形式提供给 Starfold 客户端（可读可写），
# 同时保留浏览器里的只读浏览页（/share/）。
import html
import http.server
import hashlib
import hmac
import json
import mimetypes
import os
import re
import shutil
import sys
import threading
import time
import urllib.parse
import uuid

ROOT = os.path.realpath(os.environ.get("DIRWISE_SHARE_ROOT", "/srv/dirwise-shared"))
TRASH = os.path.realpath(os.environ.get("DIRWISE_SHARE_TRASH", "/srv/dirwise-trash"))
TOKEN = os.environ.get("DIRWISE_SHARE_TOKEN", "change-me-share-token")
PREFIX = "/share"
VROOT_NAME = "共享盘"
VROOT = "/" + VROOT_NAME
HOST = "127.0.0.1"
PORT = int(os.environ.get("DIRWISE_SHARE_PORT", "10503"))
MAX_TEXT_CHARS = 300_000
MAX_TEXT_BYTES = 4 * 1024 * 1024
MAX_SEARCH = 1000
HIDDEN_PREFIX = "."

# 网页访问密码：只存在服务器上。改 /etc/dirwise-share.conf 后下一次请求即生效，
# 不需要重启服务；密码一换，旧会话（Cookie）自动失效。
CONFIG_PATH = os.environ.get("DIRWISE_SHARE_CONFIG", "/etc/dirwise-share.conf")
COOKIE_NAME = "dirwise_share"
COOKIE_PATH = PREFIX
COOKIE_MAX_AGE = 10 * 365 * 24 * 3600  # 永久有效：十年
SESSION_SALT = b"dirwise-share-session-v1"
LOGIN_FAIL_LIMIT = 5
LOGIN_FAIL_PAUSE = 30


class ApiError(Exception):
    def __init__(self, status, message):
        Exception.__init__(self, message)
        self.status = status
        self.message = message


def log(*args):
    sys.stderr.write(" ".join(str(a) for a in args) + "\n")
    sys.stderr.flush()


def human_size(n):
    units = ["B", "KB", "MB", "GB", "TB"]
    v = float(n)
    for u in units:
        if v < 1024 or u == units[-1]:
            if u == "B":
                return "%d B" % int(v)
            return "%.1f %s" % (v, u)
        v /= 1024.0


def fmt_time(ts):
    return time.strftime("%Y-%m-%d %H:%M", time.localtime(ts))


def quote_path(rel):
    return PREFIX + "/" + urllib.parse.quote(rel, safe="/")


def split_vpath(raw):
    """客户端发来的路径（'\\共享盘\\a\\b' 或 '/共享盘/a/b'）→ 相对 ROOT 的部件列表。"""
    raw = (raw or "").replace("\\", "/")
    parts = [p for p in raw.split("/") if p]
    if parts and parts[0] == VROOT_NAME:
        parts = parts[1:]
    out = []
    for p in parts:
        if p == "..":
            raise ApiError(400, "路径不能包含 ..。")
        if p == ".":
            continue
        out.append(p)
    return out


def join_parts(parts):
    return "/".join(parts)


def vpath(parts):
    if not parts:
        return VROOT
    return VROOT + "/" + "/".join(parts)


def abs_of(parts):
    rel = join_parts(parts)
    target = os.path.realpath(os.path.join(ROOT, rel)) if rel else ROOT
    if target != ROOT and not target.startswith(ROOT + os.sep):
        raise ApiError(403, "无权访问该路径。")
    return target


def valid_name(name):
    if not isinstance(name, str) or name == "":
        raise ApiError(400, "名称不能为空。")
    if len(name.encode("utf-8")) > 255:
        raise ApiError(400, "名称太长。")
    if "/" in name or "\\" in name:
        raise ApiError(400, "名称不能包含斜杠。")
    if name in (".", ".."):
        raise ApiError(400, "名称无效。")
    if "\x00" in name:
        raise ApiError(400, "名称无效。")
    return name


def entry_of(parent_parts, name, st, is_dir, is_link):
    extension = None
    if not is_dir:
        suffix = os.path.splitext(name)[1]
        extension = suffix[1:].lower() or None
    return {
        "name": name,
        "path": vpath(parent_parts + [name]),
        "is_dir": is_dir,
        "size": 0 if is_dir else int(st.st_size),
        "modified": int(st.st_mtime),
        "created": int(st.st_ctime),
        "extension": extension,
        "hidden": name.startswith(HIDDEN_PREFIX),
        "is_symlink": is_link,
    }


def read_dir(parent_parts, show_hidden):
    target = abs_of(parent_parts)
    items = []
    with os.scandir(target) as it:
        for entry in it:
            if not show_hidden and entry.name.startswith(HIDDEN_PREFIX):
                continue
            try:
                is_dir = entry.is_dir(follow_symlinks=True)
                st = entry.stat(follow_symlinks=True)
            except OSError:
                continue
            items.append((is_dir, entry.name, st, entry.is_symlink()))
    items.sort(key=lambda item: (not item[0], item[1].lower(), item[1]))
    return [entry_of(parent_parts, name, st, is_dir, link) for is_dir, name, st, link in items]


def crumbs_of(parts):
    out = [{"name": VROOT_NAME, "path": VROOT}]
    for i in range(len(parts)):
        out.append({"name": parts[i], "path": vpath(parts[: i + 1])})
    return out


def disk_usage():
    st = os.statvfs(ROOT)
    total = st.f_blocks * st.f_frsize
    free = st.f_bavail * st.f_frsize
    return int(total), int(free)


def content_disposition(name):
    ascii_name = name.encode("ascii", "replace").decode("ascii").replace('"', "_")
    return 'attachment; filename="' + ascii_name + '"; filename*=UTF-8' + "''" + urllib.parse.quote(name)


def remove_any(target):
    if os.path.isdir(target) and not os.path.islink(target):
        shutil.rmtree(target)
    else:
        os.remove(target)


def move_to_trash(target, base_name):
    os.makedirs(TRASH, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    dest = os.path.join(TRASH, "%s-%s-%s" % (stamp, uuid.uuid4().hex[:8], base_name))
    shutil.move(target, dest)


# ------------------------------------------------------------------ 访问密码
# 密码只存在服务器上：优先读 CONFIG_PATH 里的 DIRWISE_SHARE_PASSWORD，没有文件时退回环境变量。
# 每个请求都会看一眼配置文件，改完保存即生效；密码一换，旧的登录 Cookie 自动失效。

_config_lock = threading.Lock()
_config_cache = {"key": None, "password": os.environ.get("DIRWISE_SHARE_PASSWORD", "")}
_login_lock = threading.Lock()
_login_fails = {}


def share_password():
    try:
        st = os.stat(CONFIG_PATH)
    except OSError:
        return os.environ.get("DIRWISE_SHARE_PASSWORD", "")
    key = (st.st_mtime_ns, st.st_size)
    with _config_lock:
        if _config_cache["key"] != key:
            password = ""
            try:
                with open(CONFIG_PATH, "r", encoding="utf-8") as handle:
                    for raw in handle:
                        text = raw.strip()
                        if not text or text.startswith("#") or "=" not in text:
                            continue
                        name, _, value = text.partition("=")
                        if name.strip() == "DIRWISE_SHARE_PASSWORD":
                            password = value.strip().strip("\"'")
            except OSError:
                password = ""
            _config_cache["key"] = key
            _config_cache["password"] = password
        return _config_cache["password"]


def session_value(password):
    return hmac.new(password.encode("utf-8"), SESSION_SALT, hashlib.sha256).hexdigest()


def safe_next(target, fallback=None):
    """登录后跳转目标只允许 /share/ 内部路径，挡掉 //host、../、反斜杠与绝对 URL。"""
    if fallback is None:
        fallback = PREFIX + "/"
    value = (target or "").strip()
    path = value.split("?", 1)[0].split("#", 1)[0]
    if not path or "\\" in path or "://" in path:
        return fallback
    if not (path == PREFIX or path.startswith(PREFIX + "/")):
        return fallback
    segments = path.split("/")
    if ".." in segments or "." in segments or "//" in path:
        return fallback
    return value


def login_blocked(ip):
    with _login_lock:
        fails, until = _login_fails.get(ip, (0, 0.0))
        return time.time() < until


def note_login_failure(ip):
    with _login_lock:
        fails, until = _login_fails.get(ip, (0, 0.0))
        fails += 1
        if fails >= LOGIN_FAIL_LIMIT:
            _login_fails[ip] = (0, time.time() + LOGIN_FAIL_PAUSE)
        else:
            _login_fails[ip] = (fails, until)


def clear_login_failures(ip):
    with _login_lock:
        _login_fails.pop(ip, None)


LOGIN_PAGE = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>需要密码 · Starfold 共享盘</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #1b1c1f; color: #e9eaed; font: 14px/1.5 "Microsoft YaHei UI", "Noto Sans CJK SC", sans-serif; }
.card { width: min(360px, calc(100vw - 32px)); padding: 28px; border: 1px solid #34363c; border-radius: 14px; background: #202226; box-shadow: 0 18px 50px rgba(0, 0, 0, .35); }
h1 { font-size: 18px; margin: 0 0 6px; font-weight: 600; }
p { margin: 0 0 18px; color: #9aa1aa; font-size: 13px; }
.error { margin: 0 0 14px; padding: 9px 12px; border-radius: 8px; background: rgba(240, 90, 90, .12); color: #ff9a9a; font-size: 12px; }
label { display: block; font-size: 12px; color: #9aa1aa; margin-bottom: 6px; }
input { width: 100%; height: 40px; padding: 0 12px; border-radius: 9px; border: 1px solid #3a3d44; background: #17181b; color: #e9eaed; font: inherit; }
input:focus { outline: none; border-color: #4c8df6; box-shadow: 0 0 0 3px rgba(76, 141, 246, .18); }
button { width: 100%; height: 40px; margin-top: 16px; border: 0; border-radius: 9px; background: #4c8df6; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
button:hover { background: #3f7ee3; }
footer { margin-top: 18px; color: #5b616a; font-size: 12px; text-align: center; }
</style>
</head>
<body>
<form class="card" method="post" action="@@PREFIX@@/login">
<h1>Starfold 共享盘</h1>
<p>这个链接需要访问密码，请输入服务器上设置的密码。</p>
@@ERROR@@
<input type="hidden" name="next" value="@@NEXT@@">
<label for="password">访问密码</label>
<input id="password" name="password" type="password" autocomplete="current-password" autofocus required>
<button type="submit">进入共享盘</button>
<footer>密码由服务器管理员在配置文件里设置</footer>
</form>
</body>
</html>
"""


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "StarfoldShare/2.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - - [%s] %s\n" % (self.client_address[0], self.log_date_time_string(), fmt % args))

    # ------------------------------------------------------------------ HTTP

    def do_HEAD(self):
        self.dispatch("HEAD")

    def do_GET(self):
        self.dispatch("GET")

    def do_POST(self):
        self.dispatch("POST")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Allow", "GET, HEAD, POST, OPTIONS")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def dispatch(self, method):
        parsed = urllib.parse.urlparse(self.path)
        try:
            raw = urllib.parse.unquote(parsed.path)
        except Exception:
            raw = parsed.path
        if not raw.startswith(PREFIX):
            self.send_error(404, "Not found")
            return
        rest = raw[len(PREFIX):]
        if rest.startswith("/api/"):
            query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
            try:
                self.handle_api(method, rest[len("/api"):], query)
            except ApiError as err:
                self.send_json(err.status, {"error": err.message})
            except Exception as exc:  # noqa: BLE001
                log("api error:", repr(exc))
                self.send_json(500, {"error": "服务器处理失败：%s" % exc})
            return
        if rest == "/login":
            if method == "POST":
                self.handle_login(parsed.query)
            elif method in ("GET", "HEAD"):
                self.render_login(method == "HEAD")
            else:
                self.send_error(405, "Method not allowed")
            return
        if rest in ("/logout", "/logout/"):
            if method not in ("GET", "HEAD", "POST"):
                self.send_error(405, "Method not allowed")
                return
            self.logout()
            return
        if method not in ("GET", "HEAD"):
            self.send_error(405, "Method not allowed")
            return
        if not self.is_authenticated():
            self.require_login(rest, parsed.query)
            return
        self.serve_browser(rest.lstrip("/"), parsed.query, method == "HEAD")

    def send_json(self, status, payload):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def send_bytes(self, status, data, ctype, disposition=None, extra=None):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if disposition:
            self.send_header("Content-Disposition", content_disposition(disposition))
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    # --------------------------------------------------------------- API

    def check_token(self):
        if not TOKEN:
            return
        if self.headers.get("X-Dirwise-Token", "") != TOKEN:
            raise ApiError(401, "共享盘令牌无效。")

    def handle_api(self, method, path, query):
        self.check_token()
        path = path or "/"
        if path == "/status":
            self.api_status()
        elif path == "/list":
            self.api_list(query)
        elif path == "/search":
            self.api_search(query)
        elif path == "/text":
            self.api_text(query)
        elif path == "/raw":
            self.api_raw(query)
        elif path == "/download":
            self.api_download(query)
        elif path == "/upload":
            if method != "POST":
                raise ApiError(405, "请使用 POST。")
            self.api_upload(query)
        elif path == "/mkdir":
            self.api_mkdir()
        elif path == "/rename":
            self.api_rename()
        elif path == "/delete":
            self.api_delete()
        elif path == "/transfer":
            self.api_transfer()
        else:
            raise ApiError(404, "未知接口。")

    def param(self, query, key, default=""):
        values = query.get(key)
        return values[0] if values else default

    def body_json(self):
        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError:
            raise ApiError(400, "请求体长度无效。")
        raw = self.rfile.read(length) if length > 0 else b""
        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except (ValueError, UnicodeDecodeError):
            raise ApiError(400, "请求体不是有效的 JSON。")
        if not isinstance(data, dict):
            raise ApiError(400, "请求体格式不正确。")
        return data

    def api_status(self):
        total, free = disk_usage()
        self.send_json(200, {
            "version": "2.0",
            "platform": "linux",
            "separator": "/",
            "home": VROOT,
            "roots": [{
                "id": "share",
                "path": VROOT,
                "label": VROOT_NAME,
                "kind": "network",
                "letter": None,
                "total_bytes": total,
                "free_bytes": free,
                "enabled": True,
                "missing": False,
            }],
        })

    def api_list(self, query):
        parts = split_vpath(self.param(query, "path"))
        show_hidden = self.param(query, "hidden") == "1"
        target = abs_of(parts)
        if not os.path.isdir(target):
            raise ApiError(404, "文件夹不存在。")
        entries = read_dir(parts, show_hidden)
        self.send_json(200, {
            "path": vpath(parts),
            "name": parts[-1] if parts else VROOT_NAME,
            "parent": vpath(parts[:-1]) if parts else None,
            "crumbs": crumbs_of(parts),
            "entries": entries,
        })

    def api_search(self, query):
        parts = split_vpath(self.param(query, "path"))
        text = self.param(query, "q").strip()
        show_hidden = self.param(query, "hidden") == "1"
        try:
            limit = int(self.param(query, "limit") or "200")
        except ValueError:
            limit = 200
        limit = max(1, min(limit, MAX_SEARCH))
        if not text:
            self.send_json(200, {"entries": [], "truncated": False})
            return
        base = abs_of(parts)
        if not os.path.isdir(base):
            raise ApiError(404, "文件夹不存在。")
        needle = text.lower()
        found = []
        truncated = False
        for current, dirs, files in os.walk(base, followlinks=False):
            dirs[:] = [d for d in dirs if show_hidden or not d.startswith(HIDDEN_PREFIX)]
            rel = os.path.relpath(current, base)
            rel_parts = [] if rel == "." else [p for p in rel.split(os.sep) if p]
            names = [(d, True) for d in dirs] + [(f, False) for f in files]
            for name, is_dir in names:
                if needle not in name.lower():
                    continue
                full = os.path.join(current, name)
                try:
                    st = os.stat(full, follow_symlinks=True)
                except OSError:
                    continue
                found.append(entry_of(parts + rel_parts, name, st, is_dir, os.path.islink(full)))
                if len(found) >= limit:
                    truncated = True
                    break
            if truncated:
                break
        self.send_json(200, {"entries": found, "truncated": truncated})

    def api_text(self, query):
        parts = split_vpath(self.param(query, "path"))
        target = abs_of(parts)
        if not os.path.isfile(target):
            raise ApiError(404, "文件不存在。")
        size = os.path.getsize(target)
        with open(target, "rb") as handle:
            raw = handle.read(MAX_TEXT_BYTES)
        try:
            text = raw.decode("utf-8")
            encoding = "utf-8"
        except UnicodeDecodeError:
            text = raw.decode("latin-1")
            encoding = "latin-1"
        truncated = size > len(raw) or len(text) > MAX_TEXT_CHARS
        if len(text) > MAX_TEXT_CHARS:
            text = text[:MAX_TEXT_CHARS]
        self.send_json(200, {
            "text": text,
            "encoding": encoding,
            "size": size,
            "truncated": truncated,
        })

    def api_raw(self, query):
        parts = split_vpath(self.param(query, "path"))
        target = abs_of(parts)
        if not os.path.isfile(target):
            raise ApiError(404, "文件不存在。")
        with open(target, "rb") as handle:
            data = handle.read()
        ctype = mimetypes.guess_type(target)[0] or "application/octet-stream"
        self.send_bytes(200, data, ctype)

    def api_download(self, query):
        parts = split_vpath(self.param(query, "path"))
        target = abs_of(parts)
        if not os.path.isfile(target):
            raise ApiError(404, "文件不存在。")
        self.send_file(target, self.param(query, "path"), self.command == "HEAD")

    def api_upload(self, query):
        dir_parts = split_vpath(self.param(query, "path"))
        name = valid_name(self.param(query, "name"))
        overwrite = self.param(query, "overwrite") == "1"
        target_dir = abs_of(dir_parts)
        if not os.path.isdir(target_dir):
            raise ApiError(404, "目标文件夹不存在。")
        try:
            length = int(self.headers.get("Content-Length") or "-1")
        except ValueError:
            length = -1
        if length < 0:
            raise ApiError(411, "缺少 Content-Length。")
        dest = os.path.join(target_dir, name)
        if os.path.exists(dest):
            if os.path.isdir(dest):
                raise ApiError(409, "同名文件夹已存在。")
            if not overwrite:
                raise ApiError(409, "目标文件夹中已有同名文件。")
        temp = dest + ".dwu-" + uuid.uuid4().hex[:8]
        remaining = length
        try:
            with open(temp, "wb") as handle:
                while remaining > 0:
                    chunk = self.rfile.read(min(262144, remaining))
                    if not chunk:
                        raise ApiError(400, "上传中断。")
                    handle.write(chunk)
                    remaining -= len(chunk)
            if os.path.exists(dest) and not os.path.isdir(dest):
                os.remove(dest)
            os.replace(temp, dest)
        except ApiError:
            if os.path.exists(temp):
                os.remove(temp)
            raise
        except OSError as exc:
            if os.path.exists(temp):
                os.remove(temp)
            raise ApiError(500, "无法保存文件：%s" % exc)
        self.send_json(200, {
            "ok": True,
            "path": vpath(dir_parts + [name]),
            "size": length,
        })

    def api_mkdir(self):
        data = self.body_json()
        dir_parts = split_vpath(str(data.get("path") or ""))
        name = valid_name(data.get("name"))
        target_dir = abs_of(dir_parts)
        if not os.path.isdir(target_dir):
            raise ApiError(404, "目标文件夹不存在。")
        dest = os.path.join(target_dir, name)
        if os.path.exists(dest):
            raise ApiError(409, "同名文件夹或文件已存在。")
        try:
            os.mkdir(dest)
        except OSError as exc:
            raise ApiError(500, "无法创建文件夹：%s" % exc)
        self.send_json(200, {"ok": True, "path": vpath(dir_parts + [name])})

    def api_rename(self):
        data = self.body_json()
        parts = split_vpath(str(data.get("path") or ""))
        if not parts:
            raise ApiError(403, "无法重命名共享根文件夹。")
        name = valid_name(data.get("name"))
        source = abs_of(parts)
        if not os.path.exists(source):
            raise ApiError(404, "项目不存在。")
        parent = os.path.dirname(source)
        dest = os.path.join(parent, name)
        if os.path.abspath(dest) != os.path.abspath(source) and os.path.exists(dest):
            raise ApiError(409, "同名项目已存在。")
        try:
            os.rename(source, dest)
        except OSError as exc:
            raise ApiError(500, "重命名失败：%s" % exc)
        self.send_json(200, {"ok": True, "path": vpath(parts[:-1] + [name])})

    def api_delete(self):
        data = self.body_json()
        raws = data.get("paths")
        if not isinstance(raws, list) or not raws:
            raise ApiError(400, "没有可删除的项目。")
        if len(raws) > 1000:
            raise ApiError(400, "一次最多删除 1000 个项目。")
        permanent = bool(data.get("permanent"))
        done = 0
        failed = []
        for raw in raws:
            try:
                parts = split_vpath(str(raw))
                if not parts:
                    raise ApiError(403, "无法删除共享根文件夹。")
                target = abs_of(parts)
                if not os.path.exists(target):
                    raise ApiError(404, "项目不存在。")
                if permanent:
                    remove_any(target)
                else:
                    move_to_trash(target, parts[-1])
                done += 1
            except ApiError as err:
                failed.append({"path": str(raw), "error": err.message})
            except OSError as exc:
                failed.append({"path": str(raw), "error": "删除失败：%s" % exc})
        self.send_json(200, {"ok": not failed, "done": done, "failed": failed})

    def api_transfer(self):
        data = self.body_json()
        raws = data.get("sources")
        if not isinstance(raws, list) or not raws:
            raise ApiError(400, "没有选择任何项目。")
        if len(raws) > 1000:
            raise ApiError(400, "一次最多移动或复制 1000 个项目。")
        dest_parts = split_vpath(str(data.get("dest") or ""))
        dest_dir = abs_of(dest_parts)
        if not os.path.isdir(dest_dir):
            raise ApiError(404, "目标文件夹不存在。")
        move_items = bool(data.get("move"))
        overwrite = bool(data.get("overwrite"))

        sources = []
        conflicts = []
        for raw in raws:
            parts = split_vpath(str(raw))
            if not parts:
                raise ApiError(403, "无法移动或复制共享根文件夹。")
            source = abs_of(parts)
            if not os.path.exists(source):
                raise ApiError(404, "项目不存在。")
            name = os.path.basename(source)
            if not overwrite and os.path.exists(os.path.join(dest_dir, name)):
                conflicts.append({"name": name, "path": vpath(dest_parts + [name])})
            sources.append((parts, source, name))
        if conflicts:
            self.send_json(409, {"error": "目标文件夹中已有同名项目。", "conflicts": conflicts})
            return

        done = 0
        failed = []
        for parts, source, name in sources:
            target = os.path.join(dest_dir, name)
            try:
                if os.path.exists(target):
                    remove_any(target)
                if move_items:
                    shutil.move(source, target)
                elif os.path.isdir(source) and not os.path.islink(source):
                    shutil.copytree(source, target, symlinks=True)
                else:
                    shutil.copy2(source, target, follow_symlinks=False)
                done += 1
            except (OSError, shutil.Error) as exc:
                failed.append({"path": vpath(parts), "error": "操作失败：%s" % exc})
        self.send_json(200, {"ok": not failed, "done": done, "failed": failed})

    # ------------------------------------------------------------ 访问密码

    def cookie_value(self, name):
        raw = self.headers.get("Cookie", "")
        for part in raw.split(";"):
            key, sep, value = part.strip().partition("=")
            if sep and key == name:
                return value
        return ""

    def is_authenticated(self):
        password = share_password()
        if not password:
            return True
        token = self.cookie_value(COOKIE_NAME)
        if not token:
            return False
        return hmac.compare_digest(token, session_value(password))

    def client_ip(self):
        forwarded = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return forwarded or self.client_address[0]

    def redirect(self, location, cookie=None):
        self.send_response(302)
        self.send_header("Location", location)
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def require_login(self, rest, query):
        target = PREFIX + rest
        if query:
            target += "?" + query
        self.redirect(PREFIX + "/login?next=" + urllib.parse.quote(target, safe=""))

    def logout(self):
        cookie = "%s=; Path=%s; Max-Age=0; HttpOnly; SameSite=Lax" % (COOKIE_NAME, COOKIE_PATH)
        self.redirect(PREFIX + "/login", cookie)

    def handle_login(self, query):
        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError:
            length = 0
        length = max(0, min(4096, length))
        raw = self.rfile.read(length) if length else b""
        form = urllib.parse.parse_qs(raw.decode("utf-8", "replace"), keep_blank_values=True)
        params = urllib.parse.parse_qs(query or "", keep_blank_values=True)
        next_target = safe_next((form.get("next") or params.get("next") or [""])[0])
        password = share_password()
        if not password:
            self.redirect(next_target)
            return
        ip = self.client_ip()
        if login_blocked(ip):
            self.render_login(False, "密码错误次数太多，请稍后再试。", 429, next_target)
            return
        supplied = (form.get("password") or [""])[0]
        if not hmac.compare_digest(supplied.encode("utf-8"), password.encode("utf-8")):
            note_login_failure(ip)
            self.render_login(False, "密码不正确，请重试。", 401, next_target)
            return
        clear_login_failures(ip)
        cookie = "%s=%s; Path=%s; Max-Age=%d; HttpOnly; SameSite=Lax" % (
            COOKIE_NAME, session_value(password), COOKIE_PATH, COOKIE_MAX_AGE)
        self.redirect(next_target, cookie)

    def render_login(self, head, error="", status=200, next_target=None):
        if next_target is None:
            next_target = PREFIX + "/"
        if self.is_authenticated():
            self.redirect(safe_next(next_target))
            return
        error_html = ('<p class="error">' + html.escape(error) + "</p>") if error else ""
        page = (LOGIN_PAGE
                .replace("@@PREFIX@@", PREFIX)
                .replace("@@ERROR@@", error_html)
                .replace("@@NEXT@@", html.escape(next_target, quote=True)))
        data = page.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if not head:
            self.wfile.write(data)

    # ------------------------------------------------------------ 浏览器页


    def serve_browser(self, rel, query, head):
        try:
            rel_parts = split_vpath(rel)
        except ApiError as err:
            self.send_error(err.status, err.message)
            return
        target = abs_of(rel_parts)
        if os.path.isdir(target):
            if not self.path.split("?")[0].endswith("/"):
                loc = quote_path(join_parts(rel_parts)) + "/"
                if query:
                    loc += "?" + query
                self.send_response(301)
                self.send_header("Location", loc)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            self.render_dir(target, rel_parts, head)
        elif os.path.isfile(target):
            self.send_file(target, join_parts(rel_parts), head)
        else:
            self.send_error(404, "Not found")

    def render_dir(self, target, rel_parts, head):
        rel = join_parts(rel_parts)
        try:
            entries = read_dir(rel_parts, True)
        except OSError:
            self.send_error(500, "Cannot read directory")
            return
        rows = []
        for entry in entries:
            child = (rel + "/" + entry["name"]) if rel else entry["name"]
            href = quote_path(child) + ("/" if entry["is_dir"] else "")
            kind = "文件夹" if entry["is_dir"] else (mimetypes.guess_type(entry["name"])[0] or "文件")
            size = "—" if entry["is_dir"] else human_size(entry["size"])
            rows.append(
                "<tr><td class=\"icon\">" + ("📁" if entry["is_dir"] else "📄") + "</td>"
                "<td class=\"name\"><a href=\"" + href + "\">" + html.escape(entry["name"]) + "</a></td>"
                "<td class=\"kind\">" + html.escape(kind) + "</td>"
                "<td class=\"size\">" + size + "</td>"
                "<td class=\"time\">" + fmt_time(entry["modified"]) + "</td></tr>"
            )
        if not rows:
            rows.append('<tr><td colspan="5" class="empty">这个文件夹是空的</td></tr>')
        title = rel or "共享盘"
        signout = ""
        if share_password():
            signout = '<a class="signout" href="' + PREFIX + '/logout">退出</a>'
        head_top = '<div class="head"><h1>Starfold 共享盘</h1>' + signout + "</div>"
        page = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>""" + html.escape(title) + """ · Starfold 共享盘</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: #1b1c1f; color: #e9eaed; font: 14px/1.5 "Microsoft YaHei UI", "Noto Sans CJK SC", sans-serif; }
header { padding: 22px 28px 14px; border-bottom: 1px solid #34363c; }
h1 { font-size: 18px; margin: 0 0 8px; font-weight: 600; }
.head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.head h1 { margin: 0; }
.signout { color: #9aa1aa; font-size: 12px; text-decoration: none; }
.signout:hover { color: #4c8df6; }
.crumbs { color: #9aa1aa; font-size: 13px; }
.crumbs a { color: #9aa1aa; text-decoration: none; }
.crumbs a:hover { color: #4c8df6; }
.sep { margin: 0 8px; color: #5b616a; }
main { padding: 18px 28px 34px; }
.bar { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; }
.up { color: #4c8df6; text-decoration: none; font-size: 13px; }
.notice { color: #9aa1aa; font-size: 12px; margin-left: auto; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; color: #9aa1aa; font-weight: 500; font-size: 12px; padding: 8px 10px; border-bottom: 1px solid #34363c; }
td { padding: 9px 10px; border-bottom: 1px solid #282a2f; }
tr:hover td { background: #25272c; }
.icon { width: 34px; color: #9aa1aa; }
.name a { color: #e9eaed; text-decoration: none; }
.name a:hover { color: #4c8df6; }
.kind, .size, .time { color: #9aa1aa; font-size: 12px; white-space: nowrap; }
.size { text-align: right; width: 110px; }
.time { width: 150px; }
.empty { color: #9aa1aa; text-align: center; padding: 36px; }
footer { color: #5b616a; font-size: 12px; padding: 0 28px 20px; }
@media (max-width: 600px) { header, main, footer { padding-left: 14px; padding-right: 14px; } .kind, .time { display: none; } }
</style>
</head>
<body>
<header>""" + head_top + """<div class="crumbs">""" + crumbs_html(rel_parts) + """</div></header>
<main>
<div class="bar">""" + parent_link(rel_parts) + """<span class="notice">浏览器只读预览 · 上传请用 Starfold 客户端</span></div>
<table>
<thead><tr><th></th><th>名称</th><th>类型</th><th class="size">大小</th><th class="time">修改时间</th></tr></thead>
<tbody>""" + "".join(rows) + """</tbody>
</table>
</main>
<footer>由 Starfold 中转服务器提供 · 在 Starfold 客户端里可以浏览和上传</footer>
</body>
</html>"""
        data = page.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if not head:
            self.wfile.write(data)

    def send_file(self, path, rel, head):
        name = os.path.basename(path)
        size = os.path.getsize(path)
        ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
        start, end = 0, size - 1
        status = 200
        range_header = self.headers.get("Range")
        if range_header and size > 0:
            m = re.match(r"bytes=(\d*)-(\d*)$", range_header.strip())
            if m and (m.group(1) or m.group(2)):
                if m.group(1):
                    start = int(m.group(1))
                    end = int(m.group(2)) if m.group(2) else size - 1
                else:
                    length = int(m.group(2))
                    start = max(0, size - length)
                    end = size - 1
                if start >= size or end < start:
                    self.send_response(416)
                    self.send_header("Content-Range", "bytes */%d" % size)
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                end = min(end, size - 1)
                status = 206
        length = end - start + 1 if size > 0 else 0
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Last-Modified", self.date_time_string(os.path.getmtime(path)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "sandbox")
        self.send_header("Content-Disposition", content_disposition(name))
        if status == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.end_headers()
        if head or size == 0:
            return
        remaining = length
        try:
            with open(path, "rb") as handle:
                handle.seek(start)
                while remaining > 0:
                    chunk = handle.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass


def crumbs_html(parts):
    out = ['<a href="' + PREFIX + '/">共享盘</a>']
    for i in range(len(parts)):
        out.append('<span class="sep">/</span><a href="' + quote_path("/".join(parts[: i + 1])) + '/">' + html.escape(parts[i]) + "</a>")
    return "".join(out)


def parent_link(parts):
    if not parts:
        return ""
    parent = "/".join(parts[:-1])
    return '<a class="up" href="' + quote_path(parent) + '/">↑ 上一级</a>'


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    os.makedirs(ROOT, exist_ok=True)
    os.makedirs(TRASH, exist_ok=True)
    print("Starfold share listening on %s:%d root=%s" % (HOST, PORT, ROOT), flush=True)
    Server((HOST, PORT), Handler).serve_forever()
