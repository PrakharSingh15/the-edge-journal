import { useState, useEffect, useRef } from "react";
import {
  LockKeyhole,
  RotateCcw,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Check,
} from "lucide-react";
import { prepareCard, paintBadge, cardText } from "./medal.mjs";
import { titles, habits } from "./awards.mjs";
import "./awards.css";

function Badge({ type }) {
  const ref = useRef();
  useEffect(() => paintBadge(ref.current, type), [type]);
  return <canvas ref={ref} width={480} height={480} aria-hidden="true" />;
}

function Card({ award, m, book }) {
  const el = useRef(),
    draw = useRef();
  const [show, setShow] = useState(false),
    [replay, setReplay] = useState(0),
    [ready, setReady] = useState(false);
  const amount = show && m(award.amount);
  useEffect(() => {
    let stop = false,
      frame;
    setReady(false);
    prepareCard(award, amount, book.kind).then((paint) => {
      if (stop) return;
      draw.current = paint;
      setReady(true);
      const start = performance.now();
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      function loop() {
        const t =
          reduced || (!replay && el.current.dataset.drawn)
            ? 3
            : (performance.now() - start) / 1000;
        paint(el.current, t);
        if (t < 2.4) frame = requestAnimationFrame(loop);
        else el.current.dataset.drawn = "1";
      }
      loop();
    });
    return () => {
      stop = true;
      cancelAnimationFrame(frame);
    };
  }, [award, amount, book.kind, replay]);
  function download() {
    const temp = document.createElement("canvas");
    temp.width = 1080;
    temp.height = 1350;
    draw.current(temp);
    const link = document.createElement("a");
    link.download =
      "Edge-" + award.type + "-" + award.date.slice(0, 10) + ".png";
    link.href = temp.toDataURL("image/png");
    link.click();
  }
  return (
    <div className="cardview">
      <canvas
        ref={el}
        role="img"
        aria-label={titles[award.type] + ". " + cardText(award, amount)}
        width="1080"
        height="1350"
      />
      {award.amount != null && (
        <label>
          <input
            type="checkbox"
            checked={show}
            onChange={(e) => {
              setReady(false);
              el.current.dataset.drawn = "1";
              setShow(e.target.checked);
              setReplay(0);
            }}
          />
          Show {award.type === "best" ? "net profit" : "target amount"} on card
        </label>
      )}
      <div className="row">
        <button
          disabled={!ready}
          onClick={() => {
            setReplay((v) => v + 1);
          }}
        >
          <RotateCcw />
          Replay
        </button>
        <button disabled={!ready} className="primary" onClick={download}>
          <Download />
          Save PNG
        </button>
      </div>
      <small>Only you choose where to share this card.</small>
    </div>
  );
}

