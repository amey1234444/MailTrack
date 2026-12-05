# MailTrack validation — 5 December 2026

Source baseline: `2b5087d` (MailTrack main). This review is for MailTrack, not GO1.

## Fixes

- Updated Next.js 16.4.3 to 16.5.0. The original production build was blocked by the framework's security advisory check. The updated build succeeds and `npm audit --omit=dev` reports zero vulnerabilities.
- Unsent drafts with reply-reference headers no longer create reply events or mark deliveries replied. Draft metadata remains available in the mailbox view.
- Resync now refreshes subject, sender, recipients, thread and received time, rather than only labels, headers and snippet.
- IMAP fallback preserves INBOX classification and the standard Draft flag when Gmail labels are absent.

Existing erroneous reply events are not deleted automatically. These fixes prevent new draft false positives; historical cleanup needs separate inspection.

## Executed checks

- 62 tests passed across six suites, including a run with `NODE_ENV=production` through the supported test launcher.
- TypeScript check passed.
- Next.js production build passed.
- Production dependency audit: zero reported vulnerabilities.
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
