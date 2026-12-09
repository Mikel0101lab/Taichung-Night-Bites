# Deployment notes

Nothing has been deployed. This page describes what a deployment needs.

## Shape

One Node process serves both the built website and the `/api` routes from the **same origin** (`npm run build`, then `npm start`). Keeping one origin means the session and CSRF cookies work without CORS setup.

You also need a **persistent MySQL 8.4** (or compatible) database that the Node process can reach.

**GitHub Pages cannot host this app.** Pages serves static files only, and this app needs a running Node server and a database. Hosts that can run it include Render, Railway, Fly.io, or a small VPS.

## Environment variables (production)

| Variable | Notes |
|---|---|
| `NODE_ENV=production` | Enables secure cookies and static serving |
| `PORT` | Port to listen on (most hosts set this) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Production database. Use a dedicated user with only the privileges it needs |
| `SESSION_SECRET` | Long random string (32+ characters), unique per environment. Never commit it |
| `UPLOAD_DIR` | Folder for owner-uploaded menu photos. Must be **persistent storage** (a mounted volume or disk), or photos disappear on redeploy. Back it up with the database |
| `VITE_CONTACT_EMAIL`, `VITE_CONTACT_PHONE` | Real public contact details, set **before** `npm run build` (Vite bakes them in). Left empty, the footer shows fictional preview values marked "not in service yet" |

Do **not** set `DEMO_PASSWORD`, `DEMO_USER_PASSWORD`, `DEMO_OWNER_PASSWORD` or `DEMO_ADMIN_PASSWORD` in production.

## Database setup

- New database: apply `database/schema.sql` once, then run `npm run db:migrate` to apply everything in `database/migrations/`.
- Existing database with real accounts and reviews: back it up, then run `npm run db:migrate` only. Migrations are additive and keep every row; existing stalls and listings stay public.
- **Do not run `npm run db:reset` in production.** The script refuses to run when `NODE_ENV=production`, or when the database name does not end in `_dev` or `_test`.
- **Do not load the seed or create demo accounts in production.** Create the first admin by registering normally, then promote that account with a single SQL statement: `UPDATE Users SET role='admin' WHERE email=...`. Further admins sign up with a single-use invite code created under **Admin → Admin invites**.
- Stall Owners register with the "Stall Owner" account type. Their stalls stay hidden until an admin approves them.

## HTTPS

Run behind HTTPS (most hosts provide it). Secure cookies require it in production.
