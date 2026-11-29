# Starfold server package

Two small Python 3 services that the Starfold desktop app talks to. Both only
listen on loopback; a single nginx server exposes them.

| Service | File | Port | What it does |
| --- | --- | --- | --- |
| Relay | [`relay/relay.py`](relay/relay.py) | 10500 (HTTP), 10502 (WebSocket) | Device registry plus an HTTP-over-WebSocket tunnel. Every Starfold instance connects outbound to `/relay/agent`; other instances read `/relay/api/devices`, pick a PC and reach it through `/d/<device-id>/…`. |
| Shared folder | [`share/share_server.py`](share/share_server.py) | 10503 | Serves `/srv/dirwise-shared` twice: as a read-write "remote device" for the Starfold client (`/share/api/*`, token in `X-Dirwise-Token`) and as a read-only browser page (`/share/`) behind a cookie login. |

Requires Python 3.9+, the [`websockets`](https://pypi.org/project/websockets/) package for the relay, and nginx with WebSocket support.

> These are the exact scripts that run on the author's VPS, with the deployment
> values stripped: the public host name, the share token and both passwords are
> placeholders here. Set your own before starting the services.

## Install

```bash
apt install -y python3 nginx python3-websockets
git clone https://github.com/zuaonew-ops/starfold.git /opt/starfold-src
install -d /opt/dirwise-relay /opt/dirwise-share /srv/dirwise-shared /srv/dirwise-trash
install -m 755 /opt/starfold-src/server/relay/relay.py /opt/dirwise-relay/relay.py
install -m 755 /opt/starfold-src/server/share/share_server.py /opt/dirwise-share/share_server.py
```

Configuration (both are read on every request, so editing them needs no restart):

```bash
install -m 640 -o root -g nogroup /opt/starfold-src/server/systemd/dirwise-relay.conf.example /etc/dirwise-relay.conf
install -m 600 -o root -g root    /opt/starfold-src/server/systemd/dirwise-share.conf.example /etc/dirwise-share.conf
${EDITOR} /etc/dirwise-relay.conf /etc/dirwise-share.conf   # set real passwords
```

The relay runs as `nobody`, so `/etc/dirwise-relay.conf` must be readable by
that user: `root:nogroup`, mode `640`. With `600` the service silently falls
back to "no password".

Then the services and the proxy:

```bash
install -m 644 /opt/starfold-src/server/systemd/dirwise-relay.service /etc/systemd/system/
install -m 644 /opt/starfold-src/server/systemd/dirwise-share.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now dirwise-relay dirwise-share
install -m 644 /opt/starfold-src/server/nginx/starfold-relay.conf /etc/nginx/sites-available/
ln -s /etc/nginx/sites-available/starfold-relay.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

## Configuration

| Where | Key | Meaning |
| --- | --- | --- |
| unit | `DIRWISE_RELAY_PUBLIC_IP`, `DIRWISE_RELAY_PUBLIC_PORT` | Public host and port used to build device URLs (`http://IP:PORT/d/<id>/`). |
| `/etc/dirwise-relay.conf` | `DIRWISE_RELAY_PASSWORD` | Password required by `/relay/api/devices` and `/relay/api/health` (`X-Dirwise-Password` header). Empty or missing = open, like older builds. |
| `/etc/dirwise-share.conf` | `DIRWISE_SHARE_PASSWORD` | Password for the browser UI at `/share/`; sets a long-lived cookie, and changing it invalidates old cookies. Empty = open. |
| unit | `DIRWISE_SHARE_ROOT`, `DIRWISE_SHARE_TRASH` | Shared folder and trash directory. |
| unit | `DIRWISE_SHARE_TOKEN` | Token the desktop client sends as `X-Dirwise-Token` for `/share/api/*`; also the token the relay advertises for the "Server shared folder" device. |
| env | `DIRWISE_RELAY_CONFIG`, `DIRWISE_SHARE_CONFIG` | Alternative paths of the two config files. |

## Security notes

* Only nginx should be reachable from the internet. The services bind
  `127.0.0.1` and expect the reverse proxy to terminate TLS.
* The relay password protects the device list only. Each device is reached with
  its own token, but the tunnel adds no encryption, so put it behind HTTPS.
* `/share/api/*` is protected by `DIRWISE_SHARE_TOKEN`; the browser page is
  protected by `DIRWISE_SHARE_PASSWORD`. Do not publish either value.
* Failed logins to `/share/` are throttled (5 tries, then 30 s).

## 中文说明

- `relay.py`：设备注册表 + HTTP over WebSocket 隧道；设备列表有可选密码（`/etc/dirwise-relay.conf` 的 `DIRWISE_RELAY_PASSWORD`，改完保存即时生效）。
- `share_server.py`：把 `/srv/dirwise-shared` 同时作为可读写的"远程设备"和浏览器只读页（`/share/` 需要 `/etc/dirwise-share.conf` 里的密码）。
- 仓库里的版本已把公网地址、共享盘令牌和密码换成示例值，部署前必须改成自己的。
- relay 以 `nobody` 运行，`/etc/dirwise-relay.conf` 必须是 `root:nogroup 640`，否则读不到、会退回无密码。
