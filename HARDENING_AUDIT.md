# Hardening audit — all four lists, mapped to CampusFlow

Every item from the four lists with a verdict. **108 items, ~100 unique** (some repeat across parts).

Legend: ✅ already true · 🆕 done in this pass · 🟡 worth doing before the deadline · 🔵 later · ⛔ doesn't apply (with reason)

The short version: **the architecture already satisfies most of the security and scalability items**, because Supabase + Vercel are managed platforms. The real gaps were reliability and UX polish, which is where this pass focused.

---

## ⚡ FAST

| Item | Verdict | Notes |
|---|---|---|
| Add Redis caching | ⛔ | No app server. Supabase Postgres + HTTP caching covers a campus workload; Redis would be a second managed service to babysit mid-hackathon. |
| Debounce the search box | ⛔ | Search filters an already-loaded array client-side — no request per keystroke to debounce. |
| Lazy-load the images | ⛔ | The app has no images (no uploads, no hero photos). Icons are inline SVG. |
| Convert photos to WebP | ⛔ | Same — no photos in the product. |
| Paginate API results | 🟡 | Explore loads all published events. Fine at campus scale; add `range()` + "Load more" if the demo dataset grows. |
| Fix the N+1 queries | ✅ | Deliberately avoided: seat counts come from one batched RPC (`event_seat_counts_for`), not one query per card. |
| Enable Brotli compression | ✅ | Vercel compresses automatically (Brotli for static assets). |
| Put my app on a CDN | ✅ | Vercel edge network; Supabase serves its own CDN. |
| Add database indexes | ✅ | 18 indexes: `events(status,start_at)`, `event_registrations(event_id,status,created_at)`, `notifications(user_id,created_at desc)`, ticket code, etc. Verified on the live DB. |
| Split my code by page | ✅ | Route-level `React.lazy`: 486 kB entry + separate chunks (organizer 382 kB incl. the scanner lib). |
| Add connection pooling | ✅ | Supabase pooler (session 5432 / transaction 6543) — both verified working. |
| Add browser caching | ✅ | Hashed `/assets/*` → `max-age=31536000, immutable`; `index.html` → `must-revalidate`. |
| Run API calls in parallel | 🆕 | `EventDetail` loaded event + announcements sequentially; now one `Promise.all`. |
| Add virtual scrolling to lists | ⛔ | Largest list is a few dozen rows. Virtualisation adds bugs for zero benefit here. |
| Prevent duplicate API requests | ✅ | Register/login buttons disable while in flight; the RPC is idempotent server-side (unique `event_id,user_id`). |

## ✨ LOOKS GOOD

| Item | Verdict | Notes |
|---|---|---|
| Add skeleton loaders | 🆕 | `CardGridSkeleton` / `RowSkeleton` sized like real cards, so no content shift. Explore previously showed two grey bars. |
| Add optimistic UI | 🔵 | Wrong for this domain: seat counts must be server-authoritative. An optimistic "Registered!" that flips to "waitlisted" would be a lie. |
| Prevent layout shifts | 🆕 | Skeletons reserve card height; fixed QR size; `count` shown inline. |
| Make layouts responsive | ✅ | Verified at 390 px (see `docs/screenshots/13/14-mobile-*.png`) and 1440 px. |
| Create proper empty states | ✅ + 🆕 | Existing empty states kept; Explore now has a real "no matches" card with a **Clear filters** action. |
| Add smooth page transitions | 🔵 | Cosmetic; competes with `prefers-reduced-motion` work. Low value per hour. |
| Add a dark mode | 🔵 | Genuine work in Tailwind 4 (theme tokens); ~1–2 h. Good post-hackathon item. |
| Add toast messages | 🆕 | `ToastProvider` + `useToast()` with `aria-live`, auto-dismiss and manual close. Wired into cancel-registration, profile save, announcements, event creation and mark-all-read. |
| Show clear form errors | ✅ | Auth shows Supabase messages; register shows the RPC's reason ("Event is full", "deadline has passed"). |
| Add an undo button | 🔵 | Dangerous here: cancelling a seat triggers waitlist promotion, so "undo" would have to demote a promoted student. Would need a real design. |
| Add error states with retry | 🆕 | **This was a genuine bug**: failed loads were silent, so a network failure looked exactly like "no events". Landing + Explore + EventDetail now show an error card with **Try again**. |
| Add feedback on button clicks | ✅ | Every async action has a busy label ("Registering…", "Publishing…"). |
| Use shared design tokens | ✅ | Tailwind `@theme` tokens + `.card` / `.btn-*` / `.input` component classes. |
| Improve the colour contrast | ✅ + 🆕 | Navy-on-white and badge pairs pass; added explicit `:focus-visible` rings so interactive elements are unmistakable. |
| Add keyboard navigation | 🆕 | **Skip-to-content link**, focus ring on every control, `main` landmark. |
| Respect reduced motion | 🆕 | `@media (prefers-reduced-motion: reduce)` kills animations/transitions and stops skeleton pulse. |
| Keep the scroll position | 🔵 | Only matters once list → detail → back flows get longer. |
| Ctrl+K command palette | 🔵 | Best "wow per hour" item left if there's spare time (~1.5 h). |
| Onboarding tour | 🔵 | Demo script covers the narrative; a tour library is a dependency for little gain. |
| Hide the advanced options | 🔵 | Organizer form is 9 fields — could move dates behind "More options". |
| Autosave and restore drafts | 🔵 | Nice for the create-event form; `localStorage` draft is ~30 min. |
| Break long forms into steps | 🔵 | Create-event is one screen; multi-step would slow the demo down. |
| Add filters to search | ✅ | Category + free-text + from-date. |
| Add deep links to every screen | ✅ | 19 real routes, guarded by role. |
| Add tooltips to the buttons | 🔵 | Only the scanner would benefit ("where's my ticket code?"). |
| Add bulk actions | 🔵 | Admin user table would be the place. |
| Show dates and money by country | ✅ / ⛔ | Dates already use `en-IN` locale formatting; there is no money in the product. |

