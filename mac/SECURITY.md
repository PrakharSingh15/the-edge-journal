# The Edge Journal 4.0 · Private beta security review

27 December 2026 · Internal review of the local Mac build, its dependencies and the registration, session, authorization and backup code.

**Decision** — Run a supervised, invitation-only pilot on a trusted Mac with redacted data. Keep remote and paid access closed pending the controls below. This developer review does not constitute an independent penetration test or certification.

## Changes verified

| Risk | Control and evidence |
| --- | --- |
| Unapproved registration | Beta registrations require a random, single-use code. The database stores a digest. The code expires in 48 hours and is consumed during registration. Tests covered missing, expired, revoked, valid and reused codes. The browser signup and sign-out flow passed on a disposable database. |
| Mixing owner and tester accounts | Separate launcher, port, cookie name and database. The server refuses to turn an existing populated personal database into a beta or start a beta database in unrestricted mode. Account tests checked isolation and rejection of changes to another user's journal. |
| Stale access | Beta sessions have a 30-minute server inactivity limit and a 24-hour maximum lifetime. Expired access was rejected in a test. Save work frequently. Reading a page without a server request does not extend the session. Cookies use HttpOnly and SameSite Strict. Hosted cookies additionally require HTTPS. See [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). |
| Credentials and browser exposure | Reviewed password derivation with a random salt and scrypt at N=131072, r=8, p=1 against [OWASP password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). Reviewed origin and host checks, frame blocking and the same-origin script policy. Inline styles are permitted. |
| Indirect sharing | Reviewed access boundaries using [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html). Tests covered space membership, import key permissions and account separation. A shared post is a separate copy. Rotate space codes when removing members. |
| Restored access | The backup tool strips sessions, session activity, import keys, verification challenges and pending beta invitations. A synthetic snapshot restored into a new folder passed SQLite integrity checks and retained its account while dropping the unused invitation. |
| AI privacy | Calculations run in journal code. Coach input can include goals, commitments, labels and calculated evidence. Automated evidence omits private notes and images. A test checked note exclusion. Do not put secrets or identifying details in prompts, labels or commitments. |
| Dependencies | The locked package scan with npm audit reported zero known vulnerabilities on the review date. This check does not cover the operating system, Node runtime, native model or future disclosures. |

## Remaining work in priority order

1. **Before inviting anyone remotely**, provision an isolated host, a private HTTPS access gateway with MFA, trusted operator accounts and encrypted storage. Verify proxy headers, secure cookies, origin handling and account removal end to end. Local loopback limits network exposure. Anyone with access to the operator's files can read the database or issue invitations. A redeemed invitation cannot be revoked to disable a user.
2. **Before storing real customer statements**, automate encrypted off-device backups, rehearse recovery and deletion, document retention, limit access to exports and define an incident owner. Database files, exports and snapshots lack application-level encryption. Protect the recovery key separately.
3. **Before expanding beta**, add shared rate limiting, storage quotas, stricter attachment validation and operational alerts that exclude trade content and secrets. Test under expected load. Current controls run within one process.
4. **Before public launch**, commission an independent security and privacy review of the hosted environment. Validate email and billing with provider test accounts. No public endpoint, real payment, live brokerage connection or remote delivery was tested here.

If unexpected access is suspected, stop the beta with **Stop Private Beta.command**, restrict file access, preserve evidence privately and review accounts and active sessions before restarting. Never put a journal database, invitation, recovery key or API token into a support ticket.
