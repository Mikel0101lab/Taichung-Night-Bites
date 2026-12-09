# Taichung Night Bites

A responsive, animated night-market food guide for people new to Taichung, Taiwan, covering **Tunghai**, **Fengjia**, and **Yizhong** night markets. Built as a college database final project: a React frontend on top of a real MySQL relational database with 8 business tables.

- Browse dishes, compare the same dish across stalls, and check market hours and transport.
- Sign in to rate one dish **at one specific stall** (a `Menu_Item`).
- Admins maintain listings, moderate reviews, and manage accounts.

> **Demonstration data.** Stall names, users, reviews, and prices are fictional. Market details are approximate and unverified. See [docs/SOURCES.md](docs/SOURCES.md).

| | |
|---|---|
| Frontend | React 19 + TypeScript + Vite 7, Tailwind CSS 4, Motion, React Router 7 |
| Backend | Node.js + Express 5 + TypeScript, mysql2 (parameterized SQL), zod validation |
| Database | MySQL 8.4 (InnoDB, utf8mb4). Also tested on MariaDB 10.4 (XAMPP). |
| Tests | Vitest + Supertest integration tests on a real MySQL test database, Playwright browser journeys |
| Tested Node | 20.19.6 (see `.nvmrc`; Vite 7 needs Node 20.19+ or 22.12+) |

## Repository layout

```
apps/api      Express API (routes, auth, SQL in src/sql/queries.ts)
apps/web      React app (pages, components, design tokens in src/styles.css)
database      schema.sql, seed.sql, queries.sql, test-fixture.sql
docs          DATABASE, DESIGN, QA, DEMO, SOURCES, DEPLOYMENT, PROGRESS
e2e           Playwright browser tests
```

## Run it locally on Windows

You need **Node.js 20.19 or newer**, **Git**, and **MySQL 8.4** (or MariaDB 10.4+, which comes with XAMPP).

### 1. Get the code

```powershell
git clone https://github.com/<your-account>/<your-repo>.git
cd <your-repo>
npm install
```

### 2. Start a database server (pick one)

**Option A: XAMPP (MariaDB).** Open the XAMPP Control Panel and click **Start** next to MySQL. The default user is `root` with an empty password.

**Option B: MySQL 8.4 installed on Windows.** Make sure the MySQL service is running and you know the root (or another user's) password.

**Option C: Docker (optional).** Run `docker compose up -d`. It starts MySQL 8.4 on port **3307** with password `devpassword`.

### 3. Create your `.env`

```powershell
Copy-Item .env.example .env
```

Open `.env` and set:

- `DB_USER`, `DB_PASSWORD`, `DB_PORT` for your database (XAMPP: `root`, empty, `3306`; Docker: `root`, `devpassword`, `3307`).
- `SESSION_SECRET` to a long random string. Generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 4. Create and seed the development database

```powershell
npm run db:reset
```

This drops and recreates `taichung_night_bites_dev`, loads `database/schema.sql` and `database/seed.sql`, and sets every demo account's password to `DEMO_PASSWORD` from `.env`. It refuses to run when `NODE_ENV=production` or when the database name does not end in `_dev`/`_test`. Starting the server never seeds anything.

### 5. Start the app

```powershell
npm run dev
```

Open **http://localhost:5173**. The API runs on http://localhost:3001 and Vite forwards `/api` to it.

### Local demo accounts

All use the password in `DEMO_PASSWORD` (default `NightBites!2026`):

| Role | Email |
|---|---|
| Admin | `admin@nightbites.test` |
| User | `mei@nightbites.test`, `jun@nightbites.test`, `ana@nightbites.test` (and others in `database/seed.sql`) |
| Deactivated user (cannot sign in) | `retired@nightbites.test` |

These accounts exist only for local demos. **Never seed a public deployment with them.**

## Tests and checks

```powershell
npm run typecheck   # TypeScript, API + web
npm test            # API integration tests (recreates TEST_DB_NAME) + web unit tests
npm run build       # production build
```

Browser journeys (Playwright). Seed the dev database first. To use your installed Chrome instead of downloading a browser:

```powershell
npm run db:reset
$env:E2E_CHANNEL = "chrome"; npx playwright test
```

Or install Playwright's own browser once with `npx playwright install chromium` and run `npm run test:e2e`.

GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, tests against a MySQL 8.4 service, the build, and the desktop browser journeys on every push and pull request. It uses throwaway CI-only credentials.

## Production

```powershell
npm run build
$env:NODE_ENV = "production"; $env:PORT = "3000"; npm start
```

In production one Node process serves the built React app **and** `/api` on the same origin. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). GitHub Pages alone **cannot** run this app, because it only hosts static files and has no Node server or MySQL.

## Documentation

- [docs/DATABASE.md](docs/DATABASE.md): tables, relationships, rules, deletion policy, and the three assignment queries
- [docs/DESIGN.md](docs/DESIGN.md): palette, typography, components, motion rules, asset manifest
- [docs/QA.md](docs/QA.md): what was tested, results, and known limitations
- [docs/DEMO.md](docs/DEMO.md): a 5-minute presentation walkthrough
- [docs/SOURCES.md](docs/SOURCES.md): verification status of market facts
- [docs/PROGRESS.md](docs/PROGRESS.md): status and next steps for future sessions
