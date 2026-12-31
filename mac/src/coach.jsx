import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  SlidersHorizontal,
  NotebookPen,
  Printer,
  CalendarDays,
  Target,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { goals, focusReport, shiftDay, weekStart } from "./insights.mjs";
import { pnl, wallClock } from "./model.mjs";
const percent = (x) => (x == null ? "—" : Number(x.toFixed(1)) + "%");
const change = (x) => (x > 0 ? "+" : "") + Number(x.toFixed(1));
const tone = (n) => (n === 0 ? "" : n > 0 ? "pos" : "neg");
const dateText = (s, year = false) =>
  new Date(s + "T00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
const interval = (w) => dateText(w.start) + " – " + dateText(w.end, true);
function Ring({ rate }) {
  return (
    <div className="goalring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" />
        <circle
          className="sweep"
          cx="50"
          cy="50"
          r="42"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - (rate || 0)}
        />
      </svg>
      <b>{percent(rate)}</b>
    </div>
  );
}
function Motif() {
  return (
    <svg
      className="motif"
      viewBox="0 0 310 115"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          d={"M" + i * 26 + " 0v115"}
          stroke="currentColor"
          opacity=".12"
        />
      ))}
      {[22, 48, 74, 100].map((y) => (
        <path
          key={y}
          d={"M0 " + y + "H310"}
          stroke="currentColor"
          opacity=".12"
        />
      ))}
      <path
        className="wave"
        d="M0 95C35 96 49 49 86 66S142 99 173 59S242 62 315 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      {[82, 72, 59, 75, 83, 70, 56, 46, 53, 36, 40, 22].map((y, i) => (
        <g
          key={i}
          transform={"translate(" + (15 + 26 * i) + "," + y + ")"}
          opacity={i % 3 === 0 ? 0.32 : 0.8}
        >
          <path d="M0 -20v40" stroke="currentColor" />
          <rect
            x="-5"
            y="-10"
            width="10"
            height={17 + (i % 4) * 2}
            rx="2"
            fill="currentColor"
          />
        </g>
      ))}
    </svg>
  );
}
export function Brief({ book, db, go, m }) {
  const w = db.weeks[0],
    fresh = w && db.seen !== w.start;
  if (!db.plan.pro)
    return (
      <button className="reviewbanner" onClick={() => go(12)}>
        <Sparkles />
        Explore personalized coaching and weekly reports
        <ArrowRight />
      </button>
    );
  const goal = focusReport(book, db.trades, db.coaching);
  return (
    <div className="brief">
      <button className="goalcard" onClick={() => go(4)}>
        <Motif />
        <Ring rate={goal.recent.rate} />
        <span>
          <small>COACH · {goals[goal.focus][0]}</small>
          <strong>
            {goal.recent.n
              ? goal.recent.met +
                " of " +
                goal.recent.n +
                " " +
                goal.noun +
                " met your goal"
              : "Personalize your coach"}
          </strong>
          <small>
            {goal.recent.n
              ? "Target " + goal.target + "% · Review your progress"
              : "Pick a habit to track in " + book.name}
          </small>
        </span>
        <ArrowUpRight />
      </button>
      <button className="weeklycard" onClick={() => go(13)}>
        <CalendarDays />
        <span>
          <small>WEEKLY REPORT {fresh ? " · NEW" : ""}</small>
          <strong>{w ? interval(w) : "Every Monday"}</strong>
          <small>
            {w
              ? (w.missing ? "Provisional " : "Net ") +
                m(w.net, true) +
                " · " +
                w.n +
                " closed"
              : "Automatic review in journal time"}
          </small>
        </span>
        <ArrowRight />
      </button>
    </div>
  );
}
export function CoachProfile({ book, db, act, alertUser, open, go, ask }) {
  const [editing, edit] = useState(false),
    [more, details] = useState(false),
    [busy, wait] = useState(false);
  const { focus, recent, previous, target, noun, need, message, pattern } =
    focusReport(book, db.trades, db.coaching);
  const diff =
    previous.n && recent.n
      ? change(recent.rate - previous.rate) + " percentage points"
      : null;
  async function save(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    wait(true);
    try {
      await act("coaching", { ...d, target: Number(d.target) });
      edit(false);
    } catch (err) {
      alertUser(err);
    } finally {
      wait(false);
    }
  }
  const map = new Map(db.trades.map((t) => [t.id, t]));
  return (
    <section className="panel head stack coachprofile">
      <div className="row apart wrap">
        <div>
          <small className="rubric">YOUR FOCUS · {book.name}</small>
          <h2>{goals[focus][0]}</h2>
        </div>
        <button onClick={() => edit(!editing)}>
          <SlidersHorizontal />
          {editing ? "Cancel" : "Set goal"}
        </button>
      </div>
      {editing ? (
        <form className="stack" onSubmit={save}>
          <div className="duo">
            <label>
              Coaching focus
              <select name="focus" defaultValue={focus}>
                {Object.entries(goals).map(([key, g]) => (
                  <option key={key} value={key}>
                    {g[0]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Target adherence (%)
              <input
                type="number"
                name="target"
                defaultValue={target}
                min={1}
                max={100}
                required
              />
            </label>
          </div>
          <label>
            My commitment
            <input
              name="commitment"
              maxLength={220}
              defaultValue={db.coaching.commitment}
              placeholder="I’ll record my stop before I review the result."
            />
          </label>
          <small>
            Saved only for {book.name}. Your goal, recent counts and commitment
            inform the on-device coach. Leave the commitment blank to clear it.
          </small>
          <div className="row wrap">
            <button className="primary" disabled={busy}>
              <Check />
              Save goal
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="goalbody">
            <Ring rate={recent.rate} />
            <div>
              <strong>{goals[focus][1]}</strong>
              <p>
                {recent.n
                  ? recent.met + " of " + recent.n + " scored " + noun + " · "
                  : ""}
                Target {target}%{" "}
                {diff
                  ? " · " + diff + " vs previous " + previous.n + " scored"
                  : ""}
              </p>
              <div
                className="habitdots"
                aria-label="Latest 20 observations, oldest first"
              >
                {Array.from({ length: 20 }, (_, i) => {
                  const x = recent.rows[i];
                  return (
                    <i
                      key={i}
                      className={
                        x
                          ? x.pass === null
                            ? "unknown"
                            : x.pass
                              ? "hit"
                              : "miss"
                          : ""
                      }
                      title={
                        x
                          ? x.date +
                            " · " +
                            x.name +
                            " · " +
                            (x.pass === null
                              ? "Unknown"
                              : x.pass
                                ? "Met"
                                : "Missed")
                          : "No observation"
                      }
                    />
                  );
                })}
              </div>
              <small>
                Latest 20 {noun} · Whole journal · {recent.unknown} unscored
              </small>
            </div>
          </div>
          {pattern && (
            <div className="stack">
              <strong>Pattern to review</strong>
              <p>{pattern.text}</p>
              <div className="row wrap">
                {pattern.ids.slice(0, 5).map((id) => (
                  <button key={id} onClick={() => open(map.get(id))}>
                    {map.get(id).symbol} ·{" "}
                    {dateText(map.get(id).opened.slice(0, 10))} <ArrowUpRight />
                  </button>
                ))}
              </div>
            </div>
          )}
          {db.coaching.commitment && (
            <p className="pledge">“{db.coaching.commitment}”</p>
          )}
          <div className="row wrap apart">
            <p>{message}</p>
            <div className="row wrap">
              {need && <button onClick={go}>Journal settings</button>}
              {recent.rows.length > 0 && (
                <button onClick={() => details(!more)}>
                  Evidence <ChevronDown />
                </button>
              )}
              {recent.n > 0 && (
                <button onClick={ask} className="primary">
                  <Sparkles />
                  Coach me on this goal
                </button>
              )}
            </div>
          </div>
          {more && (
            <div className="coachproof">
              {[...recent.rows].reverse().map((x, i) => (
                <div key={i} className="row apart wrap">
                  <span>
                    {x.date} · {x.name}
                  </span>
                  <b className={x.pass === null ? "" : x.pass ? "pos" : "neg"}>
                    {x.pass === null ? "Unknown" : x.pass ? "Met" : "Missed"}
                  </b>
                  <div className="row wrap">
                    {x.ids.map((id, j) => (
                      <button key={id} onClick={() => open(map.get(id))}>
                        {x.ids.length === 1 ? "View entry" : "Lot " + (j + 1)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function summary(w, m) {
  const notes = [
    (w.missing ? "Provisional" : "Net") +
      " P&L " +
      m(w.net, true) +
      " · Gross " +
      m(w.gross, true) +
      " · Recorded fees " +
      m(w.fees),
    w.n +
      " closes · " +
      w.win +
      " wins · " +
      w.loss +
      " losses · " +
      w.flat +
      " flat · " +
      percent(w.rate) +
      " win rate",
    "Average " + m(w.avg, true) + " · Max drawdown " + m(w.dd),
  ];
  if (w.prior)
    notes.push(
      (w.missing || w.prior.missing ? "Provisional change" : "Change") +
        " vs prior week " +
        m(w.net - w.prior.net, true),
    );
  if (w.missing) notes.push(w.missing + " incomplete fee records");
  notes.push(
    w.noStop +
      " without initial stops · " +
      w.flags +
      " flagged FOMO or revenge",
  );
  return notes;
}
export function Weekly({ db, book, act, go, open, alertUser, m, ask }) {
  const [start, select] = useState(""),
    [day, pick] = useState(""),
    [saved, done] = useState(false);
  const w = db.weeks.find((x) => x.start === start) || db.weeks[0],
    idx = db.weeks.indexOf(w);
  const today = wallClock(book.zone).slice(0, 10);
  const upcoming = shiftDay(weekStart(today), 7);
  function choose(v) {
    select(v);
    pick("");
    done(false);
  }
  if (!w)
    return (
      <section className="panel head stack emptyweek">
        <CalendarDays />
        <h2>Your first report</h2>
        <p>
          Closed trades from this week will appear on {dateText(upcoming, true)}{" "}
          in {book.zone}. If the journal is closed, it catches up when you
          reopen it.
        </p>
        <p>
          Import earlier trading history to generate reports for completed weeks
          now.
        </p>
        <div className="row wrap">
          <button className="primary" onClick={() => go(1)}>
            Open trade log <ArrowRight />
          </button>
          <button onClick={() => go(4)}>Set a coaching goal</button>
        </div>
      </section>
    );
  const max = Math.max(...Object.values(w.days).map(Math.abs), 0.01);
  const trades = db.trades
    .filter(
      (t) =>
        t.closed &&
        t.closed.slice(0, 10) >= w.start &&
        t.closed.slice(0, 10) <= w.end &&
        (!day || t.closed.startsWith(day)),
    )
    .reverse();
  const lines = summary(w, m);
  const question = w.missing
    ? "Which statements can confirm your missing fees?"
    : w.noStop
      ? "What made it difficult to record a stop on each entry?"
      : w.flags
        ? "What happened just before the trades you flagged?"
        : "Which decision would you repeat next week, and why?";
  const newest = idx === 0 && db.seen !== w.start;
  async function save() {
    try {
      await act("doc", {
        doc: {
          kind: "note",
          type: "Weekly review",
          date: today,
          title: "Performance · " + interval(w),
          text: [
            book.name + " · " + book.zone,
            ...lines,
            ...w.setups.map(
              (x) => x.label + " · " + x.n + " closes · " + m(x.net, true),
            ),
            question,
          ].join("\n"),
        },
      });
      done(true);
    } catch (e) {
      alertUser(e);
    }
  }
  return (
    <article className="stack weekprint">
      <div className="row wrap apart">
        <div className="row wrap">
          <button
            disabled={idx === db.weeks.length - 1}
            aria-label="Earlier report"
            onClick={() => choose(db.weeks[idx + 1].start)}
          >
            <ChevronLeft />
          </button>
          <select
            value={w.start}
            aria-label="Report week"
            onChange={(e) => choose(e.target.value)}
          >
            {db.weeks.map((x) => (
              <option key={x.start} value={x.start}>
                {interval(x)}
              </option>
            ))}
          </select>
          <button
            disabled={!idx}
            aria-label="Later report"
            onClick={() => choose(db.weeks[idx - 1].start)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="row wrap">
          {newest && (
            <button
              onClick={() =>
                act("read-week", { start: w.start }).catch(alertUser)
              }
            >
              Mark as read
            </button>
          )}
          <button
            onClick={() => {
              pick("");
              setTimeout(() => window.print(), 75);
            }}
          >
            <Printer />
            Print / PDF
          </button>
          <button disabled={saved} onClick={save}>
            <NotebookPen />
            {saved ? "Saved to Notebook" : "Save snapshot"}
          </button>
        </div>
      </div>
      <section className="panel head weekhero">
        <Motif />
        <div>
          <small>
            WEEK IN REVIEW · {book.name} · {interval(w)}
          </small>
          <h2>{m(w.net, true)}</h2>
          <p>
            {w.missing
              ? "Provisional P&L · " + w.missing + " incomplete fees"
              : "Net P&L after fees"}{" "}
            · {w.n} closed trades
          </p>
          <small>
            {w.prior
              ? (w.missing || w.prior.missing
                  ? "Provisional change "
                  : "Change ") +
                m(w.net - w.prior.net, true) +
                " vs previous calendar week"
              : "No closes in the previous calendar week"}
          </small>
        </div>
      </section>
      <div className="weekmetrics">
        {[
          ["Win rate", percent(w.rate)],
          ["Gross P&L", m(w.gross, true)],
          ["Recorded fees", m(w.fees)],
          ["Average result", m(w.avg, true)],
          ["Max drawdown", m(w.dd)],
        ].map(([k, v]) => (
          <div className="panel" key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="duo">
        <section className="panel head stack">
          <h2>Daily P&L</h2>
          <small>Select a day to inspect its trades.</small>
          <div className="weekbars">
            {dayNames.map((label, i) => {
              const d = shiftDay(w.start, i),
                v = w.days[d];
              return (
                <button
                  key={d}
                  disabled={v == null}
                  className={d === day ? "selected" : ""}
                  onClick={() => pick(d === day ? "" : d)}
                  title={v == null ? "No trades" : m(v, true)}
                  aria-label={
                    label + (v == null ? " no closes" : " " + m(v, true))
                  }
                >
                  <span>
                    <i
                      style={{
                        height:
                          Math.max(2, (Math.abs(v || 0) * 47) / max) + "%",
                        bottom: v < 0 ? "auto" : "50%",
                        top: v < 0 ? "50%" : "auto",
                        background:
                          v == null
                            ? "transparent"
                            : v === 0
                              ? "var(--sub)"
                              : v < 0
                                ? "var(--red)"
                                : "var(--green)",
                      }}
                    />
                  </span>
                  {label}
                </button>
              );
            })}
          </div>
          <small>
            {w.win} wins · {w.loss} losses · {w.flat} flat
          </small>
        </section>
        <section className="panel head stack">
          <h2>Setups by frequency</h2>
          {w.setups.map((x) => (
            <div key={x.label} className="row wrap apart">
              <span>
                {x.label} · {x.n}
              </span>
              <b className={tone(x.net)}>{m(x.net, true)}</b>
            </div>
          ))}
          <small>
            Up to five setups · {w.noStop} closes without a stop · {w.flags}{" "}
            flagged FOMO or revenge
          </small>
          <p className="pledge">{question}</p>
          <button
            className="askweek"
            onClick={() =>
              ask("Review my closed trades for " + interval(w) + ".", null, w)
            }
          >
            <Sparkles />
            Review this week with AI
          </button>
        </section>
      </div>
      <section className="panel head stack">
        <div className="row wrap apart">
          <h2>
            {day ? dateText(day, true) : "Closed trades"} · {trades.length}
          </h2>
          {day && <button onClick={() => pick("")}>Show full week</button>}
        </div>
        <div className="coachproof">
          {trades.map((t) => (
            <button key={t.id} onClick={() => open(t)}>
              <span>
                {t.closed.replace("T", " ")} · {t.symbol} · {t.side}
              </span>
              <b className={tone(pnl(t))}>{m(pnl(t), true)}</b>
            </button>
          ))}
        </div>
      </section>
      <small>
        Monday to Sunday in {book.zone}, by closing date. Only closed trades are included. Weeks without closes are skipped.
        Corrections refresh reports. Notebook snapshots stay unchanged.
      </small>
    </article>
  );
}
