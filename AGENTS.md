# THIS IS NOT A MOCK. THIS IS NOT A SANDBOX. THIS IS NOT A DEMO.

**WE ARE SELLING THIS SOFTWARE TO REAL BUSINESSES: A REAL SPORTSBOOK, A REAL BANK, A REAL HOSPITAL. THE OWNER WALKS IN, OPENS THE LIVE SITE AND PITCHES IT. EVERY CORE ACTION MUST ACTUALLY WORK ON THE LIVE DEPLOYMENT.**

Owner, 2026-11-13, verbatim: "i don't want this sandbox thing anywhere in the fucking code ... i don't want it to be a sandbox i don't want it to be mock i need it to fucking actually work ... i don't wanna go to a hospital they want to use my software it needs to work ... put in there in all caps this is not a mock this is not a sandbox we're selling this actual hospital".

- **THE MAIN THING THE PRODUCT EXISTS FOR MUST WORK ON LIVE**, signed in as a normal customer and as staff: place a wager and settle it (sportsbook), open an account and move money (bank), admit and chart a patient (hospital), book and pay (every service vertical), order and pay (every store). A 500, a 503 or "not available in this mode" on the main action is an OUTAGE: fix it before anything else.
- **NEVER build or keep a "sandbox", "mock", "demo", "simulation", "preview" or "test" MODE in the product:** no `*_SANDBOX` env flag, no `/api/sandbox/*` routes, no "sandbox"/"mock"/"simulated" wording in UI, routes, tables or copy, no code path that only works when a sandbox flag is on. If you find one, remove it and make the real path work.
- **NEVER gate a core action behind an env var that is unset on the live deployment.** If the product needs a setting to run, it has a working default or onboarding sets it.
- **NEVER fake a result** (mock provider, stubbed response, hard-coded success). Integrations are real adapters. The only "test" thing allowed is the payment provider's own test KEYS on our demo deployments (Stripe test card 4242, Authorize.net test account): same real code path, different keys.
- **A phase or fix is DONE only when you did the main action on the LIVE site** and say so in the report with the URL and the record id. "Passes locally" or "works with the flag on" is NOT done.
- Reviewers and auditors: any sandbox/mock/demo mode, or a main action that fails on live, is a BLOCKER, never a minor.

---

# Working in this repo

Openfront Tutor is for one independent tutor: families book lessons, the tutor teaches, and money comes in per session, from a prepaid package of hours, or on an invoice. Next.js 16 (App Router) with Keystone 6 and Prisma on Postgres.

## Where things are

| What | Where |
|---|---|
| Data models (30 lists) | `features/keystone/models/`: `business.ts` (profile, session types, hours, time off, packages), `people.ts` (families, students, inquiries, reviews), `teaching.ts` (sessions, notes, homework, progress, resources, series), `money.ts` (purchases, credit ledger, invoices, payments, providers, expenses) |
| Roles and who may do what | `features/keystone/models/Role.ts`, `features/keystone/access.ts`, `features/keystone/utils/ownership.ts` |
| Business rules (the only place rows are written) | `features/keystone/utils/`: `booking.ts` (slots, book, cancel, move, no-show), `ledger.ts` (package minutes), `billing.ts` (invoices), `payments.ts` (checkout, settle, refund), `publicOps.ts` (visitor and family), `tutorOps.ts` (tutor), `availability.ts` (pure time maths) |
| GraphQL commands | `features/keystone/mutations/index.ts` (visitor and family) and `mutations/tutor.ts` (tutor). Each answers `{ success, error, data }` |
| Payment adapters | `features/integrations/payment/` (`stripe.ts`, `manual.ts`), called only through `utils/paymentProviderAdapter.ts` |
| Routes that are not GraphQL | `features/keystone/api/`: files, Stripe webhook, calendar feeds, jobs |
| Tutor dashboard | `features/platform/<area>/`, pages under `app/dashboard/(admin)/platform/` |
| Booking site and family account | `features/storefront/` (screens, components, `lib/data/`), pages under `app/(storefront)/` |
| What each screen calls | `docs/feature-matrix.md` |

## Rules the code keeps

- Money is integer cents with a `currencyCode`; time is stored in UTC and shown in a named timezone (`features/shared/business-time.ts`). Never format a date without a timezone.
- Package time is a ledger (`CreditEntry`): hold on booking, debit on completion, release on an in-time cancel. Change a balance only by adding a row in `ledger.ts`.
- Anything that takes a slot or moves money runs inside `transaction()` with `lockTutorBooking()` (`utils/business.ts`), so two requests cannot take the same slot or spend the same minutes.
- Every tutor query is scoped to the signed-in tutor's `profileId`; every family query to its `familyId`. `tests/tutor/access.test.ts` checks this.
- A card payment counts only after it is read back from Stripe (`settleTarget`). Never mark something paid from the browser's return alone.
- Actions that change money or status ask on the page first (`ConfirmButton` in `features/platform/lib/actions.tsx`).

## Adding a feature the way the others are built

1. Model: add fields or a list in `features/keystone/models/`, then `npm run migrate:gen` (use `timeout`; it prompts for a name).
2. Rule: write the function in `features/keystone/utils/`, throwing `CommandError` with a sentence the user can act on.
3. Command: expose it in `mutations/index.ts` or `mutations/tutor.ts`. For the dashboard, add its name and argument types to `MUTATIONS` in `features/platform/lib/request.ts`; for families, add a function in `features/storefront/lib/data/`.
4. Screen: a page under `app/` that renders a component from `features/platform/` or `features/storefront/`.
5. Test: add a case to `tests/tutor/*.test.ts`, and a row to `docs/feature-matrix.md`.

A second payment provider is a new file in `features/integrations/payment/` registered in its `index.ts`. More staff is a new `Role` with the existing `can*` flags.

## Run, test, deploy

```bash
npm run dev                         # build the schema, apply migrations, start
npm run typecheck && npm run lint
TEST_DATABASE_URL=postgres://…/name_test npm test   # writes rows; the name must end in _test
npm run build                       # what the host runs; needs network for fonts
```

- Deploy: Railway builds `main` (`railway.toml`) and runs `npm run migrate && next start`.
- Files (homework, resources): a bucket if `S3_BUCKET_NAME` is set, else `UPLOAD_DIR`, else an attached Railway volume, else a folder in the app that a redeploy wipes. See `features/keystone/lib/storage.ts`.
- `.keystone/config.js` is build output that is checked in; rebuild it (`npx keystone build --no-ui`) with any change under `features/keystone/`.
- The tests need a database with low latency. On a slow shared database the parallel-booking tests time out in the transaction (60 s) rather than fail on logic.
