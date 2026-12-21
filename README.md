# App Index

Launcher for Billard (81), Crib Score (82), Mordor (83), Factures (84) and Motorcycle (85), served by nginx on port 80.

- `web/` static dashboard (`index.html`, `style.css`, `app.js`)
- `nginx/index.nginx.conf` port 80 server and the five `/health/<app>` proxies to `127.0.0.1:81-85/api/health`
- `deploy/deploy.sh` deploys to `/usr/share/nginx/html/index` and `/etc/nginx/conf.d/index.conf`

## Deploy order

1. Deploy Factures first (`factures_app_repo/deploy/deploy.sh backend`, then `frontend`). It moves nginx from 80 to 84 and uvicorn from 8000 to 8004, opens 84 in SELinux/firewalld, and rolls back on failure. Expect a few seconds of downtime.
2. Check `curl http://127.0.0.1:84/api/health` on the server.
3. Deploy the index: `index_app/deploy/deploy.sh all`. It refuses to run if Factures is not answering on 84 or if another nginx config still listens on 80.

## Rollback

- Index: delete `/etc/nginx/conf.d/index.conf` (or restore the `.bak-*` copy) and `nginx -t && systemctl reload nginx`.
- Factures: previous app, nginx conf and unit are in `/opt/factures/deploy-bak/<timestamp>/` (the script restores them automatically on failure). Manual restore: copy them back, `systemctl daemon-reload && systemctl restart factures-api`, then `nginx -t && systemctl reload nginx`. Remove `index.conf` first so port 80 is free.
- Data (`/opt/factures/backend/data`) is not touched by the migration.