## 🔒 SECURE

| Item | Verdict | Notes |
|---|---|---|
| Hash passwords with Argon2id | ✅ | Delegated to Supabase Auth (bcrypt/Argon2, never our code). We never see or store a password. |
| Keep API keys on the server | ✅ | Client holds only the publishable key. `service_role` / `sb_secret_*` are never in the bundle. |
| Implement RBAC | ✅ | 3 roles enforced in **three** layers: route guards, RLS policies, and RPC authorisation checks. Live-verified incl. self-promotion attempt. |
| Prevent SQL injection | ✅ | No string-built SQL in the client; all access is PostgREST parameters or plpgsql params. |
| Add rate limiting | ✅ | Supabase platform rate limits + Auth OTP/signup limits (30/interval). |
| Configure secure cookies | ⛔ | Auth uses bearer tokens in `localStorage`, not cookies — so `HttpOnly`/`SameSite` don't apply. Cookie auth would *add* CSRF risk here. |
| Add two-factor login | 🆕 | Implemented `/security` (enrol with QR + manual key, disable) and a `/mfa` step-up at login. **Verified with real TOTP codes** (`npm run verify:2fa`): enrol → wrong code rejected (422) → valid code accepted → session `aal2` → bare password login stays `aal1`. Factor removed afterwards so demo logins stay password-only. |
| Turn on row level security | ✅ | RLS enabled on all 6 tables, with 32 database tests asserting denials and scoped access. |
| Verify webhook signatures | ⛔ | No inbound webhooks. |
| Keep dependencies updated | ✅ | `npm audit` → 0 vulnerabilities; `npm outdated` → nothing. |
| Add CSRF protection | ⛔ | Token-in-header auth is not ambient, so CSRF doesn't apply. |
| Set up CSP headers | 🆕 | `vercel.json` now sends CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (camera allowed — needed for scanning), COOP. |
| Validate inputs on the server | ✅ | DB `check` constraints + RPC validation (empty announcement rejected, capacity > 0, `end_at > start_at`, ticketing rules). |
| Rotate refresh tokens | ✅ | Refresh-token rotation enabled in the project auth config. |
| Check upload type and size | ⛔ | No file uploads. |
| Make reset links work once | ⛔ | No password-reset flow exists yet (would be a real feature, not hardening). |
| Force HTTPS everywhere | ✅ | Vercel enforces HTTPS + HSTS + `upgrade-insecure-requests`. |
| Add a firewall (WAF) | ✅ | Platform-level (Vercel + Supabase edge). Nothing self-managed. |
| Add DDoS protection | ✅ | Same — absorbed by the platform. |
| Block SSRF in link requests | ⛔ | The app makes no server-side outbound requests. |
| Encrypt sensitive data fields | ✅ | Encryption at rest (AES-256) by Supabase; app-level field encryption would break RLS/querying for no real gain on this data. |
| Use mTLS between services | ⛔ | No internal service mesh; single managed backend. |
| Use signed URLs that expire | ⛔ | No object storage. |
| Give every login error one text | 🆕 | Login now always says "Email or password is incorrect." (5xx excepted). Verified: wrong password and unknown email both return `invalid_credentials`, indistinguishable. |
| Show all logged-in devices | 🔵 | Supabase Auth has session listing; needs a UI. |
| Put an access gateway on admin | ✅ | Admin routes + RLS + `admin_set_role`/audit RLS guard. Every write is audited with the actor. |
| Restrict outgoing traffic | ⛔ | No server processes under our control. |
| Keep a tamper-proof audit log | ✅ | `audit_logs` accepts no client writes (no insert/update/delete policy) — append-only via RPC. Honest caveat: not cryptographically tamper-evident. |

