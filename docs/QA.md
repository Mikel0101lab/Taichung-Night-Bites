# QA record

This file records only checks that were actually run, on 2026-12-09, on Windows 11 with Node 20.19.6. The database for these runs was **MariaDB 10.4 from XAMPP**, not MySQL 8.4. The Docker MySQL 8.4 service is provided but was not used in these runs.

## Automated

| Check | Command | Result |
|---|---|---|
| API typecheck | `npm run typecheck` | Pass |
| Web typecheck | `npm run typecheck` | Pass |
| API integration tests (real DB, `nightbites_test`) | `npm test` | **22 / 22 pass** |
| Web unit tests (market hours, Asia/Taipei, past midnight) | `npm test` | **6 / 6 pass** |
| Production build | `npm run build` | Pass. Main JS 535 KB (167 KB gzip). Admin chunk lazy-loaded, 28.6 KB (7.6 KB gzip) |
| Dependency audit | `npm audit` | 0 vulnerabilities (after upgrading zod to 4 and vitest to 4) |
| Playwright journeys, desktop and mobile | `npm run test:e2e` with `E2E_CHANNEL=chrome` | **10 / 10 pass** |

The API integration tests cover:

- Query A: ties are kept, fewer than 3 reviews is excluded, and the average is weighted per review
- Query B: the peanut, populated, and unknown-ingredient cases
- Query C: the no-fan-out NT$80 case and the inclusive bounds
- Database rejection of a bad price, a bad rating, and duplicate reviews, all inserted directly with SQL
- Registration cannot set a role
- CSRF is required on writes
- Users can edit and delete only their own reviews
- Inactive users cannot sign in, and an existing session stops working after deactivation
- Admin-only routes return 403 for ordinary users
- Delete is blocked (409) while dependents exist
- The last active admin is protected
- The dish and ingredient save is transactional

## Manual browser checks (in-app browser, dev server)

- Home renders at 1440 px desktop width and at mobile width. The hero is visible and the illustrations render
- Explore: filters work. In the mobile filter drawer, Apply changes 18 results to 14, and the browser Back button restores the previous state
- Compare: two dishes side by side render correctly
- Sign in with a wrong password shows the error and keeps the form values
- Review flow: submitting empty shows a validation error, posting works, and the page then offers "Edit your review"
- Admin: overview counts are live. Deleting a reviewed menu item is blocked with a clear message
- ConfirmDialog returns focus to the button that opened it
- Production server (`npm start`, port 3100): `/api/health` OK, deep links load, unknown API routes return JSON 404, CSP header present, no console errors

## Not done / known limitations

- **CI has not run on GitHub yet.** `.github/workflows/ci.yml` was written but can only run once the code is pushed.
- Not tested against real MySQL 8.4 in this session. The SQL avoids MySQL-only features, and CI uses MySQL 8.4.
- No Lighthouse or axe audit was run. Accessibility was checked by hand (keyboard, labels, focus).
- No ESLint configuration. TypeScript strict mode is the only static check.
- No real photographs. Market details are unverified (see `SOURCES.md`).
