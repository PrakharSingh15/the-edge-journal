import { useState, useMemo, useEffect } from "react";
import {
  ArrowRight,
  ListChecks,
  Check,
  NotebookPen,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { pnl, wallClock } from "./model.mjs";
import {
  evaluate,
  summarize,
  feeMissing,
  comparisonChoice,
} from "./review.mjs";
import "./review.css";

const label = (r, cur) =>
  r.type === "risk"
    ? "Initial risk ≤ " + cur + " " + r.limit
    : r.type === "daily"
      ? "At most " + r.limit + " entries per day"
      : r.item;
const ratio = (w) =>
  w.n
    ? w.bad +
      " of " +
      w.n +
      (w.n === 1 ? " breach · " : " breaches · ") +
      Number(w.rate.toFixed(1)) +
      "%"
    : "No eligible entries";
function compare(a, b) {
  if (a.n !== 20 || b.n !== 20)
    return "Comparison pending · Both groups need 20 eligible entries.";
  const change = b.rate - a.rate;
  return change === 0
    ? "Breach rate unchanged"
    : "Breach rate " +
        (change < 0 ? "fell" : "rose") +
        " by " +
        Math.abs(change) +
        " percentage points";
}
export function Reconcile({
  included,
  rows,
  filename,
  cur,
  total,
  changeTotal,
  mismatch,
}) {
  const n = included.filter(feeMissing).length;
  return (
    <div className="reviewstats stack">
      <strong>
        {filename} · {cur}
      </strong>
      <span>
        {included.length} new · {rows.length - included.length} duplicates ·{" "}
        {included.filter((x) => !x.closed).length} open
      </span>
      <span>
        Fees {included.reduce((s, x) => s + x.fees, 0).toFixed(2)} · Closed P&L{" "}
        {included.reduce((s, x) => s + (pnl(x) || 0), 0).toFixed(2)}
      </span>
      {!!n && (
        <small>
          Provisional · Missing or incomplete fees on {n} rows. Only recorded
          charges are deducted.
        </small>
      )}
      <label>
        Statement net for new closed rows (optional)
        <input
          type="number"
          step="any"
          value={total}
          onChange={(e) => changeTotal(e.target.value)}
        />
      </label>
      {mismatch ? (
        <small role="alert">
          Totals differ. Check the statement period, fees and duplicates before
          importing.
        </small>
      ) : (
        total !== "" && <small>Matches to two decimals</small>
      )}
    </div>
  );
}
function useReport(db) {
  const r = db.rules[0];
  return useMemo(
    () => (r && !r.retired ? evaluate(r, db.trades) : null),
    [r, db.trades],
  );
}
export function ReviewBanner({ db, go, cur, book }) {
  const report = useReport(db),
    r = db.rules[0],
    w = report?.windows.at(db.plan.pro ? -1 : 0);
  const week = monday(wallClock(book.zone));
  const recent =
    report && db.plan.pro
      ? summarize(
          report.rows.filter(
            (x) => x.fail !== null && monday(x.opened) === week,
          ),
        )
      : null;
  const action = !w
    ? "Choose a rule"
    : w.n === 20
      ? "Review results"
      : "View progress";
  return (
    <button className="reviewbanner" onClick={() => go(11)}>
      <ListChecks />
      <span>
        <strong>
          {report ? label(r, cur) : "Did you follow your trading plan?"}
        </strong>
        <small>
          {w
            ? (db.plan.pro && report.windows.length > 1
                ? "Follow-up " + (report.windows.length - 1)
                : "Baseline") +
              " · " +
              (!db.plan.pro ? report.windows[0].n : w.n) +
              " / 20 eligible entries" +
              (recent?.n ? " · This week · " + ratio(recent) : "")
            : "Track one rule across 20 entries. Inspect every exception."}
        </small>
      </span>
      <b>{action}</b>
      <ArrowRight />
    </button>
  );
}
function RuleForm({ db, act, cur, book, cancel, alertUser, importer }) {
  const [type, set] = useState("risk"),
    [strategy, scope] = useState("");
  const plays = db.docs.filter((x) => x.kind === "strategy"),
    strategies = [
      ...new Set(
        [
          ...plays.map((x) => x.title),
          ...db.trades.map((t) => t.strategy),
        ].filter(Boolean),
      ),
    ];
  const rules = [
    ...new Set(
      plays
        .filter((x) => !strategy || x.title === strategy)
        .flatMap((x) =>
          (x.rules || "")
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
    ),
  ];
  return (
    <div className="duo">
      <form
        className="panel head stack"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await act("rule", {
              action: "start",
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
            cancel();
          } catch (err) {
            alertUser(err);
          }
        }}
      >
        <h2>{db.rules.length ? "Start a new version" : "Choose one rule"}</h2>
        <label>
          Measure
          <select
            aria-label="Measure"
            name="type"
            value={type}
            onChange={(e) => set(e.target.value)}
          >
            <option value="risk">Initial risk per entry</option>
            <option value="daily">Daily entry limit</option>
            <option value="check">Playbook checklist</option>
          </select>
        </label>
        <label>
          Strategy
          <select
            aria-label="Strategy"
            name="strategy"
            value={strategy}
            onChange={(e) => scope(e.target.value)}
          >
            <option value="">All strategies</option>
            {strategies.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {type === "check" ? (
          <label>
            Checklist item
            <select required name="item">
              <option value="">Choose a rule</option>
              {rules.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            {type === "risk"
              ? "Maximum risk in " + cur
              : "Maximum entries per day"}
            <input
              key={type}
              required
              name="limit"
              min={type === "risk" ? 0.00000001 : 1}
              step={type === "daily" ? 1 : "any"}
              type="number"
              defaultValue={
                (type === "risk" ? book.riskBudget : book.maxTrades) || ""
              }
            />
          </label>
        )}
        <small>
          {type === "risk"
            ? "Initial stop distance × units before fees. Missing stops stay unscored."
            : type === "daily"
              ? "Counts all distinct entries, including open positions, from midnight in journal time. Ties across the limit stay unscored."
              : "Create a playbook with rules, then record Followed or Missed on your trade. Unanswered items stay unscored."}
        </small>
        <div className="row wrap">
          <button className="primary">Start review</button>
          {db.rules[0] && !db.rules[0].retired && (
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <div className="panel head stack">
        <small className="rubric">HOW IT WORKS</small>
        <h2>Start with your own history</h2>
        <p>
          Use the latest 20 eligible closed entries in {book.name}. With fewer
          entries, your baseline builds at your usual pace.
        </p>
        <p>
          The next 20 form a separate comparison. Review the evidence and decide
          whether to keep, revise or retire your rule.
        </p>
        {db.rules.length > 0 && (
          <small>
            A new version starts a fresh baseline. Save the current comparison
            to Notebook before revising.
          </small>
        )}
        <button onClick={importer}>Import history</button>
      </div>
    </div>
  );
}
function resultSplit(w, m) {
  const good = w.n - w.bad;
  return [
    good
      ? "Followed · " +
        good +
        (good === 1 ? " entry · " : " entries · ") +
        m(w.followedNet / good, true) +
        " avg"
      : "Followed · No entries",
    w.bad
      ? "Breached · " +
        w.bad +
        (w.bad === 1 ? " entry · " : " entries · ") +
        m(w.breachedNet / w.bad, true) +
        " avg"
      : "Breached · No entries",
  ];
}
function Score({ title, w, m }) {
  return (
    <div className="panel head stack">
      <div className="row apart">
        <h2>{title}</h2>
        <small>{w.n} / 20</small>
      </div>
      <div className="dots">
        {Array.from({ length: 20 }, (_, i) => (
          <i
            key={i}
            className={w.rows[i] ? (w.rows[i].fail ? "miss" : "ok") : ""}
          />
        ))}
      </div>
      <strong className="bigscore">{ratio(w)}</strong>
      {w.n > 0 && (
        <div className="outcomes">
          {resultSplit(w, m).map((s, i) => (
            <small key={s}>
              <i className={i ? "miss" : "ok"} />
              {s}
            </small>
          ))}
        </div>
      )}
      <small>
        {w.n
          ? w.rows[0].opened.slice(0, 10) +
            " → " +
            w.rows.at(-1).opened.slice(0, 10)
          : "Waiting for closed entries"}
      </small>
      <span>
        {w.missing ? "Provisional P&L" : "Net P&L"} · {m(w.net)}{" "}
        {w.missing ? " · " + w.missing + " incomplete fees" : ""}
      </span>
    </div>
  );
}
function monday(iso) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function Evidence({ list, open, all, m }) {
  const map = new Map(all.map((x) => [x.id, x]));
  return (
    <div className="proof">
      {list.map((x) => (
        <div key={x.ids[0]}>
          <span>
            <b>{x.symbol}</b> <small>{x.opened.replace("T", " ")}</small>
          </span>
          <span>
            <b
              style={{
                color:
                  x.fail === null
                    ? "var(--sub)"
                    : x.fail
                      ? "var(--red)"
                      : "var(--green)",
              }}
            >
              {x.fail === null ? "Unknown" : x.fail ? "Breach" : "Followed"}
            </b>{" "}
            · {x.detail}{" "}
            <small>
              {x.missing ? "Provisional" : "Net"} {m(x.net, true)}
            </small>
          </span>
          <div className="row wrap">
            {x.ids.map((id, i) => (
              <button key={id} onClick={() => open(map.get(id))}>
                {x.ids.length > 1 ? "Lot " + (i + 1) : "Trade"}
                <ChevronRight />
              </button>
            ))}
          </div>
        </div>
      ))}
      {!list.length && <small>No matching entries.</small>}
    </div>
  );
}
export function Review(props) {
  const { db, act, book, cur, go, alertUser, open, m, all, add } = props,
    r = db.rules[0],
    report = useReport(db);
  const [revise, change] = useState(false),
    [index, select] = useState(null),
    [mode, filter] = useState("All"),
    [week, setWeek] = useState(""),
    [note, write] = useState("");
  const pro = db.plan.pro;
  const [thinking, think] = useState(false),
    [prompt, reflect] = useState("");
  useEffect(() => {
    reflect("");
  }, [r?.version, index, db.trades]);
  async function coach() {
    think(true);
    try {
      const input = [
        "[0] " + title.replace(/[\r\n]/g, " ") + " · " + ratio(prior),
        "[1] Follow-up · " + ratio(next),
        "[3] Earlier window " +
          (prior.missing ? "provisional " : "") +
          resultSplit(prior, m).join(", "),
        "[4] Follow-up " +
          (next.missing ? "provisional " : "") +
          resultSplit(next, m).join(", "),
        "[2] Unknown entries " + excluded.length,
        "Current question: What might I check about my process across these two sets of entries?",
      ].join("\n");
      const { reply } = await props.api("coach", { input, actor: db.user.id });
      const question = reply.split("\n").slice(1).join(" ").trim();
      reflect(
        /^(What|Which|How|Did|When|Why|Do|Was|Were|Could|Is) [^.!?\d]{8,240}\?$/i.test(
          question,
        )
          ? question
          : "Which decisions stood out when you reviewed the flagged entries?",
      );
    } catch (e) {
      alertUser(e);
    } finally {
      think(false);
    }
  }
  const today = wallClock(book.zone).slice(0, 10);
  const history = (
    <div className="panel head stack">
      <h2>Rule & import history</h2>
      {db.rules.map((x) => (
        <p key={x.version}>
          v{x.version} · {label(x, cur)} · {x.strategy || "All strategies"} ·{" "}
          {x.started.slice(0, 10)}{" "}
          {x.retired ? " to " + x.retired.slice(0, 10) : " · Active"}
        </p>
      ))}
      {db.imports.map((x, i) => (
        <details key={i}>
          <summary>
            {x.date.slice(0, 10)} · {x.source} · {x.added} imported
          </summary>
          <p>
            {x.skipped} skipped · {x.opened} open · {x.missing} incomplete fees
            · Fees {m(x.fees)} · Closed P&L {m(x.net)} ·{" "}
            {x.statement == null ? "No statement total" : "Statement matched"}
          </p>
        </details>
      ))}
      {!r && !db.imports.length && <small>No reviews or imports yet.</small>}
    </div>
  );
  if (!report || revise)
    return (
      <div className="stack">
        {!pro && r ? (
          <button onClick={() => go(12)}>See Pro for another review</button>
        ) : (
          <RuleForm
            {...props}
            cancel={() => {
              change(false);
              select(null);
              write("");
              setWeek("");
            }}
          />
        )}
        {history}
      </div>
    );
  const { windows, excluded, rows } = report,
    base = windows[0];
  const { complete, focus } = comparisonChoice(windows, r.kept);
  const n = Math.min(index ?? focus, Math.max(1, windows.length - 1));
  const next = windows[n] || summarize([]),
    prior = windows[n - 1] || base;
  const current = monday(today),
    weeks = [...new Set([current, ...rows.map((x) => monday(x.opened))])]
      .sort()
      .reverse();
  const period = weeks.includes(week) ? week : current,
    weekly = rows.filter((x) => monday(x.opened) === period),
    wk = summarize(weekly.filter((x) => x.fail !== null));
  const entries = pro ? [...prior.rows, ...next.rows] : base.rows;
  const visible =
    mode === "Unknown"
      ? excluded
      : mode === "Breaches"
        ? entries.filter((x) => x.fail)
        : mode === "Followed"
          ? entries.filter((x) => !x.fail)
          : mode === "Week"
            ? weekly
            : entries;
  const action = (action) => act("rule", { action }).catch(alertUser);
  const title = label(r, cur);
  const save = async (isWeek) => {
    const summary = (w) =>
      ratio(w) +
      " · " +
      (w.missing ? "Provisional" : "Net") +
      " " +
      m(w.net) +
      (w.n ? "\n" + resultSplit(w, m).join("\n") : "");
    const text = [
      title + " · " + (r.strategy || "All strategies"),
      ...(isWeek
        ? [summary(wk), weekly.length - wk.n + " unknown"]
        : [
            "Window " + n + " · " + summary(prior),
            "Window " + (n + 1) + " · " + summary(next),
            compare(prior, next),
            excluded.length + " unknown in review history",
          ]),
      isWeek ? "" : prompt,
      note,
      ...(isWeek ? weekly : entries).map(
        (x) =>
          x.opened +
          " " +
          x.symbol +
          " · " +
          (x.fail === null ? "Unknown" : x.fail ? "Breach" : "Followed") +
          " · " +
          x.detail +
          " · " +
          (x.missing ? "Provisional " : "Net ") +
          m(x.net, true),
      ),
    ].join("\n");
    try {
      await act("doc", {
        doc: {
          kind: "note",
          date: today,
          type: isWeek ? "Weekly review" : "Rule review",
          title:
            (isWeek
              ? "Week of " + period
              : "20-Trade Review · " + n + " vs " + (n + 1)) +
            " · v" +
            r.version,
          text,
        },
      });
      write("");
    } catch (e) {
      alertUser(e);
    }
  };
  return (
    <div className="stack">
      <div className="panel head stack">
        <div className="row apart wrap">
          <div>
            <small className="rubric">
              RULE V{r.version} · {r.strategy || "All strategies"} · Since{" "}
              {wallClock(book.zone, new Date(r.started)).slice(0, 10)}
            </small>
            <h2>{title}</h2>
          </div>
          <div className="row wrap">
            {pro && next.n === 20 && n + 1 === complete && (
              <button
                onClick={() => action("keep")}
                disabled={r.kept >= complete}
              >
                {r.kept >= complete ? "Rule kept" : "Keep rule"}
              </button>
            )}
            {pro && <button onClick={() => change(true)}>Revise</button>}
            <button
              onClick={() => {
                if (
                  confirm(
                    "Retire this rule? Save a snapshot first if you want to keep this result.",
                  )
                )
                  action("retire");
              }}
            >
              Retire
            </button>
          </div>
        </div>
        <small>
          Closed entries ordered by entry time. Red marks breaches, green marks
          followed rules. Edits recalculate results.{" "}
          {r.type === "daily"
            ? "Counts the full journal day from midnight, including open entries."
            : ""}
        </small>
      </div>
      <div className="duo">
        <Score
          title={pro && n > 1 ? "Follow-up " + (n - 1) : "Baseline"}
          w={pro ? prior : base}
          m={m}
        />
        {pro ? (
          <Score title={"Follow-up " + n} w={next} m={m} />
        ) : (
          <div className="panel head stack">
            <h2>Track what changes</h2>
            <p>
              Keep your baseline and compare the next 20 entries at your own
              pace.
            </p>
            <button onClick={() => go(12)}>Explore Edge Pro</button>
          </div>
        )}
      </div>
      {pro && (
        <div className="panel head stack">
          <div className="row apart wrap">
            <strong>{compare(prior, next)}</strong>
            {windows.length > 2 && (
              <select
                aria-label="Comparison"
                value={n}
                onChange={(e) => select(+e.target.value)}
              >
                {windows.slice(1).map((_, i) => (
                  <option key={i} value={i + 1}>
                    Windows {i + 1} and {i + 2}
                  </option>
                ))}
              </select>
            )}
          </div>
          <small>
            These observations do not establish cause or predict future profit.
            Unknown entries are excluded from both counts.
          </small>
          <div className="row apart wrap">
            <h2>Weekly check-in</h2>
            <select
              aria-label="Week"
              value={period}
              onChange={(e) => {
                setWeek(e.target.value);
                filter("Week");
              }}
            >
              {weeks.map((w) => (
                <option key={w} value={w}>
                  Week of {w}
                </option>
              ))}
            </select>
          </div>
          <p>
            {ratio(wk)} · {weekly.length - wk.n} unknown
            {wk.n > 0 && (
              <>
                {" "}
                · {wk.missing ? "Provisional" : "Net"} {m(wk.net)} across
                eligible entries
              </>
            )}
          </p>
          {db.ready && prior.n > 0 && (
            <div className="row wrap">
              <button disabled={thinking} onClick={coach}>
                {thinking ? "Reviewing…" : "Ask AI Coach"}
              </button>
              <small>
                Uses the rule, counts and averages in this comparison.
              </small>
            </div>
          )}
          <label>
            {prompt || "What made the rule easier or harder to follow?"}
            <textarea
              value={note}
              onChange={(e) => write(e.target.value)}
              maxLength={2000}
              rows="2"
              placeholder="Write a reflection to include in Notebook…"
            />
          </label>
          <div className="row wrap">
            <button onClick={() => save(true)}>
              <NotebookPen />
              Save week
            </button>
            <button onClick={() => save(false)}>Save comparison</button>
            <button onClick={() => go(6)}>Notebook</button>
          </div>
        </div>
      )}
      <div className="panel head stack">
        <div className="row apart wrap">
          <h2>Trade evidence</h2>
          <button onClick={add}>Add trade</button>
        </div>
        <div className="row wrap">
          {[
            "All",
            "Breaches",
            "Followed",
            "Unknown",
            ...(pro ? ["Week"] : []),
          ].map((x) => (
            <button
              className={mode === x ? "selected" : ""}
              key={x}
              onClick={() => filter(x)}
            >
              {x}
              {x === "Unknown" ? " · " + excluded.length : ""}
            </button>
          ))}
        </div>
        {mode === "Unknown" && (
          <small>All unscored entries since the baseline began.</small>
        )}
        <Evidence list={visible} open={open} all={all} m={m} />
      </div>
      {history}
    </div>
  );
}
export function Plan({ db, book, go, act, api, alertUser, refresh }) {
  const p = db.plan,
    [region, market] = useState(book.currency === "INR" ? "inr" : "usd"),
    [annual, year] = useState(false),
    [busy, wait] = useState(false),
    [message, tell] = useState("");
  const india = region === "inr",
    monthly = india ? "₹199" : "$7.99",
    yearly = india ? "₹1,499" : "$69",
    date = (n) => new Date(n).toLocaleDateString();
  async function run(op, d = {}) {
    wait(true);
    tell("");
    try {
      if (["checkout", "portal"].includes(op)) {
        const { url } = await api(op, { actor: db.user.id, ...d });
        location.assign(url);
        return;
      }
      await act(op, d);
      tell(
        {
          "signout-others": "Other sessions closed.",
          "send-code": "Check your email for a six-digit code.",
          "verify-code": "Email verified.",
          trial: "Pro preview started.",
        }[op],
      );
    } catch (e) {
      alertUser(e);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack">
      <div className="panel head stack">
        <div className="row apart wrap">
          <h2>
            <ShieldCheck />
            {p.local
              ? "Local edition"
              : p.paid
                ? "Edge Pro"
                : p.pro
                  ? "Pro preview"
                  : "Free"}
          </h2>
          <div className="row wrap">
            <button onClick={() => run("signout-others")}>
              Sign out other devices
            </button>
            {p.portal && (
              <button onClick={() => run("portal")}>
                Invoices & cancellation
              </button>
            )}
          </div>
        </div>
        <p>
          {p.local
            ? "All journal tools are unlocked on this Mac. Subscriptions and charges are disabled."
            : p.paid
              ? "Pro access through " + date(p.until)
              : p.pro
                ? "Preview ends " + date(p.trial) + ". No automatic charge."
                : p.subscribed
                  ? "Billing status · " + p.status
                  : "Your trades remain available for review and export."}
        </p>
        {!p.verified && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              run("verify-code", { code: e.target.code.value });
            }}
          >
            <label>
              Email verification · {db.user.email}
              <input
                name="code"
                required
                pattern="[0-9]{6}"
                placeholder="Six-digit code"
              />
            </label>
            <div className="row wrap">
              <button
                disabled={busy || !p.mail}
                type="button"
                onClick={() => run("send-code")}
              >
                Send code
              </button>
              <button disabled={busy}>Verify email</button>
            </div>
            {!p.mail && (
              <small>Delivery is not configured on this server.</small>
            )}
          </form>
        )}
        {message && <strong role="status">{message}</strong>}
      </div>
      <div className="row apart wrap">
        <h2>Did you follow your plan more often?</h2>
        <div className="seg">
          {["inr", "usd"].map((x) => (
            <button
              key={x}
              className={region === x ? "sel" : ""}
              onClick={() => market(x)}
            >
              {x === "inr" ? "India" : "International"}
            </button>
          ))}
        </div>
      </div>
      <div className="duo plans">
        <div className="panel head stack">
          <h2>Free</h2>
          <strong className="bigscore">{india ? "₹0" : "$0"}</strong>
          {[
            "One editable journal",
            "Unlimited manual entries and trade CSV",
            "Dashboard, calendar and notes",
            "First rule baseline and full export",
          ].map((x) => (
            <span className="row" key={x}>
              <Check />
              {x}
            </span>
          ))}
          <button onClick={() => go(11)}>Review my first 20 trades</button>
        </div>
        <div className="panel head stack premium">
          <div className="row apart wrap">
            <h2>Edge Pro</h2>
            <div className="seg">
              <button
                onClick={() => year(false)}
                className={!annual ? "sel" : ""}
              >
                Monthly
              </button>
              <button
                onClick={() => year(true)}
                className={annual ? "sel" : ""}
              >
                Yearly
              </button>
            </div>
          </div>
          <strong className="bigscore">
            {annual ? yearly + " / year" : monthly + " / month"}
          </strong>
          <small>
            {monthly} monthly or {yearly} upfront per year · Save{" "}
            {india ? "₹889" : "$26.88"} annually
          </small>
          {[
            "All your journals under one account",
            "Follow-up reviews with weekly check-ins",
            "Playbooks, charts and screenshots",
            "Private spaces and " +
              (db.ready ? "AI debriefs" : "statistical debriefs"),
          ].map((x) => (
            <span className="row" key={x}>
              <Check />
              {x}
            </span>
          ))}
          {!p.pro && !p.trial && !p.subscribed && (
            <button
              disabled={!p.verified || busy}
              className="primary"
              onClick={() => run("trial")}
            >
              Try Pro for 14 days · No card
            </button>
          )}
          {!p.local && !p.subscribed && p.billing && (!annual || p.annual) && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                run("checkout", {
                  country: e.target.country.value.toUpperCase(),
                  currency: region,
                  interval: annual ? "year" : "month",
                });
              }}
            >
              <label>
                Billing country code
                <input
                  key={region}
                  name="country"
                  required
                  pattern="[a-zA-Z]{2}"
                  defaultValue={india ? "IN" : ""}
                  readOnly={india}
                  placeholder="US"
                />
              </label>
              <small>
                Renews {annual ? "annually" : "monthly"} until cancelled.
                Subscribing starts billing immediately. Confirm your address and
                total at checkout.
              </small>
              <button disabled={!p.verified || busy}>
                Continue to checkout
              </button>
            </form>
          )}
          {!p.billing ? (
            <small>Price preview only · Checkout is off.</small>
          ) : (
            annual &&
            !p.annual && <small>Annual enrollment is currently closed.</small>
          )}
        </div>
      </div>
      {!p.local && <button onClick={refresh}>Refresh plan status</button>}
    </div>
  );
}
