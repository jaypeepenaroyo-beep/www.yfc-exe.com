# Youth for Change - Executive Branch site

Public page about the Executive Branch (Constitution, Article VII) plus an administrator area at `/admin`.
No dependencies: Node.js 18+ only.

## Run locally
    ADMIN_USER=admin ADMIN_PASS='choose-a-long-password' npm start
Open http://localhost:3000 and http://localhost:3000/admin.

## Deploy (Render, Railway, Fly.io, a VPS - anything that runs Node)
1. Push this folder to a Git repo and create a Node web service. Start command: `npm start`.
2. Set `ADMIN_USER` and `ADMIN_PASS` before the first start. They only create the first account.
3. Attach a persistent disk and set `DATA_FILE` to a path on it (e.g. `/var/data/db.json`),
   otherwise edits are lost when the host rebuilds. The file holds content and hashed passwords.
4. Serve over HTTPS (the platforms above do this). Cookies become `Secure` automatically.

## Admin features
Sign in, edit officials (names fill the org chart), announcements and constitutional provisions,
reorder or delete entries, change password. Failed logins are rate limited.