export function Celebration({ selection, ledger, close, Modal, book, m }) {
  const [i, set] = useState(0);
  const items = selection
    .map(({ id, type }) =>
      ledger.awards.find((a) => a.id === id && a.type === type),
    )
    .filter(Boolean);
  const award = items[i];
  if (!award) return null;
  return (
    <Modal
      close={close}
      title={selection.fresh ? "Achievement unlocked" : "Achievement card"}
    >
      {items.length > 1 && (
        <div className="row apart awardpager">
          <button
            aria-label="Previous card"
            onClick={() => set((i + items.length - 1) % items.length)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {titles[award.type]} · {i + 1} of {items.length}
          </span>
          <button
            aria-label="Next card"
            onClick={() => set((i + 1) % items.length)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <Card key={award.id} {...{ book, m, award }} />
    </Modal>
  );
}

const when = (date) =>
  new Date(date.slice(0, 10) + "T12:00Z").toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
export function Collection({
  db,
  book,
  ledger,
  month,
  m,
  act,
  alertUser,
  view,
  go,
  auto,
  setAuto,
  settings,
  journalDay,
}) {
  const { awards, pending, current, provisional, reached, runs } = ledger;
  const target = db.monthlyGoals[month];
  const [edit, setEdit] = useState(!target),
    [busy, setBusy] = useState(false),
    [limit, more] = useState(10);
  const label = new Date(month + "-01T12:00Z").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  async function submit(e) {
    e.preventDefault();
    const amount = Number(new FormData(e.currentTarget).get("amount"));
    setBusy(true);
    try {
      await act("monthly-goal", { amount, month });
      setEdit(!amount);
    } catch (e) {
      alertUser(e);
    } finally {
      setBusy(false);
    }
  }
  const earned = new Map();
  for (const item of awards)
    if (!earned.has(item.type)) earned.set(item.type, item);
  const [filter, filterBy] = useState("All");
  const total = Object.keys(titles).length;
  const day = Number(journalDay.slice(8, 10));
  function details(type) {
    const latest = earned.get(type);
    const h = habits[type];
    if (latest)
      return {
        rate: 1,
        label: "Unlocked",
        detail:
          type === "best" ? "Record " + m(latest.amount) : when(latest.date),
      };
    if (h) {
      const n = runs[type],
        left = h.goal - n;
      const unit = left === 1 ? h.unit : h.unit === "day" ? "days" : "entries";
      const tip = {
        plan: !ledger.hasPlaybook ? "Add rules to a playbook" : null,
        review: ledger.reviewDue ? "Add a note to today’s trade" : null,
        budget:
          book.riskBudget > 0
            ? "Limit " + m(book.riskBudget)
            : "Set risk per trade",
        pace:
          book.maxTrades > 0
            ? ledger.entriesToday > book.maxTrades
              ? "Over today’s cap"
              : ledger.entriesToday
                ? "Today counts at day end"
                : "Daily cap " + book.maxTrades
            : "Set entries per day",
      }[type];
      return {
        rate: n / h.goal,
        label: n + " / " + h.goal,
        detail: left + " " + unit + " left",
        tip,
      };
    }
    if (type === "best")
      return {
        rate: 0,
        label: "0 / 1",
        detail: "1 winning trade left",
        tip: pending ? "Confirm missing fees" : null,
      };
    if (reached || (type === "fast" && day > 7))
      return { rate: 0, label: "Window closed", detail: "Resets next month" };
    if (!target)
      return { rate: 0, label: "No target", detail: "Set one below" };
    return {
      rate: Math.max(0, Math.min(1, current / target)),
      label:
        Math.min(100, Math.max(0, Math.floor((current / target) * 100))) + "%",
      detail: provisional
        ? "Confirm fees"
        : m(Math.max(0, target - current)) + " left",
      tip:
        type === "goal" && day <= 7
          ? "Opens on day 8"
          : type === "fast"
            ? "Through day 7"
            : null,
    };
  }
  const cards = [
    ...Object.entries(habits).map(([type, h]) => [type, h.description]),
    [
      "best",
      "Close a trade with positive net profit. Each new high earns another card.",
    ],
    [
      "fast",
      "Reach your monthly net profit target in the first 7 calendar days.",
    ],
    ["goal", "First reach your monthly target on day 8 or later."],
  ];
  const visible = cards.filter(
    ([type]) => filter === "All" || earned.has(type) === (filter === "Earned"),
  );
  return (
    <div className="stack collection">
      <div className="awardtools">
        <div className="awardtotal">
          <strong>
            {earned.size} of {total} unlocked
          </strong>
          <div aria-hidden="true">
            {cards.map(([type]) => (
              <i key={type} className={earned.has(type) ? "filled" : ""} />
            ))}
          </div>
        </div>
        <div
          className="awardfilters"
          role="group"
          aria-label="Show achievements"
        >
          {["All", "Locked", "Earned"].map((x) => (
            <button
              key={x}
              aria-pressed={filter === x}
              onClick={() => filterBy(x)}
            >
              {x}
            </button>
          ))}
        </div>
        <div className="awardlinks">
          <button onClick={() => go(5)}>
            Playbooks <ArrowUpRight />
          </button>
          <button onClick={settings}>
            Risk limits <ArrowUpRight />
          </button>
          <button
            onClick={() =>
              document
                .getElementById("monthly-target")
                .scrollIntoView({ block: "center" })
            }
          >
            Monthly target
          </button>
        </div>
      </div>
      {!visible.length && (
        <div className="panel head">
          {filter === "Earned"
            ? "No medals earned yet. Choose All to see your progress."
            : "You’ve unlocked all eight medals."}
        </div>
      )}
      <div className="shelf">
        {visible.map(([type, description]) => {
          const latest = earned.get(type);
          const { rate, label, detail, tip } = details(type);
          return (
            <button
              key={type}
              className={
                "medalpanel " + (type === "review" ? "review-medal" : type)
              }
              disabled={!latest}
              aria-label={(latest ? "View " : "Locked · ") + titles[type]}
              aria-describedby={"criteria-" + type + " progress-" + type}
              onClick={latest ? () => view([latest]) : undefined}
            >
              <div className="medalart">
                {latest ? (
                  <>
                    <Badge type={type} />
                    <span>
                      <Check /> Earned
                    </span>
                  </>
                ) : (
                  <div className="medallock" aria-hidden="true">
                    <svg className="medalring" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="46"
                        pathLength="100"
                        strokeDasharray={rate * 100 + " 100"}
                      />
                    </svg>
                    <LockKeyhole />
                    <b>Locked</b>
                  </div>
                )}
              </div>
              <div className="medalmeta">
                <strong>
                  {titles[type]} {latest && <ArrowUpRight />}
                </strong>
                <p id={"criteria-" + type}>{description}</p>
                <div className="medalstatus" id={"progress-" + type}>
                  {tip && <div className="medaltip">{tip}</div>}
                  <div className="medalnumbers">
                    <b>{label}</b>
                    <span>{detail}</span>
                  </div>
                  <div className="medaltrack" aria-hidden="true">
                    <i style={{ width: 100 * rate + "%" }} />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      <small className="awardnote">
        Days off never break a streak. The journal checks past entries against
        your current playbook rules and risk limits. Changing either can update
        progress and earned medals.
      </small>
      <section id="monthly-target" className="panel head stack goalform">
        <div className="row apart wrap">
          <div>
            <h2>{label} target</h2>
            <small>
              {book.name} · {book.zone}
            </small>
          </div>
          {target && !db.plan.readonly && (
            <button onClick={() => setEdit(!edit)}>
              {edit ? "Cancel" : "Edit target"}
            </button>
          )}
        </div>
        {edit && !db.plan.readonly ? (
          <form onSubmit={submit}>
            <label>
              Monthly net profit ({book.currency})
              <input
                type="number"
                min="0"
                max="1000000000000"
                name="amount"
                step="0.01"
                defaultValue={target}
                required
                placeholder="Enter amount"
              />
            </label>
            <button disabled={busy} className="primary">
              Save target
            </button>
          </form>
        ) : target ? (
          <div className="monthbar">
            <strong>
              {m(current)} / {m(target)}{" "}
              {provisional ? "· Provisional" : reached ? "· Achieved" : ""}
            </strong>
            <progress
              aria-label="Monthly progress"
              max={target}
              value={Math.max(0, current)}
            />
          </div>
        ) : null}
        <small>
          Based on closed trades after fees. Each month starts without a target.
          Editing this target recalculates this month’s card. Enter zero to
          remove it.
        </small>
        {pending && (
          <p className="callout">
            Unconfirmed fees can delay profit awards.{" "}
            <button className="plain link" onClick={() => go(1)}>
              Review trade log
            </button>
          </p>
        )}
      </section>
      <section className="panel head stack">
        <div className="row apart wrap">
          <h2>Your collection · {awards.length}</h2>
          <label className="showwins">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Celebrate new awards on this device
          </label>
        </div>
        {!awards.length && (
          <p>Earn a medal to unlock its animation and downloadable card.</p>
        )}
        {awards.slice(0, limit).map((x) => (
          <button key={x.id} className="earned" onClick={() => view([x])}>
            <Badge type={x.type} />
            <span>
              <strong>{titles[x.type]}</strong>
              <small>
                {when(x.date)}
                {x.amount != null ? " · " + m(x.amount) : ""}
              </small>
            </span>
            <ArrowUpRight />
          </button>
        ))}
        {limit < awards.length && (
          <button onClick={() => more(limit + 10)}>Show more</button>
        )}
        <small>
          Cards follow your saved history. Editing or removing a trade can
          change the collection. A milestone records the first crossing, even if
          profit later falls.
        </small>
      </section>
    </div>
  );
}