## 📈 SCALABLE

| Item | Verdict | Notes |
|---|---|---|
| Horizontal scaling | ✅ | Serverless; nothing to scale by hand. |
| Move heavy work to a job queue | ⛔ | Announcement fan-out is a single insert…select inside one transaction — faster and atomic compared with a queue. |
| Keep servers stateless | ✅ | Static SPA + stateless PostgREST/RPC. |
| Add load balancing | ✅ | Platform. |
| Circuit breakers | ⛔ | No service mesh to break circuits between. |
| Use idempotency keys | ✅ | The domain gives this for free: unique `(event_id, user_id)`, one-time `check_in`, and promotions that can't double-fire under the row lock. |
| Add autoscaling | ✅ | Platform. |
| Add database read replicas | ⛔ | Free plan has none, and read volume is tiny. Correct answer at this scale is "not yet". |
| Retry with exponential backoff | 🆕 | `fetchWithRetry()` retries transient failures (network/5xx) with 300 ms → 600 ms backoff, and deliberately does **not** retry authorisation errors or zero-row results. 5 unit tests. |
| Store files in object storage | ⛔ | No files. |
| Partition the big tables | ⛔ | Largest table is dozens of rows. Partitioning now would be cargo cult. |
| Add backpressure | ⛔ | No worker pool to push back on. |
| Add event streaming | ⛔ | Out of scope. |
| Set a limit for each customer | ⛔ | No billing/tenancy. |
| Prevent cache stampedes | ⛔ | No shared cache layer to stampede. |
| Give background jobs a priority | ⛔ | No background jobs. |
| Add service discovery | ⛔ | Static endpoint. |
| Give each job its own pool | ⛔ | No job pools. |
| Use materialized views | ⛔ | Would make seat counts *stale* — actively harmful for a capacity system. Counts are computed live in one aggregate. |

## 🛟 RELIABLE

| Item | Verdict | Notes |
|---|---|---|
| Add automated backups | 🆕 ⚠️ | Free plan has **no** automated backups. Added `scripts/backup.sh` (pg_dump over the pooler) — verified working, 52 kB dump. Manual, not scheduled; Pro plan gives daily backups. |
| Implement structured logging | ✅ / 🔵 | Domain audit log is structured JSONB. Platform logs cover infra. |
| Add OpenTelemetry tracing | 🔵 | Not worth wiring for a 3-day build; platform traces are enough. |
| Set API timeouts | 🆕 | Custom `fetch` with a 15 s `AbortController` timeout on every Supabase call, so a hung request surfaces as a retry-able error instead of an endless spinner. |
| Add integration tests | ✅ | 44 tests: 27 against real Postgres (PGlite), 9 frontend, plus `verify:live` (15 live checks). |
| Implement automated rollbacks | ✅ | Vercel instant rollback to any previous deployment. |
| Monitor p95 API latency | 🔵 | Supabase + Vercel dashboards; no custom SLO needed for a demo. |
| Add error tracking | 🔵 | Needs a Sentry account; ErrorBoundary currently logs to console. |
| Add feature flags | ⛔ | Single-team app, no flag service. |
| Add health checks | 🆕 | Static `public/healthz` (returns `ok`, unaffected by SPA rewrites). Point any uptime monitor at `/healthz`. |
| Set up a staging site | 🆕/✅ | Vercel preview deployments per PR + Supabase branching (branching is a paid feature; note it). |
| Add React error boundaries | 🆕 | Root + **per-route** boundaries: a crash in one page keeps the nav usable and offers "Try again". Tested (throwing component → fallback). |
| Add graceful shutdown | ⛔ | Serverless — platform handles SIGTERM. |
| Add a dead-letter queue | ⛔ | No async jobs. |
| Add uptime alerts | 🔵 | Needs a monitor provider (free tiers exist: UptimeRobot/Better Stack). |
| Version database migrations | ✅ | Numbered files `001_`, `002_` + applied via SQL; Supabase records migration history. |
| Load test my app | 🆕 | `npm run load:test` runs N rounds of simultaneous registrations. Measured: **15 rounds × 3 concurrent users, every round exactly 2 confirmed + 1 waitlisted, p95 291 ms**. |
| Run my app in many regions | ⛔ | Single-region (ap-south-1, correct for IIT-H). Multi-region writes need conflict handling — wrong trade-off here. |
| Archive old data automatically | 🔵 | A `pg_cron` job moving old events to an archive table; reasonable later. |
| Give background jobs a priority | ⛔ | No jobs. |

