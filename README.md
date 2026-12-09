# Taichung Night Bites

A responsive, animated night-market food guide for people new to Taichung, Taiwan, covering **Tunghai**, **Fengjia**, and **Yizhong** night markets. Built as a college database final project: a React frontend on top of a real MySQL relational database with 8 business tables.

- Browse dishes, compare the same dish across stalls, and see the top-rated bites in each market. Guests can browse everything.
- Sign in to rate one dish **at one specific stall** (a `Menu_Item`) and to build a **snack plan** that keeps you inside a budget.
- **Stall Owners** apply to list a stall, manage their menu by category, and upload photos once an admin approves the stall. Until a stall uploads its own photo, listings show a labelled, credited reference photo of the same dish.
- **Admins** review stall applications, maintain listings, moderate reviews, manage accounts, and issue admin invite codes.
- Warm beige-and-white light theme and a warm dark theme, two original cartoon illustrations, and a shared motion system that respects "reduce motion".

> **Sample data.** Stall names, users, reviews, prices and contact details are fictional. Market addresses come from official tourism listings cited in the upgrade brief; hours and transport notes are unverified. See [docs/SOURCES.md](docs/SOURCES.md).

| | |
|---|---|
| Frontend | React 19 + TypeScript + Vite 7, Tailwind CSS 4, Motion, React Router 7 |
| Backend | Node.js + Express 5 + TypeScript, mysql2 (parameterized SQL), zod validation |
| Database | MySQL 8.4 (InnoDB, utf8mb4). Also tested on MariaDB 10.4 (XAMPP). |
| Media | multer + sharp (photos re-encoded, metadata stripped), stored in `UPLOAD_DIR` |
| Tests | Vitest + Supertest integration tests on a real MySQL test database, Playwright browser journeys |
| Tested Node | 20.19.6 (see `.nvmrc`; Vite 7 needs Node 20.19+ or 22.12+) |

## Repository layout

```
apps/api      Express API (routes, auth, SQL in src/sql/queries.ts)
apps/web      React app (pages, components, design tokens in src/styles.css)
database      schema.sql, migrations/, seed.sql, demo-expansion.sql, reference-photos.sql, queries.sql, test fixtures
docs          DATABASE, DESIGN, QA, DEMO, SOURCES, DEPLOYMENT, PROGRESS, UPGRADE_CHECKLIST, UPDATE_2_*, MEDIA_*
e2e           Playwright browser tests
tools         illustrations/ (draws and renders the two illustrations), dish-photos/ (fetches and builds the reference photos)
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

This drops and recreates `taichung_night_bites_dev`, loads `database/schema.sql`, applies `database/migrations/`, loads `database/seed.sql`, adds the Update 2 demo expansion (`database/demo-expansion.sql`: 25 approved stalls across the three markets, 96 public offers from NT$30 to NT$300, hidden-state fixtures) and the dish reference photos (`database/reference-photos.sql`), and sets the demo passwords from `.env`. It refuses to run when `NODE_ENV=production` or when the database name does not end in `_dev`/`_test`. Starting the server never seeds anything.

Already have a database with accounts and reviews you want to keep? Run `npm run db:migrate` instead. It only applies migrations that have not run yet and keeps every row. Then `npm run db:seed-demo` adds the demo expansion and reference photos without touching existing accounts, passwords or listings; it prints coverage before and after, is safe to run again, and refuses production or any database not ending in `_dev`/`_test`.

### 5. Start the app

```powershell
npm run dev
```

Open **http://localhost:5173**. The API runs on http://localhost:3001 and Vite forwards `/api` to it.

### Local test accounts

One account per role. `db:reset` sets their passwords from `DEMO_USER_PASSWORD`, `DEMO_OWNER_PASSWORD` and `DEMO_ADMIN_PASSWORD` (or `DEMO_PASSWORD` if those are empty) and writes the final list to **`.local/TEST-ACCOUNTS.md`**, which Git ignores.

| Role | Email | Lands on |
|---|---|---|
| User | `user@taichungnightbites.test` | Home, with an empty snack plan |
| Stall Owner | `owner@taichungnightbites.test` | `/owner` (one approved stall, one pending application) |
| Admin | `admin@taichungnightbites.test` | `/admin` (can decide the pending application) |

Other seeded accounts (`admin@nightbites.test`, `mei@nightbites.test`, `jun@nightbites.test`, …) use `DEMO_PASSWORD` (default `NightBites!2026`). `retired@nightbites.test` is deactivated and cannot sign in.

These accounts exist only for local demos. **Never seed a public deployment with them.**

## Tests and checks

```powershell
npm run typecheck   # TypeScript, API + web
npm test            # API integration tests (recreates TEST_DB_NAME) + web unit tests
npm run build       # production build
npm run media:audit -- --http http://localhost:5173   # which image every public listing shows; 0 broken expected
```

Browser journeys (Playwright). Seed the dev database first. To use your installed Chrome instead of downloading a browser:

```powershell
npm run db:reset
$env:E2E_CHANNEL = "chrome"; $env:E2E_BASE_URL = "http://localhost:5173"; npx playwright test --workers=1
```

`E2E_BASE_URL` reuses the dev server you already have running; leave it out and Playwright starts `npm run dev` itself.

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
- [docs/DEMO.md](docs/DEMO.md): a 10-minute presentation walkthrough, starting with the Update 2 sequence
- [docs/SOURCES.md](docs/SOURCES.md): market addresses, image sources, and what is unverified
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): production settings, uploads storage, migrations
- [docs/UPGRADE_CHECKLIST.md](docs/UPGRADE_CHECKLIST.md): R1–R10 status with evidence
- [docs/UPDATE_2_CHECKLIST.md](docs/UPDATE_2_CHECKLIST.md): U2-01–U2-09 status with evidence; [UPDATE_2_PROGRESS.md](docs/UPDATE_2_PROGRESS.md) for what is next; [UPDATE_2_COVERAGE.md](docs/UPDATE_2_COVERAGE.md) for the coverage reports
- [docs/MEDIA_SOURCES.csv](docs/MEDIA_SOURCES.csv) and [docs/MEDIA_AUDIT.md](docs/MEDIA_AUDIT.md): provenance and coverage of every image
- [docs/PROGRESS.md](docs/PROGRESS.md): status and next steps for future sessions
