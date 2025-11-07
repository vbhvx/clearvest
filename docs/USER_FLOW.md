# Clearvest user flow

Clearvest follows the "Rivet" flow (landing, public pages, sign up, verification, optional two-factor, 4-step onboarding,
dashboard, sections, settings, simulated billing, security, help, lifecycle) adapted to a goal-based planning product for
Indian investors. This file describes what is implemented and where it differs from the reference.

**Everything investing-related stays a simulation.** Orders are paper-trading sandbox orders, live brokerage and
personalized advice stay gated off on the server (regulatory gates unchanged), market data is simulated, and billing is
simulated: no real money ever moves and nothing is sent to a real broker.

## Noun mapping
| Rivet | Clearvest |
|---|---|
| project | financial goal (the primary object) |
| workspace | dropped (single user); onboarding step 3 collects starting figures instead |
| template / Explore | public Explore page (what the workspace contains); signed in, `/explore` is the existing investment comparison |
| starter kit, deployments | dropped (no equivalent); the checklist uses scenarios and sandbox orders instead |
| add-ons / Products | dropped; plans differ by usage limits, regulated features stay behind the existing regulatory gates |
| files | dropped (no document store in this product) |
| analytics (API requests, latency) | dropped; portfolio performance already lives in Portfolio |
| messages / inbox | Messages: support conversations (`/messages`) |

## Flow
1. **Landing** `/`: static page for signed-out visitors (rewrite in `next.config.mjs` when there is no session cookie); Sign up and Log in buttons; links to every public page. A signed-in visitor on `/` goes to `/dashboard`.
2. **Public pages** (static HTML in `public/landing`): `/explore` (signed out only), `/pricing` (Free Rs 0, Plus Rs 199, Pro Rs 499 per month, simulated; buttons go to `/signup?plan=<key>`), `/about`, `/contact` (mailto form, nothing saved), `/docs` (quick start, configuration, authentication, API reference, deployment, testing). Each ends with Sign up / Log in.
3. **Sign up** `/signup` (the old `/register` redirects here): name (optional), email, password (8+ characters, not a common password). A banner shows the plan chosen on Pricing. The account is created and signed in at once; a verification email is sent and does not block anything. A paid plan chosen at signup starts on that plan with a simulated card. The old risk and income inputs moved to onboarding; the API still accepts them.
4. **Log in** `/login`: email and password, Forgot password, Sign up link, Google and GitHub buttons only when configured, demo account button. A deactivated account shows "Reactivate and log in" (login never reactivates silently). After login the user returns to the page first requested (`?next=`, same-site paths only), else the dashboard, else onboarding if unfinished.
5. **Email verification** `/verify-email?token=`: single-use link (24 h). A banner in the app lets the user resend. A verified email is required to create API keys and to turn on or receive emailed codes.
6. **Two-factor** `/verify-otp`: after a correct password when 2FA is on. Accepts an authenticator code, an emailed 6-digit code, or a recovery code. Turned on later in Security, never at signup. Failed attempts are limited to 5 per 10 minutes.
7. **OAuth**: Google and GitHub, only when `GOOGLE_CLIENT_ID/SECRET` or `GITHUB_CLIENT_ID/SECRET` are set. OAuth users are marked verified. Not exercised in tests (needs real provider credentials).
8. **Password recovery** `/forgot-password`, `/reset-password?token=`: same response whether or not the email exists; 1 h single-use link; setting a new password signs the user out everywhere.
9. **Onboarding** `/onboarding` (forced until finished): 1 Profile (name, occupation), 2 Preferences (loss tolerance, investment knowledge, theme, alert choices), 3 Starting figures (monthly income, essential expenses, emergency fund months; these feed the existing planning inputs), 4 Launch checklist (complete profile, verify email, create a goal, compare a scenario, preview a sandbox order, review consents, create an API key). "Finish onboarding" goes to the dashboard. Progress is saved on the server; steps open one at a time and finishing needs step 3.
10. **Dashboard** `/dashboard`: the existing goal and portfolio overview, plus quick actions, notification and conversation counts, the Get started checklist, plan usage meters and recent activity.
11. **Sections**: Dashboard, Goals, Planner, Explore, Portfolio, Assistant, Privacy and DPDP, Regulatory Gates (all existing), plus Notifications, Messages and Profile (details, connected accounts, activity history). The top bar has a bell with the unread count and an account menu.
12. **Account**: Settings (name, language, time zone, theme, notifications, planning figures, privacy link, sign out), Billing (plan, upgrade/downgrade, cancel or resume at period end, cards, invoices; **simulated**), Security (authenticator app and recovery codes, emailed codes, change password, sessions with revoke, API keys), Help and Support (searchable articles, ticket form that opens a Messages thread).
13. **Lifecycle**: Logout revokes the session and returns to `/login`. Deactivation (password) signs out everywhere, stops API keys, keeps data. Deletion (password) permanently removes the account and all of its data, no grace period. The DPDP data-export and deletion-request tools on the Privacy page are unchanged (a privacy deletion request is a filed request, not the self-serve deletion).

