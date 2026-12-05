# MailTrack validation — 5 December 2026

Source baseline: `2b5087d` (MailTrack main). This review is for MailTrack, not GO1.

## Fixes

- Updated Next.js 16.4.3 to 16.5.0. The original production build was blocked by the framework's security advisory check. The updated build succeeds and `npm audit --omit=dev` reports zero vulnerabilities.
- Unsent drafts with reply-reference headers no longer create reply events or mark deliveries replied. Draft metadata remains available in the mailbox view.
- Resync now refreshes subject, sender, recipients, thread and received time, rather than only labels, headers and snippet.
- IMAP fallback preserves INBOX classification and the standard Draft flag when Gmail labels are absent.

Existing erroneous reply events are not deleted automatically. These fixes prevent new draft false positives; historical cleanup needs separate inspection.

## Executed checks

- 74 tests passed across eight suites, including a run with `NODE_ENV=production` through the supported test launcher.
- TypeScript check passed.
- Next.js production build passed.
- Full dependency audit, including test tooling: zero reported vulnerabilities.
- Regression tests reproduced the draft false-positive and stale metadata defects before fixes.

| Feature | Evidence and boundary |
| --- | --- |
| App Password sign-in, consent, encryption, allowlist, sessions | Automated routes and database assertions; Google authentication mocked |
| Invitations, exact-address approval, expiry/single use, revocation | Automated route and database tests; invitation transport mocked |
| To/Cc/Bcc, unique copies, MIME, batches, idempotency, uncertain sends | Automated tests; SMTP transport mocked |
| Mailbox sync, previews, labels, search/pagination, reply correlation | Automated IMAP/Gmail fixtures and real embedded PostgreSQL queries |
| Open pixels, clicks, no-cache responses, CSV, tenant isolation | Automated route tests; actual recipient image caching unverified |
| PDF upload, shares, events, downloads, revocation and analytics | Automated route tests; real recipient PDF canvas interaction unverified |
| Settings, disconnect, workspace deletion | Automated tests against isolated fixtures; no production data deleted |
| Composer, connection form, public pages | React/jsdom checks; not a full browser end-to-end pass |
| Vercel cron, live notifications, real Gmail delivery | Not verified against production |

The expanded suite checks duplicate PDF IDs: the existing implementation correctly creates a single share, so no change was needed there.

## Live-service blockers

No test email was sent. This execution environment cannot resolve `smtp.gmail.com` or `imap.gmail.com`, so live TLS authentication and sending could not start. No supplied App Password was written to a file, committed or used in these tests.

The previously recorded Vercel branch domain redirects to Vercel SSO. Public pixel, link and PDF routes need an accessible deployment. The current public production URL is still required for live validation. No production deployment or merge was performed.

A complete acceptance run still needs: sign in on the actual deployment, send one explicitly labeled tracked email to the user-designated test inbox, confirm receipt, open/click/view/download its PDF, reply from the recipient inbox, sync, and verify the resulting analytics. SMTP acceptance alone must not be reported as inbox delivery, and an image request must not be reported as proof of reading.


## Workspace redesign and hardening follow-up

The workspace now has a Geist-inspired dark/light theme, compact navigation, a responsive metrics grid, refined tables/status badges, an interactive line chart, exact-value keyboard controls, and a chart data table. Dates are seven consecutive calendar days in the selected timezone, including DST boundaries. Requests discard stale dashboard responses and show update errors. Settings includes accurate privacy disclosures and sign-out of other devices.

API changes add persistent shared request limits, a per-user budget, separate sync limits, Retry-After on 429 responses, centralized Origin/Fetch Metadata checks, strict JSON content type and streamed byte limits for JSON/PDF upload. Sign-in rotates the current session; the session-revocation endpoint preserves the active device and other tenants. Database queries have deadlines. Protected HTML uses per-request CSP nonces. Public static pages retain the baseline policy. Existing tenant-isolation and consent tests continue to pass.

Protected login/connect HTML was fetched from the production build in an isolated local smoke check: all 12 script tags on each page matched its CSP nonce and Cache-Control was private, no-store. Unconfigured workspace access redirected to login. This does not verify live mailbox authentication.

Node is pinned to 24.x to match Vercel project settings and CI. Vitest is upgraded to 5.1.2; this resolves the full audit's test-tooling vulnerabilities, including tinypool. CI now audits both production and development dependencies. Deployment scripts label the tests, build and migration stages; missing credentials still fail closed.

### Limits of this follow-up

- The cloud browser could not reach the local preview; no visual browser acceptance, mobile-device acceptance or screenshot verification is claimed for the redesign. React/jsdom interactions and chart semantics were tested.
- Vercel logs provided by the user show Node 26 selection and dependency warnings, but stop before the actual fatal error. These warnings are addressed; the underlying prior deployment failure is not inferred from an incomplete log.
- No Vercel firewall settings were changed. Application rate limits complement platform DDoS mitigation; they do not make the application immune to attacks.
- End-to-end encryption was not implemented. UI/privacy wording accurately discloses server access; credential encryption at rest and TLS are not represented as end-to-end encryption.
- Production Gmail send/receive/open/click/reply acceptance remains outstanding, and no test email was sent.

## Remote validation follow-up

GitHub Actions run 47544873824 for commit `2db9c3` passed installation, PostgreSQL migrations twice, production-mode tests, type checking, production build and the full dependency audit. The Vercel check for the same commit reported failure; its authenticated build logs are still needed to identify the cause. The new failed preview is https://vercel.com/amey-bhagwatkars-projects/mailtrack/9ZME94Qkh4LP2Le954sM9yti9QSz . No successful deployment is claimed.

## Deployment diagnostic follow-up

The subsequent log confirms installation succeeds with zero audit findings and reaches `scripts/vercel-build.mjs`, but still omits the error output. The cause of the hosted failure remains unconfirmed. Running the script without deployment configuration reproduces a configuration-stage exit; all 74 existing tests also pass with Vercel preview flags.

The deployment script now flushes stage diagnostics synchronously, names the Preview/Production configuration scope, gives configuration remediation instructions, and reports child-process exit codes/signals. Two subprocess regression cases verify early failure in both scopes without leaking secret values or starting tests/migrations. GitHub CI now exercises the exact Vercel deployment command against PostgreSQL with disposable configuration, replacing separate test/build steps. Required configuration checks remain enforced.
