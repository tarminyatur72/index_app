# App index and Factures port migration

## Goal and approach

Create a lightweight English-language app launcher in the empty `tarminyatur72/index_app` repository. Serve it on port 80 with nginx, and move Factures to nginx port 84 and its loopback FastAPI service to port 8004. All applications are on the same host. Prepare changes and deployment instructions only; do not deploy.

## Todos

1. Build a responsive, accessible card dashboard for Billard, Crib Score, Mordor and Factures. Use a dark default, a pill-shaped light/dark toggle, and selectable light/dark palettes based on Billard's existing palettes. Persist theme and palette in browser-local storage. Each card displays the app name, a concise description, an online/degraded/offline status and a launch link. Links use the hostname used to reach the index and the respective nginx port: 81, 82, 83 and 84.
2. Serve the static dashboard through a port-80 nginx configuration, without a new FastAPI service or SQLite database. Add four fixed same-origin nginx proxy routes that query each app's nginx `/api/health` endpoint on localhost, with bounded timeouts and no caching. Check on load, every 30 seconds and on manual refresh. Interpret successful `status: ok` as online, `status: degraded` as degraded, and connection or HTTP failures as offline; use a distinct checking/unknown state for initial or unrecognized responses. Do not display raw error details. Clarify that status reports the health endpoint, not a full end-to-end guarantee.
3. In `tarminyatur72/factures_app`, update `backend/factures.nginx.conf` to listen on 84 and proxy to 8004, and update `backend/factures-api.service` to run on loopback port 8004. Find and update directly related deployment and diagnostic port references, including the built-in diagnostic commands in `index.html`; preserve its relative API requests, existing SQLite data and backups.
4. Provide deployment configuration and concise instructions consistent with the existing nginx/systemd layout. Document the required order: check ports and existing nginx default-site conflicts; migrate and verify Factures first; then install and verify the index on port 80. Include nginx configuration testing, service reload/restart steps, smoke checks, expected brief interruption, and rollback instructions. Document HTTP and client network access to ports 81–84; no TLS or external port forwarding changes are assumed. Avoid changes in the other application repositories.
5. Verify the dashboard at desktop and mobile widths, keyboard access, palette persistence, links for different hostnames, manual and periodic refresh, and online/degraded/offline/unknown responses including timeouts and malformed data. Validate nginx configurations where tooling permits and check Factures service/proxy consistency and unchanged relative API behavior. Report any unavailable checks.

## Notes and considerations

- Observed ports: Billard 81/8001, Crib Score 82/8002, Mordor 83/8003; all have `/api/health`. Crib Score returns HTTP 200 with `status: degraded` on database errors, so HTTP success alone is insufficient.
- Existing Factures deployment reloads nginx before restarting its API; migration instructions or the deploy script must account for the coordinated change and configuration failures rather than silently leaving mismatched ports.
- The dashboard is a launcher, not a reverse proxy for the full apps. Users must be able to reach their respective ports; existing direct app URLs continue to work except Factures' old port-80 URL.
- Theme settings are local to the browser. App data, authentication, backup behavior and the other applications' configurations are out of scope.
