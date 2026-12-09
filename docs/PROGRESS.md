# Progress

## Done

- **Database:** 8 tables with every constraint from the slides, the seed generator, the test fixture, and queries A, B and C (`database/`)
- **API:** Express + TypeScript + mysql2. Public, account and admin routes. Cookie session, CSRF, rate limiting, helmet CSP, zod validation, friendly database error messages
- **Web pages:** Home, Explore (filters, budget, no-peanut filter, sort, mobile drawer), Markets and market detail, Stall, Dish, Menu item with reviews, Compare, Sign in / Register / Account, and Admin (CRUD and moderation). Admin is lazy-loaded
- **Visuals:** original SVG illustrations, CSS-first animation, reduced-motion support, responsive layout from 320 px
- **Tests:** 22 API integration tests, 6 web unit tests, 10 Playwright journeys (all passing locally, see `QA.md`)
- **Infrastructure:** GitHub Actions CI, Docker Compose (MySQL 8.4), `.env.example`, `.nvmrc`
- **Docs:** README, DATABASE, DESIGN, QA, DEMO, SOURCES, DEPLOYMENT

## Not done / next steps

1. Push to GitHub and confirm the CI workflow passes against MySQL 8.4.
2. Verify the market facts and add sources (see `SOURCES.md`).
3. Optionally replace the illustrations with licensed photos and record them in the asset manifest.
4. Add ESLint, and run Lighthouse and axe audits.
5. Deploy to a Node host with a managed MySQL database (see `DEPLOYMENT.md`).