## Rules
| Rule | Where it is enforced |
|---|---|
| Logged-out user on a protected page goes to login, then back | `src/proxy.ts` (cookie test) and `src/app/(app)/layout.tsx` (real session check), `?next=` |
| Unfinished onboarding redirects every page to onboarding | `(app)/layout.tsx`; the demo account is exempt |
| Logged-in user on login/signup/recovery goes on | `(auth)/layout.tsx` |
| Unknown addresses go to dashboard (in) or login (out) | `src/app/[...rest]/page.tsx`; unknown `/api/*` stays a 404 |
| API keys and emailed codes need a verified email | `requireVerifiedEmail` (key creation, enabling and sending codes); key requests also re-check at use |
| Destructive actions need the password | deactivate, delete, turn off 2FA, regenerate recovery codes, change password (`confirmIdentity`) |

## Data model (migration `20261225100000_account_flow`, additive)
New columns on `users` (plan, demo flag, password-set flag, deactivation time, onboarding step and finish time, TOTP secret, emailed-code flag) and on `user_profiles` (occupation, theme, notification choices). New tables `auth_tokens`, `recovery_codes`, `user_sessions`, `api_keys`, `oauth_identities`, `subscriptions`, `payment_cards`, `invoices`, `notifications`, `support_threads`, `support_messages`, `dev_emails`. The activity history reuses the existing `audit_events` table. Nothing is dropped or rewritten. The migration marks existing users email-verified and onboarded, gives them a Free subscription and flags `demo@clearvest.in` as the demo account. Existing session cookies (JWTs without a session id) stop working, so everyone logs in once after upgrading.

## Security notes
- Passwords: bcrypt cost 12 (older cost-10 hashes keep working). Verification, reset and code tokens, recovery codes and API keys are stored only as peppered SHA-256 hashes; the authenticator secret is AES-256-GCM encrypted. The pepper and key derive from `JWT_SECRET` (required in production).
- Sessions are server-side rows referenced by the signed cookie (HttpOnly, SameSite=Lax, Secure in production), so they can be listed and revoked. Deactivation, password reset and password change revoke them. `getSessionUser` (used by every existing API route) now checks the row; it also accepts `Bearer cv_...` API keys on data endpoints, while account and security endpoints refuse keys.
- CSRF: SameSite=Lax plus an Origin check on state-changing `/api` calls (`src/proxy.ts`); Bearer calls are exempt.
- Rate limits (login by IP and email, signup, forgot, reset, 2FA, resend, support) are **in process memory**. That fits one instance; use a shared store before running several instances or serverless functions.
- Login and forgot-password do not reveal whether an email exists. Signup does say an email is taken (needed for a usable form).
- Mail: no provider is configured, so mail is logged and kept in `dev_emails` outside production; read it at `/dev/mail` (set `MAIL_DEV_OUTBOX=1` to keep it in a production-like run). Nothing is sent.
- Billing is simulated: card numbers are checked (Luhn) and discarded; only brand, last four and expiry are stored. The data export no longer includes the password hash or 2FA secret.

## Plans and limits (usage limits only, not feature gates)
| | Free (Rs 0) | Plus (Rs 199) | Pro (Rs 499) |
|---|---|---|---|
| Active goals | 3 | 10 | unlimited |
| Saved scenarios | 10 | 60 | unlimited |
| Sandbox orders per month | 20 | 100 | unlimited |
| API keys | 1 | 5 | 25 |
Limits are enforced when creating goals, extra scenarios (the baseline scenario created with a goal is not counted against the check), sandbox orders and keys. Downgrades are refused while usage exceeds the lower plan. The demo account is not limited.

## Deviations from the reference
- Top-level routes (`/dashboard`, ...) instead of `/app/`, as before.
- `/explore` is two things: the public catalog page when signed out and the existing investment comparison when signed in.
- Sign-up no longer collects risk and income inputs (moved to onboarding steps 2 and 3).
- No Files, Products, Projects, starter kits, deployments, request-log analytics or workspaces (see mapping).
- Theme is saved to the account but the app UI is light only for now.
- Onboarding step 4 shows the checklist read-only (other pages are locked until onboarding ends); it is actionable on the dashboard.
- No authenticator QR image: the setup key and an `otpauth://` link are shown.
- No browser (Playwright) tests: this repo has no e2e setup. The flow and rules are covered by route-handler tests against a real database (`tests/account-flow.test.ts`), layout redirect tests with mocked Next navigation (`tests/layout-rules.test.ts`) and unit tests (`tests/account-rules.test.ts`, `tests/totp.test.ts`).
- The static landing pages are plain HTML and are not exercised by tests.

## Running the tests
`npm test` runs everything. The database tests need Postgres: create a local database, apply the migrations and seed it (the demo user is required), then run with both URLs pointing at it:

```
createdb clearvest_local
DATABASE_URL=postgresql://localhost:5432/clearvest_local npx prisma migrate deploy
DATABASE_URL=postgresql://localhost:5432/clearvest_local npx tsx prisma/seed.ts
TEST_DATABASE_URL=postgresql://localhost:5432/clearvest_local DATABASE_URL=postgresql://localhost:5432/clearvest_local npm test
```
`tests/account-flow.test.ts` refuses to run unless the database host is local.
