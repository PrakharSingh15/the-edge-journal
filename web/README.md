# The Edge Journal Web · 0.2.0

*Understand your trades. Master your discipline. Build your edge.*

31 December 2026 · Private beta build. The commercial plan is undecided. There is no checkout, tier enforcement, trial timer, broker connection or desktop integration in this release.

## Try it privately

On the development Mac, double-click **Open Web Preview.command**. The preview uses the installed Node 24 runtime and serves the included browser bundle at [localhost](http://localhost:47920). It keeps running after the launcher exits. Reopen the launcher after restarting your Mac. Use the exact localhost address.

On first use, copy the code from the text file the launcher opens, choose **Create account**, enter a new web identity and paste the code. It works once for 48 hours. Reopen the launcher if it expires before registration. Save the recovery key in a password manager. Your personal desktop credentials and database stay separate. Do not paste credentials into support messages or notes.

Choose **Add trade** or **Import CSV**. Use the journal selector to create more accounts. Try **AI Coach**, **Weekly reports**, **Achievements** and **20-Trade Review**. Go to **Web access** for sessions and optional model controls. **Settings → Privacy & security** includes journal export. The weekly archive follows the journal timezone, checks periodically, and catches up when opened. It does not send emails.

## Macro Dashboard

Open **Macro Dashboard** below Dashboard. The overnight window defaults to 21:00–09:00 in the journal’s time zone. **Customize** saves hours, a watchlist and optional in-dashboard reminders separately for each journal. Select a card for its range and momentum. Select the gauge to inspect the five inputs and the 14-day history. Higher scores describe greater risk appetite. They do not estimate the chance of profit.

The local preview requests public prices from Yahoo Finance, news from CNBC, MarketWatch and the Fed, events from the Federal Reserve, BLS and Forex Factory and holidays from NSE. It uses a fixed instrument list. No trades, account identifiers or trade timestamps go to those feeds. Quotes may be delayed. Bars use the most recent observation at or before a boundary. Gold and US index futures are rolling contracts. The two US cash readings are shown separately. No broker execution is supported. Verify schedules and prices at their source. FedWatch opens externally. Consensus and actuals depend on the calendar provider. Session clocks are indicative.

The price cache refreshes every five minutes while visible. Manual refresh has a one-minute cooldown. Some secondary feeds update less often. On failure, the last available local data keeps its original timestamps. Reopening the web app requires its server. The Mac app can use its local database offline. Cloud AI uses the existing web opt-in and configured provider. The Mac uses Apple’s local model where available. Both fall back to calculated summaries.

Opening the page enables automatic capture for that journal. A trade save or another visit reconstructs eligible entries from timestamped bars available for roughly a month. Older entries without coverage stay unclassified. The active journal’s saved entry score, inputs and event context follow the trade. Changes to the entry time trigger a new comparison. Groups use closed trades with known fees. Results require ten matching closes and averages require five observations. The score requires a US equity future plus two other inputs. Event risk is separate. This release is for private evaluation. Public deployment needs approved data sources and redistribution rights. Hosted feeds default to off.

## Profile and trading accounts

Click your name or picture at the bottom of the sidebar to open Settings. In Profile, add or change a photo, check the square center crop and select **Save photo**. You can remove it to return to your initial. Your profile photo follows your journals within this edition and stays out of trade exports and shared posts.

Open the account switcher or the Trading accounts list in Settings. With two or more journals, use the trash icon beside the exact journal, type its name and confirm. Deleting another journal keeps your current one selected. Deleting the active journal opens a remaining one. The last journal has no delete option. Profile deletion is a separate action under Privacy & security. Export any records you wish to keep before deleting a journal.

## Daily performance

Choose **Dashboard → Performance → Daily**. Each bar shows the net result of the visible trades closed that day, after recorded fees. Green bars show profit, red bars show loss and a gray mark at zero indicates break-even. Hover over a bar to see its date and signed amount.

## Personalized greeting

After a successful sign-in or after you dismiss the recovery key on registration, the web app greets you using your first display name or username. It uses the browser's clock. The bull mark and two-line greeting match the active light or dark theme. A single point of light crosses a fine line beneath your name before the dashboard appears. Morning begins at 05:00, afternoon at noon and evening at 17:00. It lasts 2.6 seconds or 1.4 seconds without animation when reduced motion is enabled. Click, tap or press Escape to skip.

When still signed in, close the journal tabs for at least 30 seconds and open the site again to see the greeting. Refreshing, changing journal and navigating within the site skip it. The browser remembers a last-seen timestamp per profile in local storage. No trade data is used. The greeting test uses a disposable database on port 47926 and includes a 31-second wait.

## Architecture

- One Node 24 process serves compiled React assets and same-origin JSON endpoints. SQLite with WAL uses a dedicated local persistent disk. This build targets a single private beta instance. Keep one writer instance and avoid shared network filesystems. Horizontal scaling requires a database and session migration.
- The web data file is journal-web.sqlite, identified by an application ID. Web startup requires an absolute EDGE_WEB_DATA directory. Choose a fresh empty directory. Personal layouts, unsupported databases and newer schema versions are rejected. The preview uses ~/Library/Application Support/Edge Web Preview. No import, synchronization or account link exists to the personal edition.
- One account can have multiple journals. Each session tracks its selected journal. Active views check for changes every 12 seconds and on focus. Dashboard, trade log, analytics, calendar, achievements and weekly reports refresh when safe. Editing screens show an update notice. A stale journal write is rejected. Keep drafts before reloading. There is no offline write queue or real-time collaborative text editing.
- Browser sessions last up to 24 hours with a 30-minute idle cutoff. Expiry and device revocation are checked by the server. The revision poll does not itself renew a session. Registration requires a one-time invite. Email addresses are unverified. Account recovery relies on the user's recovery key.
- The coach calculates evidence and uses prepared questions by default. Optional OpenAI generation requires both EDGE_WEB_AI_KEY and EDGE_WEB_AI_MODEL, plus explicit account opt-in in Web access. Use a compatible Responses model with [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs/). Submitted requests can include questions, trade labels, calculated metrics, goal and commitment, or a rule description. Never put private information in those fields. Trade notes, screenshots and credentials are excluded from automatic model context. The client requests store=false. Review provider retention and costs before enabling. The feature was tested using simulated responses only.

## Development and checks

Use Node 24 and a local Chrome installation for the optional browser check. No package installation is needed to run the prebuilt preview on the development Mac.

```sh
npm ci
npm run build
npm test
npm run test:browser
npm run test:greeting
```

The checks create disposable databases. Keep ports 47920 and 47923 separate. Test output from the packaged build is in CHECKS.txt. For a manual local server outside the Mac launcher, set EDGE_WEB_DATA to a fresh absolute directory and run npm start, then npm run invite in another shell with the same setting. Invite codes are private.

### Local recovery drill

Run `node --test web-tests.mjs` with Node 24. The test starts a local server with a simulated HTTPS origin, creates two disposable users and three journals, snapshots the database and checks that a restart keeps the saved trade. It then starts the restored copy, checks that previous sessions are invalid, signs both people back in and verifies their separate journals. It saves a new trade in the restored copy, restarts again and checks that the original database is unchanged. No private account or external host is used. Test the actual encrypted off-site backup and network configuration separately on staging.

## Proposed hosting procedure

The Docker Compose configuration is a deployment candidate. It has not been run against a cloud provider. Use a dedicated staging hostname and host, restrict ingress to the intended test group, provision persistent encrypted storage and test the recovery process before inviting users. No domain, payment, cloud resource or public service has been activated.

1. Choose an isolated Linux host with Docker Compose. Point a dedicated DNS name at it, configure a private access policy, and prepare certificate validation. Review [Caddy HTTPS setup](https://caddyserver.com/docs/automatic-https/) and [Docker volumes](https://docs.docker.com/engine/storage/volumes/). The candidate exposes Caddy on ports 80 and 443, with the application port internal. Configure access restrictions separately.
2. Set EDGE_HOST to just the hostname, without scheme or path. Keep secrets outside the source archive. Leave AI settings unset until approved. Run the following on the staging host only after deployment approval.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose exec journal node beta.mjs invite
docker compose exec journal node beta.mjs list
docker compose exec journal node beta.mjs revoke INVITATION_ID
```

3. Check /api/health and sign in over HTTPS. Exercise registration, recovery, separate accounts, concurrent updates and revocation across two physical devices. Restart the instance and confirm persistence. Never expose Node directly. The proxy must preserve Host and the exact origin. Disable sensitive request logging.
4. For a non-container deployment, use NODE_ENV=production, EDGE_WEB_ORIGIN set to the exact HTTPS origin, an empty dedicated absolute EDGE_WEB_DATA folder and an internal PORT. Leave EDGE_WEB_CONTAINER unset. Run node server.mjs behind a TLS proxy.

## Backups and release gates

Use node backup.mjs snapshot in the web server environment. The default location is the backups subfolder of web storage. Copy completed snapshots into encrypted off-host storage with restricted access and retention. Restore with node backup.mjs restore /path/to/snapshot.sqlite /new/empty-path where the target does not yet exist. The tool checks SQLite integrity and foreign keys, and removes sessions, active import tokens, outstanding beta invites and AI permissions from the copy. Treat snapshots as sensitive. They contain account records, password hashes, recovery key hashes, journal content and private spaces. Verify row counts and sign-in on a separate instance before cutover. Reissue tokens after restore. No automatic cloud backups or offsite transfer are configured.

Before a broader beta, validate real TLS and DNS, audit dependencies and access controls independently, test tenant isolation and quotas under load, add email verification and MFA, rehearse incident recovery, and review retention, deletion and privacy disclosures. Add pagination and independent attachment storage before large imports. The current design returns the selected journal and its attachments together. Decide on subscriptions and desktop distribution separately.
