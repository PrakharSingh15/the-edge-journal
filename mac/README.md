# The Edge Journal · 4.3.0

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

## Start here

Open **The Edge Journal** from your Dock or Applications folder. The greeting uses your name, the local time and your selected theme. It appears after sign-in and every time you launch the app, even immediately after quitting with Command + Q. If you close only the window, it appears when you return after at least 30 seconds. Click or press Escape to skip. With Reduce Motion turned on, the greeting displays briefly without animation.

### Optional browser launcher

Double-click **Open The Edge Journal.command** to start the local journal and open your browser. You can close Terminal. Bookmark [The Edge Journal](http://127.0.0.1:47864) on this Mac and reuse the same launcher after a restart. Opening it twice reuses the running service. Double-click **Stop The Edge Journal.command** to shut it down. Sign out before leaving a shared computer. Closing a browser tab does not end your session.

For an open position, choose **Add trade → Open**. When you exit, select the position in Trade log, choose **Close trade**, enter the exit, check fees and save. A missing fee is different from a confirmed zero. **Review fees** opens the records to correct. Use the trade status menu to find missing initial stops. The daily entry count groups partial exits by opening fill or shared entry ID. Dashboard performance metrics and trade reports still measure individual closed rows.

In **AI Coach**, ask “How much did I pay in fees?” to see gross P&L, recorded charges and net P&L for the selected closed trades. Choose **Compare my tagged mistakes** to review labels you recorded. The 20-Trade Review shows the average outcome in each group. Compare the two sample sizes and open the evidence before drawing conclusions.

1. Sign in with your existing account or select **Create an account**. Choose a username, email, password, first account type and reporting currency. Every new journal starts empty.
2. Save the recovery key in a password manager. This build uses recovery keys. Email is a profile and login identifier. Local accounts work without email delivery. Staging uses a verification code for journal changes.
3. Use the journal selector in the sidebar to create another trading account or switch between journals. Each has a fixed reporting currency, settings, records, playbooks and documents. The active journal follows the user across sessions.
4. Choose **Add trade** for individual trades. The upload button accepts trade files, execution files and an optional one-time Kite preview. Use **Settings → Journal settings** for the starting balance, risk limits, break-even threshold and dashboard widgets.
5. Use the sun or moon to switch themes. Use **Settings → Profile** to update the display name, username, email or password.
6. Choose **AI Coach** with a date range such as This week or This month. Select **Review selected period** and save the response to your notebook. Open a closed trade for a debrief against other closes in that journal.
7. To discuss an entry, create a private space, send its invite code to another user on the same installation, and post a snapshot explicitly. Space membership does not grant access to journals. Changing the invite code invalidates the earlier code. Removing a person does not retract prior posts or invalidate a code, so rotate it too.

## Achievements

Open [Achievements](http://127.0.0.1:47864/#achievements) or select the trophy in the sidebar. A padlock marks each unearned medal. Once a journal earns a medal, select it to see the animation or choose a dated card from the collection to replay it. If a correction removes the last qualifying result, the medal locks again. Choose **Save PNG** for a 1080 × 1350 card. Downloading happens on your device. The card contains the milestone, its date and account type. Amounts are hidden unless you turn them on. The card omits the account name, username, symbol and notes.

The rings and bars show the progress of each locked achievement in the active journal. **Locked** filters the shelf to goals still in progress. **Earned** shows the latest unlocked card for each medal. The total counts distinct medal types. **Your collection** includes repeat cards too.

- **Review rhythm** rewards a note on a closed trade on each of five consecutive active closing days. Add the note in the trade’s **Notes** field. One note qualifies the whole day. Today stays open for a note until midnight in the journal’s time zone. A completed day with closes and no notes breaks the streak.
- **By the book** requires five consecutive closed entries with every named playbook rule marked **Followed**. Add rules under **Playbooks** and choose that strategy on the trade. An absent checklist, missed rule, unknown response or incomplete split breaks the run.
- **Measured pace** rewards five consecutive completed days with entries at or below your **Entries per day** cap. Open positions count toward the cap. The day counts after midnight in the journal’s time zone. Rest days do not break either daily streak.
- **Within budget** rewards ten consecutive closed entries with initial stops and total initial risk at or below **Risk per trade**. Risk uses the absolute difference between entry and stop times units, summed across split exits. A missing stop or a breach resets progress.

Use **Risk limits** on the achievement page to set the two limits. Zero disables that measure. The journal evaluates saved history against current limits and playbook rules. Editing them can unlock or relock a medal. Streaks can earn another card after a break and a new qualifying run. A later break alone does not erase an earned card.

- **Personal best** tracks new positive net records for a single closed row after fees. The first winner starts the record. Ties do not earn another card. Simultaneous closes count together for target progress and only the highest new record in that minute gets a trophy.
- **Fast start** marks the first time cumulative net profit reaches the monthly target on calendar days 1 through 7 in the journal's time zone. **Target reached** marks the same achievement from day 8 onward. The milestone remains if profit subsequently drops. Use the target form to set a positive amount for this month. The journal includes earlier closes this month. Enter zero to clear it. Targets are specific to a month and journal, separate from the all-time profit target.
- **Steady hand** recognizes ten consecutive closed entries with a recorded initial stop, ordered by entry time. A split entry with a common entry ID or matching opening fill counts once. A missing stop breaks the streak. A new run can earn another medal.

Missing fees delay personal records from that close onward and delay affected monthly targets. Record zero only if the fee was zero. Saved history determines your collection, so editing or removing trades or changing this month’s target can change awards. A downloaded PNG remains a snapshot.

A new trade or import can unlock several cards. Browse the newest unlock of each type with the arrows and see the full history in **Your collection**. Previously earned cards stay quiet on login. Uncheck **Celebrate new awards on this device** to skip automatic popups. Reduced-motion mode displays the finished artwork immediately.

## Personal coach and weekly reports

- Open **AI Coach → Set goal**. Pick initial stops, risk budget, daily limits, strategy labels or emotions. Save a target and one sentence about the habit you want to build. Each trading journal remembers its own choice. For risk and daily limits, set the corresponding budget or cap in journal settings first.
- Use **Coach me on this goal**. Compare the latest 20 entries with the previous 20, or up to 20 active days for a daily cap. The coach separates unknowns from scored results and looks for repeated misses by setup, session or symbol. Open the supporting trades to check the finding. Your latest habit sample is independent of the performance date filter. Apple Foundation Models provides a reflection question when available. The numbers remain available without it.
- Open **Weekly reports**. A week runs Monday through Sunday in the journal time zone. The server checks every 15 minutes, at startup and when loading the journal. It catches up after downtime and refreshes corrected figures. Weeks without closed trades are skipped. The comparison uses the immediately preceding calendar week.
- Click a daily bar to inspect trades. Choose **Review this week with AI**, save a copy to Notebook or print to PDF. Reports stay in the app. No scheduled email is sent. Missing fees mean the net figures are provisional.

## Run a private beta on this Mac

1. Double-click **Open Private Beta.command**. Open [the beta](http://127.0.0.1:47875) on this Mac and look for the private beta label. It has a separate database in `~/Library/Application Support/The Edge Journal Beta`. Your personal sign-in is separate.
2. As the operator, double-click **Create Invitation for Private Beta.command**. Keep the printed code private. It works once for 48 hours. At **Create an account**, enter that code along with the new account details. Record the recovery key privately.
3. Use redacted test records. Do not give testers operator access to your Mac. Sign out when finished. **Stop Private Beta.command** stops only the beta. Nothing is published and no invitation is sent automatically.
4. To see or revoke unused invitations, open Terminal in this app folder and run the commands below. Replace INVITATION_ID with the identifier from the list. Revocation affects unused codes only.

```sh
EDGE_DATA="$HOME/Library/Application Support/The Edge Journal Beta" node beta.mjs list
EDGE_DATA="$HOME/Library/Application Support/The Edge Journal Beta" node beta.mjs revoke INVITATION_ID
```

Read the [private beta security review](SECURITY.md) before bringing in testers.

## Your 20-Trade Review

1. Open the journal you want to review. Set the exchange time zone in **Settings → Journal settings**. Use that same clock on all your entries. A zone change leaves saved timestamps unchanged. Overnight sessions spanning midnight are split by calendar date.
2. Import a CSV or enter trades manually. Check the number of new rows, fees and open positions. You can enter the statement net for just the new closed rows. A difference of half a cent or more blocks the import. Files with invalid rows or unmatched fills stop at the first error. Correct and retry. Missing fees make the figures provisional. Enter an explicit zero when appropriate.
3. Choose **20-Trade Review**. Set a risk cap in journal currency, a daily entry limit or a named item from a playbook. Scope it to one strategy or the journal. For checklist review, select Followed or Missed on each trade with that strategy. Older checkbox positions cannot prove the name of a rule and remain unscored.
4. Inspect the baseline and use **Breaches** or **Unknown** to open a supporting trade. Correcting a record changes the active calculation. The latest 20 eligible closed entries at setup form the baseline. If fewer exist, it fills at your pace. Subsequent groups contain 20 different entries each. Groups are ordered by entry time. Historical corrections and backfills can shift the groups.
5. Choose a Monday in the weekly check-in, inspect **Week** or compare adjacent windows. Ask AI Coach for a reflection when the local model is available. Save a week or comparison to Notebook. Saved notes are dated snapshots. Save before revising or retiring a rule. A revision starts a new baseline. Results describe your history and cannot establish causation.
6. Review **Plan & billing** for regional pricing and sign-out controls. All features are unlocked locally. No card is needed. Weekly results refresh in the app. There are no scheduled email reports.

The review groups FIFO close fragments by opening fill. Use one unique **entryid** per original entry for split exits on manually entered trades or trade CSVs. Keep IDs unique across the journal. Multiple distinct opening fills still count separately. Risk is the total initial stop distance times units across the group. Groups with missing stops or ambiguous checklist evidence are unscored. Daily caps count entries in the entire journal, including open positions, before filtering by strategy. Minute ties crossing a cap remain unknown. Replay practice is stored separately. Use separate journals for demo and real records.

## Trading data

Each trade uses one entry and one exit. Enter total underlying units, including the contract multiplier where applicable. All prices and total fees must be in the account currency. There is no FX conversion. Inverse contracts and other nonlinear instruments need a separate valuation workflow.

- **Trade CSV** provides a downloadable header template. Required columns are symbol, side, opened, entry and size. Use Long or Short and local YYYY-MM-DD HH:mm times. For closed trades supply both exit and closed. Currency defaults to the journal currency. The importer recognizes common aliases for price, direction and quantity.
- **Fill CSV** uses symbol, side (buy/sell), quantity, price, timestamp and optional total fees per execution. Use YYYY-MM-DD HH:mm:ss. Include exchange and product if applicable. Import complete flat-to-flat sequences. FIFO matching allocates fees by matched quantity. A partial close can create several journal rows. Only import files containing no prior holdings and no unmatched positions. Stable file order matters. Times are summarized to minutes on trade records.
- **Kite** requests only the current day’s fills from the server when you explicitly fetch them. An INR journal and current Kite Connect credentials are needed. The server uses the credentials for that one request and does not store them in SQLite. Fees are excluded and must be added manually. Verify the matched trades against broker records. No orders are submitted. Live brokerage access has not been tested.
- Exact normalized duplicates are skipped within a journal. New imports remember a fingerprint of each original row so reloading the same file after editing a trade skips that row. Changed source rows, reordered fills and edits to older v3.0 imports may still create duplicates. Compare the preview against the statement first.
- **Settings → Import API** issues a per-journal write-only token. POST JSON containing a `rows` array of journal-format objects to `/api/import`. Supply `Authorization: Bearer <key>` and `Content-Type: application/json` from a trusted server process. Each call appends records and returns added and skipped counts. It does not reconcile open positions. Refresh the journal after automated imports.

- **Custom reporting** combines up to two groupings and a sort metric. Save any combination and drill into the underlying trades. Date filters use local close time or opening time for open positions. The calendar uses the displayed month. Risk & goals references the whole journal.

## How results are calculated

Net P&L is the signed price change times units, less fees. Shorts reverse the sign of the change. Net R divides that result by the initial stop distance times units. Win rate counts positive closes divided by all closes. Expectancy includes flat closes. The custom break-even threshold applies only to the Wins vs losses grouping. Profit factor divides net gains by absolute net losses. The drawdown calculation starts at zero for the reported period.

MFE and MAE show favorable and adverse gross excursions. The theoretical best exit includes fees. Capture is gross realized P&L divided by MFE. Enter both the high and low during the trade to calculate these figures. The optimal historical price may not have been executable.

Coach figures are computed in code. A one-level regression tree compares outcomes across groups with at least three labeled records per side. These exploratory splits can be dominated by outliers. Automatic tags and execution feedback are rule-based. Apple’s model selects evidence and proposes a reflection question. Notes, images and thesis are excluded from the automated evidence prompt. The model runs on the server Mac. Verify outputs against the evidence.

## Operations

The included browser bundle and Apple Silicon coach are built. The local launcher requires Node.js 24 or later. No npm install is needed to run the packaged application. The default data file is `~/Library/Application Support/The Edge Journal/edge.sqlite`. It is separate from the original Tradefold database. There is no automatic migration. The original database had zero saved trades when checked.

The journal export under **Settings → Privacy & security** includes the current journal, its screenshots and research. CSV export respects active filters. Use `npm run backup` to create a checked SQLite snapshot in the data directory’s backups folder. Sessions and import keys are removed from the snapshot. For an exact offline copy, stop the service and protect a copy of the entire data directory. This contains **all** users’ data, credential hashes and sessions. Keep it out of source control. To restore, stop the service and restore a known-good copy to a separate data directory first.

Developers can run `npm ci`, `npm run build`, `npm test` and `npm start` from this directory. Compile the optional model helper with `swiftc -parse-as-library Coach.swift -o Coach`. Use `PORT` and an absolute `EDGE_DATA` test folder to isolate new instances. For a reviewed staging configuration, use an HTTPS reverse proxy on the same host, preserve the original Host header and set `EDGE_ORIGIN` to the exact HTTPS origin without a trailing slash. Node binds to loopback.

Read [Launch readiness](LAUNCH.md) before inviting external users.