---

## What this pass actually changed

1. **Silent failures fixed** — the most important one. Failed loads rendered as "no events".
2. Skeleton loaders + reserved space (no layout shift).
3. Error boundaries (root + per route) and a real 404 route with a catch-all.
4. CSP + security headers + immutable asset caching in `vercel.json`.
5. Keyboard: skip link, visible focus rings, `main` landmark.
6. `prefers-reduced-motion` support.
7. Parallel data loading on the event page.
8. 15 s fetch timeout on every Supabase call.
9. Manual backup script (free tier has no automated backups).
10. Mobile viewport screenshots + 404 screenshot.

11. Realtime notifications (header badge + page), verified in a browser.
12. Explore hides past events, with a **Show past** toggle.
13. Contrast fix: `slate-400` metadata text was 2.56:1 (below AA) → `slate-500` at 4.76:1.

Tests went 36 → **47**, build clean, `npm audit` 0 vulnerabilities.

## Gaps I found that are NOT in the four lists

The lists are about hardening an existing app. These are holes in the app itself, found while checking flow completeness:

| Gap | Status | Detail |
|---|---|---|
| Notifications needed a reload to appear | 🆕 **fixed** | Added `notifications` to the realtime publication (migration `003_realtime.sql`) + subscriptions in the header badge and notifications page. Verified end-to-end in a real browser: promoted student's notification appeared live with no reload (`npm run verify:realtime`). This was the difference between "the promotion worked" and "the promotion *looked* broken" on stage. |
| Published events never left Explore | 🆕 **fixed** | `start_at` in the past meant an event sat in the list forever. Explore now shows upcoming by default with a **Show past** toggle; logic extracted to a tested `isUpcoming()` helper. |
| No "mark all read" | 🆕 **fixed** | Only per-notification marking existed. |
| ~~No password reset flow~~ | 🆕 **fixed** | `/forgot-password` (neutral response regardless of whether the account exists) + `/reset-password` (recovery session → new password, min 8 chars, confirmation match). Update path verified live. **Trap:** Supabase rejects the reserved `.test` domain (`email_address_invalid`), so reset cannot be demoed with the demo accounts — use a real inbox. |
| No email/push notifications | 🔴 open (documented) | In-app only. |
| `events.status` never auto-completes | 🔴 open | Organizer/admin must mark `completed` manually. A `pg_cron` job would fix it. |
| No server-side pagination | 🔴 open | Explore fetches every published event. Fine at campus scale. |
| No i18n | 🔴 open | English + `en-IN` date formatting only. |

## If there's spare time, in order

Everything cheap and high-value is now done. What genuinely remains:

1. **Ctrl+K command palette** (~1.5 h) — pure polish, no correctness value.
2. **Dark mode** (~1.5 h) — theme tokens; cosmetic.
3. **Email/push notifications** — needs an SMTP or push provider.
4. **Auto-complete past events** — a `pg_cron` job; organizer can already do it manually.
5. **Server-side pagination** — would fight the client-side filters unless search moves to SQL.

## Frontend redesign pass (this iteration)

Scope: presentation only. No migration, RPC signature, RLS policy, auth flow or registration
logic was edited; no route was removed; no dependency added.

| Area | Before | After |
|---|---|---|
| Navigation | one stacked top bar with up to 15 links | role-aware sidebar groups + topbar + mobile drawer, unread notification badge |
| Design tokens | ad-hoc blue/slate utilities | `@theme` token layer (canvas/navy/brand/ink/line/success/warning/danger, radii, shadows) |
| Components | inline markup per page | 15 reusable `ui/` components + 6 domain components |
| Tables | raw `<table>` with horizontal scroll | `DataTable` → stacked labelled cards below `md` (no horizontal scroll anywhere) |
| Destructive actions | `window.confirm()` | `ConfirmDialog` with event context, busy state, Escape/focus handling |
| Empty / loading / error states | mixed, sometimes absent | `EmptyState`, `Skeleton` grid, `ErrorState` with retry on every data surface |
| Forms | labels without hints/errors | `FormField`/`PasswordField` with hints, inline validation, `aria-invalid` |
| Overflow at 390/360 px | untested | audited across 23 routes × 5 widths — PASS |
| Route-level code | pages imported eagerly in one bundle | unchanged: heavy role pages stay lazy with per-route error boundaries |

Still honest gaps (unchanged): no dark mode, no i18n, no server-side pagination, notifications are
in-app only, QR camera path verified on desktop browsers but not on physical phones, and the demo
data can only be restored by re-running `supabase/seed.sql`.
