import {Macro,TradeContext} from "./macro.jsx";
import {Globe2} from "lucide-react";
import { AccountRows, Avatar, DeleteJournal, ProfilePhoto } from "./accounts.jsx";
import { Arrival, useArrival } from "./arrival.jsx";
import { exitStats, fingerprint, wallClock } from "./model.mjs";
import { feeMissing, dailyEntries } from "./review.mjs";
import { Review, ReviewBanner, Plan, Reconcile } from "./review.jsx";
import { ListChecks, CreditCard } from "lucide-react";
import {
  useState as use,
  useEffect,
  useRef,
  useLayoutEffect,
  Fragment,
} from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  BookOpen,
  ChartNoAxesCombined,
  CalendarDays,
  Sparkles,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Search,
  Upload,
  Download,
  Pencil,
  Trash2,
  Send,
  Database,
  Wallet,
  LockKeyhole,
  Activity,
  Info,
  CircleHelp,
  Bitcoin,
  TrendingUp,
  FileText,
  MoveRight,
  Filter,
  Menu,
  CircleDollarSign,
  Layers,
  MoreHorizontal,
  ChevronsUpDown,
  ListFilter,
  Globe,
  BrainCircuit,
} from "lucide-react";
import Papa from "papaparse";
import { matchFills } from "./executions.mjs";
import {
  normalize,
  day,
  local,
  markets,
  emotions,
  sessions,
  currencies,
  fields,
  stats,
  groups,
  pnl,
  rr,
  within,
  split,
  pad,
} from "./model.mjs";

import {
  Sun,
  Moon,
  LogOut,
  Settings,
  Users,
  UserRound,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  PanelLeft,
  NotebookPen,
  FlaskConical,
  Target,
  Pause,
  SkipForward,
  Clipboard,
  Copy,
  ImagePlus,
  Clock3,
  LineChart,
  BookMarked,
  Share2,
  RefreshCw,
  SlidersHorizontal,
  ChevronUp,
  PlusCircle,
  ArrowLeft,
  CheckCircle2,
  Archive,
  Lock,
  Trash,
  CalendarRange,
  Calculator,
  ArrowUpDown,
} from "lucide-react";
import { risk, round } from "./model.mjs";
import "./style.css";
import "./edge.css";
import { Brief, CoachProfile, Weekly } from "./coach.jsx";
import { focusReport, goals, weekStart } from "./insights.mjs";
import "./coach.css";
import { Trophy } from "lucide-react";
import { achievements, unlocked } from "./awards.mjs";
import { Celebration, Collection } from "./awards.jsx";
import { useMemo } from "react";
const ranges = [
  "This week",
  "7 days",
  "30 days",
  "90 days",
  "This month",
  "This year",
  "All time",
];
const num = (x, d = 2) =>
  x == null
    ? "—"
    : Number(x).toLocaleString("en-US", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
const price = (x) =>
  x == null
    ? "—"
    : x.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 8,
      });
const pct = (x) => (x == null ? "—" : num(x, 1) + "%");
const date = (s, year = false) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
  });
const tone = (x) => (x > 0 ? "pos" : x < 0 ? "neg" : "");
const sign = (x) => (x < 0 ? "−" : x > 0 ? "+" : "");
const money = (cur, x, plus = false, d = 2) =>
  x == null
    ? "—"
    : (plus ? sign(x) : x < 0 ? "−" : "") +
      {
        USD: "$",
        INR: "₹",
        EUR: "€",
        GBP: "£",
        JPY: "¥",
        CAD: "C$",
        AUD: "A$",
        USDT: "₮",
      }[cur] +
      num(Math.abs(x), d);
const cx = (...a) => a.filter(Boolean).join(" ");
const sorted = (a) =>
  [...a].sort((a, b) =>
    (b.closed || b.opened).localeCompare(a.closed || a.opened),
  );
async function api(path, data) {
  const r = await fetch("/api/" + path, {
    headers: { "X-Edge": "journal", "Content-Type": "application/json" },
    method: data ? "POST" : "GET",
    body: data ? JSON.stringify(data) : undefined,
  });
  const out = await r.json();
  if (
    r.status === 401 &&
    !["profile", "recovery", "delete-user", "login", "register"].includes(path)
  )
    window.dispatchEvent(new Event("expired"));
  if (!r.ok) throw Error(out.error || "Unable to connect");
  return out;
}
function Pick({
  value,
  items,
  onChange,
  icon: Icon,
  className = "",
  text,
  label,
}) {
  return (
    <label className={"pick " + className}>
      {Icon && <Icon size={16} />}
      <span>{text || value}</span>
      <ChevronDown size={15} />
      <select
        aria-label={label || text || value}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function Modal({ title, close, children, wide, protect = false }) {
  const ref = useRef(),
    dirty = useRef(false);
  const dismiss = () => {
    if (
      !protect ||
      !dirty.current ||
      confirm("Discard the changes to this trade?")
    )
      close();
  };
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      onChangeCapture={() => {
        dirty.current = true;
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
    >
      <div>
        <div className="row apart modalhead">
          <h2>{title}</h2>
          <button aria-label="Close" className="plain icon" onClick={dismiss}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Mini({ series, color, bar }) {
  const values = series.slice(-26),
    low = Math.min(...values),
    diff = Math.max(...values) - low || 1;
  if (values.length < 2) return null;
  const pts = values.map((y, i) => [
    2 + (93 * i) / (values.length - 1),
    33 - (29 * (y - low)) / diff,
  ]);
  return (
    <svg className="mini" viewBox="0 0 98 40" role="presentation">
      <defs>
        <linearGradient id={color} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {bar ? (
        values
          .slice(-14)
          .map((p, i) => (
            <rect
              key={i}
              x={i * 7}
              y={
                35 -
                (Math.abs(p) / (Math.max(...values.map(Math.abs)) || 1)) * 32
              }
              width="4.7"
              rx="2"
              height={
                (Math.abs(p) / (Math.max(...values.map(Math.abs)) || 1)) * 32 +
                2
              }
              fill={color}
              opacity={p > 0 ? 1 : 0.38}
            />
          ))
      ) : (
        <>
          <path
            fill={"url(#" + color + ")"}
            d={"M" + pts.join(" L") + " L95 40 H2Z"}
          />
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={pts.join(" ")}
          />
        </>
      )}
    </svg>
  );
}
function KPIs({ s, m }) {
  return (
    <section className="kpis">
      {[
        [
          "Net P&L",
          s.n ? m(s.net, true) : "—",
          <Mini color="#ac2050" series={s.curve.map((x) => x.value)} />,
          s.n + " closed trade" + (s.n === 1 ? "" : "s"),
          "Total realized profit or loss after fees",
        ],
        [
          "Win rate",
          pct(s.rate),
          <svg className="ring" viewBox="0 0 74 48">
            <path d="M6 39a31 31 0 0 1 62 0" stroke="#e6eaf1" />
            <path
              d="M6 39a31 31 0 0 1 62 0"
              stroke="#18b38a"
              pathLength="100"
              strokeDasharray={(s.rate || 0) + " 100"}
            />
          </svg>,
          <>
            <b className="pos">{s.win}W</b> · <b className="neg">{s.loss}L</b>
            {s.flat ? " · " + s.flat + " flat" : ""}
          </>,
          "Wins divided by all closed trades, including flat trades",
        ],
        [
          "Profit factor",
          num(s.pf),
          <Mini color="#ca8465" bar series={s.curve.map((x) => x.p)} />,
          "Gross profit / loss",
          "Sum of gains divided by absolute sum of losses, after fees",
        ],
        [
          "Expectancy",
          m(s.avg, true),
          <Mini color="#14b499" series={s.curve.map((x) => x.avg)} />,
          "Per closed trade",
          "Net P&L divided by all closed trades",
        ],
      ].map(([label, v, graphic, note, tip], i) => (
        <div className="panel kpi" key={label}>
          <div className="metric">
            {label}{" "}
            <span title={tip} aria-label={tip} tabIndex={0}>
              <Info size={13} />
            </span>
          </div>
          <strong
            className={cx(
              i === 0 && tone(s.net),
              String(v).length > 10 && "smallvalue",
            )}
          >
            {v}
          </strong>
          <small>{note}</small>
          {!!s.n && graphic}
        </div>
      ))}
    </section>
  );
}
function Chart({ s, m, go }) {
  const [mode, setMode] = use("Cumulative"),
    [hover, setHover] = use(null);
  const bar = mode === "Daily";
  const daily = groups(s.trades, (t) => t.closed.slice(0, 10))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => ({ date: g.name + "T12:00", value: g.net }));
  const a = bar ? daily : [{ value: 0, date: s.trades[0]?.closed }, ...s.curve];
  const v = a.map((x) => x.value),
    hi = Math.max(0, ...v),
    lo = Math.min(0, ...v);
  const rough = (hi - lo || 4) / 4,
    step = 10 ** Math.floor(Math.log10(rough));
  const unit =
    [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].find((x) => x * step >= rough) *
    step;
  const top = Math.ceil(hi / unit) * unit || (!lo ? unit * 4 : 0),
    base = Math.floor(lo / unit) * unit;
  const ticks = Array.from(
    { length: Math.round((top - base) / unit) + 1 },
    (_, i) => top - i * unit,
  );
  const X = (i) =>
      bar ? ((i + 0.5) * 100) / a.length : (i * 100) / (a.length - 1 || 1),
    Y = (y) => (100 * (top - y)) / (top - base);
  const pts = a.map(({ value }, i) => [X(i) * 8, Y(value) * 2]);
  const last = a.length - 1,
    idx = hover == null || hover > last ? last : hover;
  return (
    <div className="panel chart">
      <div className="row apart">
        <h2>Performance</h2>
        <div className="seg">
          {["Cumulative", "Daily"].map((x) => (
            <button
              className={x === mode ? "sel" : ""}
              key={x}
              onClick={() => {
                setMode(x);
                setHover(null);
              }}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      {!s.n ? (
        <div className="empty">
          <TrendingUp />
          <h3>Start your performance history</h3>
          <p>Closed trades appear here after fees.</p>
          <button onClick={go}>Log a trade</button>
        </div>
      ) : (
        <div className="plot">
          {ticks.map((y, i) => (
            <div className="gridline" key={i} style={{ top: Y(y) + "%" }}>
              <span>
                {m(Math.abs(y) < 1e-8 ? 0 : y, false, unit % 1 ? 2 : 0)}
              </span>
            </div>
          ))}
          <svg
            className="curve"
            viewBox="0 0 800 200"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="fill" x2="0" y2="1">
                <stop stopColor="#a51b44" stopOpacity=".26" />
                <stop offset="1" stopColor="#b91c4a" stopOpacity=".035" />
              </linearGradient>
            </defs>
            {bar ? (
              pts.map(([x, y], i) => (
                <rect
                  key={i}
                  fill={
                    v[i] > 0 ? "var(--green)" : v[i] < 0 ? "var(--red)" : "var(--sub)"
                  }
                  aria-label={date(a[i].date, true) + " · " + m(v[i], true)}
                  x={x - Math.min(18, 280 / a.length)}
                  width={Math.min(36, 560 / a.length)}
                  y={v[i] === 0 ? y - 1 : v[i] > 0 ? Math.min(y, Y(0) * 2 - 2) : Y(0) * 2}
                  height={Math.max(2, Math.abs(y - Y(0) * 2))}
                  rx="2"
                />
              ))
            ) : (
              <>
                <path d={"M" + pts.join(" L") + "V200H0Z"} fill="url(#fill)" />
                <polyline
                  points={pts.join(" ")}
                  fill="none"
                  stroke="#a81947"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
          </svg>
          {[
            ...new Set(
              Array.from({ length: 6 }, (_, i) => Math.round((i * last) / 5)),
            ),
          ].map((i) => (
            <span className="xlabel" key={i} style={{ left: X(i) + "%" }}>
              {!bar && i === 0 ? "Start" : date(a[i].date)}
            </span>
          ))}
          {!bar && (
            <i
              className="point"
              style={{ top: Y(v[idx]) + "%", left: X(idx) + "%" }}
            />
          )}
          {hover !== null && (
            <>
              <div className="cross" style={{ left: X(idx) + "%" }} />
              <div
                className="tooltip"
                style={{
                  left: "clamp(50px," + X(idx) + "%,100% - 52px)",
                  top: Y(v[idx]) + "%",
                }}
              >
                {date(a[idx].date)}
                <br />
                <b>{m(v[idx], true)}</b>
              </div>
            </>
          )}
          <div
            className="touch"
            onPointerMove={(e) => {
              let b = e.currentTarget.getBoundingClientRect();
              setHover(
                Math.max(
                  0,
                  Math.min(
                    last,
                    Math.round(
                      ((e.clientX - b.left) / b.width) *
                        (bar ? a.length : last) -
                        (bar ? 0.5 : 0),
                    ),
                  ),
                ),
              );
            }}
            onPointerLeave={() => setHover(null)}
          />
        </div>
      )}
    </div>
  );
}
function Waves() {
  return (
    <svg
      aria-hidden="true"
      className="waves"
      viewBox="0 0 420 180"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="strand">
          <stop stopColor="#7c60ff" />
          <stop offset=".44" stopColor="#dabaff" />
          <stop offset=".7" stopColor="#a8c9ff" />
          <stop offset="1" stopColor="#a15df7" />
        </linearGradient>
      </defs>
      {Array.from({ length: 66 }, (_, i) => {
        const u = i / 65;
        return (
          <path
            key={i}
            d={`M-20 ${62 + u * 29} C90 ${145 - 115 * u} 140 ${-20 + 180 * u} 238 ${68 + 40 * u} S355 ${202 - 230 * u} 458 ${36 + 82 * u}`}
            fill="none"
            stroke="url(#strand)"
            strokeWidth=".87"
            opacity={0.68 - u * 0.18}
          />
        );
      })}
    </svg>
  );
}
const dimensions = {
  weekday: "Entry weekday",
  month: "Closing month",
  hour: "Entry hour",
  duration: "Holding time",
  size: "Position size",
  entry: "Entry price",
  grade: "Grade",
  category: "Tag category",
  mistake: "Mistake",
  scenario: "Scenario",
  tags: "Tags",
  timeframe: "Timeframe",
  expiry: "Option expiry",
  option: "Option type",
  risk: "Risk per trade",
  r: "Realized R",
  result: "Wins vs losses",
  auto: "Automatic tags",
  strategy: "Strategy",
  symbol: "Symbol",
  side: "Direction",
  session: "Session",
  emotion: "Emotion",
  market: "Market",
  fomo: "FOMO",
  revenge: "Revenge",
};
function insight(s, m) {
  const b = split(s.trades);
  const g = groups(s.trades, "strategy").find(
    (g) => g.name !== "Unspecified" && g.n >= 3,
  );
  const items = [];
  if (g)
    items.push([
      g.name + " setups " + (g.net > 0 ? "stand out" : "in review"),
      g.n +
        " trades returned " +
        m(g.net, true) +
        (g.trades.some(feeMissing)
          ? " with incomplete fees, with a "
          : " after fees, with a ") +
        pct(g.rate) +
        " win rate. Compare the entries behind these results.",
      "Review my " + g.name + " setups.",
    ]);
  if (b)
    items.push([
      dimensions[b.key] + " pattern",
      ({ true: "Flagged", false: "Unflagged" }[b.name] || b.name) +
        " (" +
        b.n +
        ") averaged " +
        m(b.avg, true) +
        " compared with " +
        m(b.other, true) +
        " across " +
        b.otherN +
        " other labeled trades.",
      "Explain the " + b.key + " pattern.",
    ]);
  if (s.n)
    items.push([
      "Review your outcomes",
      s.win +
        (s.win === 1 ? " win, " : " wins, ") +
        s.loss +
        (s.loss === 1 ? " loss and " : " losses and ") +
        s.flat +
        (s.flat === 1 ? " flat trade." : " flat trades.") +
        " Your average result was " +
        m(s.avg, true) +
        " per trade.",
      "Review my outcomes.",
    ]);
  else
    items.push([
      "Your first review",
      "Close a trade to see its result here. As your journal grows, compare setups, sessions and emotions.",
      "",
    ]);
  return items;
}
function Spotlight({ s, m, ask }) {
  const [slide, set] = use(0),
    items = insight(s, m),
    i = slide % items.length;
  const [title, body, question] = items[i];
  return (
    <aside className="spot">
      <Waves />
      <div className="row apart">
        <h2>
          <Sparkles size={19} /> AI Coach
        </h2>
        {items.length > 1 && (
          <div className="row dots">
            {items.map((x, j) => (
              <button
                aria-label={"Insight " + (j + 1)}
                key={j}
                className={i === j ? "active" : ""}
                onClick={() => set(j)}
              />
            ))}
          </div>
        )}
      </div>
      <div className="discover">
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
      <button onClick={() => ask(question)}>
        {s.n ? "Explore with coach" : "Open coach"} <ArrowUpRight size={17} />
      </button>
    </aside>
  );
}
const colors = [
  "#5960ce",
  "#eb922e",
  "#292c35",
  "#db4359",
  "#6678e2",
  "#148aba",
  "#df8526",
  "#2972e3",
];
function SymbolIcon({ symbol }) {
  let i = [
    "NVDA",
    "BTC/USD",
    "AAPL",
    "TSLA",
    "ETH/USD",
    "MSFT",
    "AMZN",
    "META",
  ].indexOf(symbol);
  return (
    <span
      aria-hidden="true"
      className="ticker"
      style={{
        background: i === 0 ? "#77af18" : colors[i] || "#7261df",
        borderRadius: i === 1 ? "50%" : 10,
      }}
    >
      {i === 1 ? (
        <Bitcoin size={21} />
      ) : i === 4 ? (
        "♦"
      ) : i === 7 ? (
        "∞"
      ) : (
        symbol.slice(0, 1)
      )}
    </span>
  );
}
function Table({ rows, m, open, full = false }) {
  if (!rows.length)
    return (
      <div className="empty">
        <BookOpen />
        <h3>No trades to display</h3>
        <p>Log a trade or adjust the selected filters.</p>
      </div>
    );
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "Symbol",
              "Direction",
              "Strategy",
              "Entry",
              "Exit",
              "Net P&L",
              "Date",
              "",
            ].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} onClick={() => open(t)}>
              <td>
                <button className="plain symbol">
                  <SymbolIcon symbol={t.symbol} />
                  {t.symbol}
                </button>
              </td>
              <td>
                <span
                  className={"badge " + (t.side === "Long" ? "long" : "short")}
                >
                  {t.side === "Long" ? <ArrowUpRight /> : <ArrowDownRight />}
                  {t.side}
                </span>
              </td>
              <td>{t.strategy || "—"}</td>
              <td>{price(t.entry)}</td>
              <td>{price(t.exit)}</td>
              <td className={tone(pnl(t))}>
                <b>{t.closed ? m(pnl(t), true) : "Open"}</b>
              </td>
              <td>{date(t.closed || t.opened, full)}</td>
              <td>
                <ChevronRight size={16} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Form({ trade, cur, save, close, docs, book }) {
  const [t, set] = use(
    trade
      ? { ...trade, feestatus: feeMissing(trade) ? "unknown" : "known" }
      : {
          currency: cur,
          market: "",
          side: "Long",
          opened: wallClock(book.zone),
          closed: wallClock(book.zone),
          fees: "",
        },
  );
  const [done, finish] = use(!trade || !!trade.closed);
  const [error, err] = use(""),
    [busy, wait] = use(false);
  const update = (k, v) =>
    set((old) => ({
      ...old,
      [k]: v,
      ...(k === "fees"
        ? { feestatus: v === "" ? "unknown" : "known" }
        : k === "strategy"
          ? { checks: "[]", checked: "" }
          : {}),
    }));
  const txt = (k, label, options, required = false) => (
    <label>
      {label}
      {options ? (
        <select
          value={t[k] || ""}
          onChange={(e) => update(k, e.target.value)}
          required={required}
        >
          {!required && <option value="">Select…</option>}
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <input
          required={required}
          type={["opened", "closed"].includes(k) ? "datetime-local" : "text"}
          value={t[k] ?? ""}
          maxLength={k === "symbol" ? 24 : 80}
          onChange={(e) => update(k, e.target.value)}
        />
      )}
    </label>
  );
  const number = (k, label, req = false) => (
    <label>
      {label}
      <input
        type="number"
        min="0"
        step="any"
        required={req}
        value={t[k] ?? ""}
        onChange={(e) => update(k, e.target.value)}
      />
    </label>
  );
  const data = { ...t, ...(!done ? { exit: null, closed: "" } : {}) };
  let result = null;
  try {
    result = pnl(normalize(data, book.zone));
  } catch {}
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        err("");
        try {
          const item = normalize(data, book.zone);
          wait(true);
          await save({ rows: [{ ...item, image: t.image, id: t.id }] });
        } catch (e) {
          err(e.message);
          wait(false);
        }
      }}
    >
      <div className="seg status">
        {["Closed", "Open"].map((x, i) => (
          <button
            key={x}
            type="button"
            onClick={() => {
              finish(!i);
              if (!i && !t.closed) update("closed", wallClock(book.zone));
            }}
            className={done === !i ? "sel" : ""}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="formgrid">
        {txt("symbol", "Symbol", null, true)}
        {txt("side", "Direction", ["Long", "Short"], true)}
        {txt("market", "Market", markets)}
        <label>
          Journal currency
          <input value={cur} disabled />
        </label>
        {txt("opened", "Opened", null, true)}
        {done && txt("closed", "Closed", null, true)}
        {number("entry", "Entry price", true)}
        {done && number("exit", "Exit price", true)}
        {number("size", "Quantity (units)", true)}
        {number("fees", "Total fees")}
        {number("stop", "Initial stop")}
        {number("target", "Target")}
        <label>
          Strategy
          <input
            list="strategies"
            value={t.strategy || ""}
            maxLength={80}
            onChange={(e) => update("strategy", e.target.value)}
          />
          <datalist id="strategies">
            {docs
              .filter((x) => x.kind === "strategy")
              .map((x) => (
                <option key={x.id} value={x.title} />
              ))}
          </datalist>
        </label>
        {txt("emotion", "Emotion at entry", emotions)}
      </div>
      {feeMissing(t) && (
        <label className="row">
          <input
            type="checkbox"
            checked={false}
            onChange={() =>
              set({ ...t, fees: t.fees || 0, feestatus: "known" })
            }
          />
          Confirm fees as {t.fees || 0} {cur}
        </label>
      )}
      <p className="hint">
        Times use {book.zone}. Use underlying units and prices in the selected
        currency. For contracts, include the multiplier in quantity.
      </p>
      {t.market === "Options" && (
        <div className="formgrid">
          <label>
            Expiration
            <input
              type="date"
              value={t.expiry || ""}
              onChange={(e) => update("expiry", e.target.value)}
            />
          </label>
          {txt("option", "Option type", ["Call", "Put"])}
          {number("strike", "Strike")}
        </div>
      )}
      {docs
        .filter(
          (x) => x.kind === "strategy" && x.title === t.strategy && x.rules,
        )
        .map((x) => (
          <fieldset key={x.id}>
            <legend>Strategy checklist</legend>
            {x.rules
              .split("\n")
              .filter(Boolean)
              .map((rule, i) => (
                <label className="row" key={i}>
                  {rule}
                  <select
                    value={
                      JSON.parse(t.checks || "[]").find(
                        (x) => x[0] === rule.trim(),
                      )?.[1] || ""
                    }
                    onChange={(e) => {
                      const a = JSON.parse(t.checks || "[]").filter(
                        (x) => x[0] !== rule.trim(),
                      );
                      if (e.target.value) a.push([rule.trim(), e.target.value]);
                      set({
                        ...t,
                        checks: JSON.stringify(a),
                        checked: x.rules
                          .split("\n")
                          .filter(Boolean)
                          .flatMap((r, j) =>
                            a.some(
                              ([key, v]) => key === r.trim() && v === "yes",
                            )
                              ? [j]
                              : [],
                          )
                          .join(","),
                      });
                    }}
                  >
                    <option value="">Unknown</option>
                    <option value="yes">Followed</option>
                    <option value="no">Missed</option>
                  </select>
                </label>
              ))}
          </fieldset>
        ))}
      <details>
        <summary>Risk, execution & psychology</summary>
        {txt("entryid", "Shared entry ID (split exits only)")}
        <div className="formgrid">
          {txt("session", "Session", sessions)}
          {txt("timeframe", "Timeframe")}
          {number("discipline", "Discipline (0–10)")}
          {txt("tags", "Tags")}
          {txt("category", "Tag category")}
          {txt("mistake", "Mistake")}
          {txt("scenario", "Scenario")}
          {txt("grade", "Execution grade", ["A", "B", "C", "D", "F"])}
          {number("high", "High during trade")}
          {number("low", "Low during trade")}
          {["fomo", "revenge"].map((k) => (
            <label className="row" key={k}>
              <input
                type="checkbox"
                checked={!!t[k]}
                onChange={(e) => update(k, e.target.checked)}
              />
              {k === "fomo" ? "FOMO" : "Revenge trade"}
            </label>
          ))}
        </div>
        <label>
          Entry thesis
          <textarea
            value={t.thesis || ""}
            onChange={(e) => update("thesis", e.target.value)}
            maxLength={4000}
          />
        </label>
      </details>
      <label>
        Notes
        <textarea
          placeholder="What did you learn?"
          value={t.notes || ""}
          onChange={(e) => update("notes", e.target.value)}
          maxLength={4000}
        />
      </label>
      <Picture image={t.image} set={(v) => update("image", v)} />
      {book.riskBudget > 0 && t.stop && t.size && risk(t) > book.riskBudget && (
        <p role="alert">Planned risk exceeds your per-trade limit.</p>
      )}
      <footer>
        {error && <p role="alert">{error}</p>}
        <div className="row apart">
          <div>
            {feeMissing(t) ? "Provisional P&L" : "Net P&L"}{" "}
            <b className={tone(result)}>{money(t.currency, result, true)}</b>
          </div>
          <button className="primary" disabled={busy}>
            {trade ? "Save changes" : "Save trade"}
          </button>
        </div>
      </footer>
    </form>
  );
}
function download(rows, name) {
  const csv = Papa.unparse(
    {
      fields,
      data: rows.map((t) =>
        fields.map((k) =>
          k === "feestatus" && feeMissing(t) ? "unknown" : (t[k] ?? ""),
        ),
      ),
    },
    { escapeFormulae: true },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function Importer({ save, cur, book, all }) {
  const [filename, nameFile] = use(""),
    [total, changeTotal] = use("");
  const [source, setSource] = use("Trade CSV");
  const [rows, set] = use([]),
    [error, err] = use(""),
    [busy, wait] = use(false);
  const [included, show] = use([]);
  const generation = useRef(0);
  async function preview(items, request) {
    if (items.length > 20000) throw Error("Choose up to 20,000 trades.");
    const seen = new Set(all.map(fingerprint)),
      keys = new Set(all.map((t) => t.sourceKey).filter(Boolean));
    const fresh = [],
      encoder = new TextEncoder();
    for (let i = 0; i < items.length; i += 200) {
      if (request !== generation.current) return;
      const group = items.slice(i, i + 200);
      const matched = keys.size
        ? await Promise.all(
            group.map(async (t) => {
              const bytes = await crypto.subtle.digest(
                "SHA-256",
                encoder.encode(fingerprint(t)),
              );
              return keys.has(
                Array.from(new Uint8Array(bytes), (x) =>
                  x.toString(16).padStart(2, "0"),
                ).join(""),
              );
            }),
          )
        : [];
      group.forEach((x, j) => {
        const k = fingerprint(x);
        if (!matched[j] && !seen.has(k)) fresh.push(x);
        seen.add(k);
      });
    }
    if (request === generation.current) {
      show(fresh);
      set(items);
    }
  }
  const mismatch =
    total !== "" &&
    Math.abs(included.reduce((a, t) => a + (pnl(t) || 0), 0) - Number(total)) >=
      0.005;
  async function pick(e) {
    const request = ++generation.current;
    set([]);
    err("");
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      nameFile(f.name);
      changeTotal("");
      if (f.size > 5000000) throw Error("Please use a file under 5 MB.");
      const p = Papa.parse(await f.text(), {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (k) => k.trim().toLowerCase(),
      });
      if (p.errors.length) throw Error(p.errors[0].message);
      if (source === "Fill CSV") {
        await preview(matchFills(p.data, cur, book.zone), request);
        return;
      }
      const alias = {
        ticker: "symbol",
        direction: "side",
        quantity: "size",
        qty: "size",
        entry_price: "entry",
        exit_price: "exit",
        opened_at: "opened",
        closed_at: "closed",
        position_size: "size",
        stop_loss: "stop",
        take_profit: "target",
        emotion_before: "emotion",
        commission: "fees",
        "entry price": "entry",
        "exit price": "exit",
        "entry time": "opened",
        "exit time": "closed",
      };
      const names = p.meta.fields.map((k) =>
        Object.hasOwn(alias, k) ? alias[k] : k,
      );
      if (new Set(names).size !== names.length)
        throw Error("Remove duplicate columns.");
      const extra = names.filter((k) => !fields.includes(k));
      if (extra.length)
        throw Error(
          "Unrecognized columns: " + extra.join(", ") + ". Use the template.",
        );
      const items = p.data.map((t, i) => {
        try {
          const row = Object.fromEntries(
            p.meta.fields.map((k, j) => [names[j], t[k]]),
          );
          if (row.currency && row.currency.toUpperCase() !== cur)
            throw Error("Currency does not match this journal.");
          return normalize({ ...row, currency: cur }, book.zone);
        } catch (e) {
          throw Error("Row " + (i + 2) + " · " + e.message);
        }
      });
      if (!items.length) throw Error("No trades found");
      await preview(items, request);
    } catch (e) {
      if (request === generation.current) err(e.message);
    }
  }
  return (
    <div className="stack">
      <div className="seg status">
        {["Trade CSV", "Fill CSV", "Kite"].map((k) => (
          <button
            key={k}
            className={source === k ? "sel" : ""}
            onClick={() => {
              generation.current++;
              changeTotal("");
              setSource(k);
              set([]);
              err("");
            }}
          >
            {k}
          </button>
        ))}
      </div>
      {source === "Trade CSV" ? (
        <>
          <p>
            Import one trade per row into this journal. Use the template columns
            and {book.zone || "local"} times in YYYY-MM-DD HH:mm format. Leave
            both exit and closed blank for open trades.
          </p>
          <button onClick={() => download([], "edge-template")}>
            <Download /> Download template
          </button>
          <input type="file" accept=".csv,text/csv" onChange={pick} />
          <p className="hint">
            Required columns are symbol, side (Long or Short), opened, entry and
            size in units. Missing currency defaults to {cur}. Exact duplicate
            rows are skipped. Use an optional unique entryid to group split
            exits. Missing fees make results provisional.
          </p>
        </>
      ) : (
        <>
          <p>
            Import complete round trips in {cur}. Buys and sells are matched
            first-in, first-out by symbol, exchange and product. Include every
            fill from a flat starting position. Unmatched files are rejected.
          </p>
          {source === "Fill CSV" ? (
            <>
              <input type="file" accept=".csv,text/csv" onChange={pick} />
              <small>
                Columns: symbol, side (buy/sell), quantity, price, timestamp,
                fees. Use YYYY-MM-DD HH:mm:ss. Fee totals are allocated by
                quantity. Missing fees make results provisional.
              </small>
            </>
          ) : cur !== "INR" ? (
            <p className="callout">
              Switch to an INR journal to preview Kite trades.
            </p>
          ) : (
            <Action
              label="Fetch today's fills"
              submit={async (d) => {
                set([]);
                const request = ++generation.current;
                changeTotal("");
                const result = await api("kite-preview", {
                  ...d,
                  book: book.id,
                });
                await preview(
                  matchFills(result.fills, cur, book.zone),
                  request,
                );
              }}
            >
              <small>
                This requests today’s fills from Kite Connect once. Your key and
                token go to the journal server and Kite for this request only.
                Fees are excluded. Review the result before import.
              </small>
              <Field
                name="apiKey"
                label="Kite API key"
                type="password"
                required
                autoComplete="off"
              />
              <Field
                name="access"
                label="Current access token"
                type="password"
                required
                autoComplete="off"
              />
            </Action>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {!!rows.length && (
        <>
          <h3>
            {included.length
              ? included.length + " ready to import"
              : "Already imported"}
          </h3>
          <Reconcile
            {...{ rows, included, cur, mismatch, total, changeTotal }}
            filename={source === "Kite" ? "Kite" : filename}
          />
          <p>
            {included
              .slice(0, 5)
              .map((t) => t.symbol)
              .join(" · ")}
            {included.length > 5 ? " …" : ""}
          </p>
          <button
            className="primary"
            disabled={busy || mismatch || !included.length}
            onClick={async () => {
              wait(true);
              try {
                await save(
                  {
                    rows,
                    importing: true,
                    source: source === "Kite" ? "Kite" : filename,
                    statement: total,
                  },
                  rows[0].currency,
                );
              } catch (e) {
                err(e.message);
                wait(false);
              }
            }}
          >
            Import trades
          </button>
        </>
      )}
    </div>
  );
}
function Excursion({ t, m }) {
  const x = exitStats(t);
  if (!x) return null;
  return (
    <div className="stack">
      <h3>Exit review</h3>
      <small>
        Recorded extremes. Excursions use gross results. Best net includes fees.
      </small>
      <div className="facts">
        {[
          ["Favorable", m(x.mfe)],
          ["Adverse", m(x.mae)],
          ["Best net", m(x.best)],
          [
            "Gross capture",
            x.capture == null ? "—" : x.capture.toFixed(1) + "%",
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            {v}
          </div>
        ))}
      </div>
    </div>
  );
}
function Detail({ t, m, closeTrade, edit, ask, remove, share }) {
  const [sure, confirm] = use(false),
    [error, err] = use("");
  return (
    <div className="stack">
      <div className="row apart">
        <span className="row">
          <SymbolIcon symbol={t.symbol} />
          {t.side} · {t.closed ? "Closed" : "Open"}
        </span>
        <h2 className={tone(pnl(t))}>{m(pnl(t), true)}</h2>
      </div>
      {t.macro && <TradeContext data={t.macro}/>}
      <div className="facts">
        {Object.entries({
          Entry: price(t.entry),
          Exit: price(t.exit),
          Quantity: price(t.size),
          Fees: m(t.fees) + (feeMissing(t) ? " · Provisional" : ""),
          Opened: t.opened.replace("T", " "),
          Closed: t.closed.replace("T", " "),
          "Initial stop": price(t.stop),
          Target: price(t.target),
          "Net R": rr(t) != null ? num(rr(t)) + "R" : "—",
          Strategy: t.strategy,
          Market: t.market,
          Timeframe: t.timeframe,
          Session: t.session,
          Emotion: t.emotion,
          Discipline: t.discipline != null ? t.discipline + "/10" : "",
          Flags: [t.fomo && "FOMO", t.revenge && "Revenge"]
            .filter(Boolean)
            .join(", "),
          Tags: t.tags,
          Category: t.category,
          Mistake: t.mistake,
          Scenario: t.scenario,
          Grade: t.grade,
          Expiry: t.expiry,
          Option: t.option,
          Strike: t.strike,
          "Rules checked": t.checked ? t.checked.split(",").length : null,
        }).map(
          ([k, v]) =>
            v && (
              <div key={k}>
                <small>{k}</small>
                {v}
              </div>
            ),
        )}
      </div>
      {t.thesis && <p className="wrap">Thesis · {t.thesis}</p>}
      {t.notes && <p className="wrap">{t.notes}</p>}
      {t.image && (
        <img className="attachment" alt="Trade screenshot" src={t.image} />
      )}
      <Excursion t={t} m={m} />
      <p className="callout">{reviewTrade(t, m)}</p>
      <div className="row wrap">
        <button onClick={share}>
          <Share2 />
          Share summary
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="row wrap">
        {
          <>
            {!t.closed && (
              <button className="primary" onClick={closeTrade}>
                Close trade
              </button>
            )}
            <button onClick={edit}>
              <Pencil />
              Edit
            </button>
            <button
              className="danger"
              onClick={async () => {
                if (!sure) return confirm(true);
                try {
                  await remove();
                } catch (e) {
                  err(e.message);
                }
              }}
            >
              <Trash2 />
              {sure ? "Confirm delete" : "Delete"}
            </button>
          </>
        }
        {t.closed && (
          <button
            className="primary push"
            onClick={() =>
              ask(
                "Debrief this " +
                  t.symbol +
                  " trade against my other closed trades.",
                t,
              )
            }
          >
            <Sparkles /> AI debrief
          </button>
        )}
      </div>
    </div>
  );
}
function Calendar({ rows, m, open, book }) {
  const thisMonth = () =>
    new Date(wallClock(book.zone).slice(0, 7) + "-01T12:00");
  const [month, change] = use(thisMonth),
    [focus, select] = use("");
  const key = day(month).slice(0, 7),
    s = stats(rows.filter((t) => t.closed.startsWith(key)));
  const days = groups(s.trades, (t) => t.closed.slice(0, 10)),
    g = days.find((x) => x.name === focus);
  const count = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  function move(d) {
    change(new Date(month.getFullYear(), month.getMonth() + d, 1));
    select("");
  }
  return (
    <>
      <div className="panel cal">
        <div className="row apart">
          <h2>
            {month.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <div className="row">
            <button
              className="icon"
              aria-label="Previous month"
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </button>
            <button
              onClick={() => {
                move(0);
                change(thisMonth());
              }}
            >
              Today
            </button>
            <button
              className="icon"
              aria-label="Next month"
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="month">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {Array.from({ length: count }, (_, i) => {
            const k = key + "-" + pad(i + 1),
              d = days.find((x) => x.name === k);
            return (
              <button
                key={k}
                style={{ gridColumn: !i ? month.getDay() + 1 : undefined }}
                className={cx(
                  d && (d.net > 0 ? "long" : d.net < 0 ? "short" : ""),
                  k === focus && "selected",
                )}
                disabled={!d}
                onClick={() => select(k === focus ? "" : k)}
              >
                {i + 1}
                {d && (
                  <>
                    <b>{m(d.net, true, 2)}</b>
                    <small>
                      {d.n} trade{d.n !== 1 ? "s" : ""}
                    </small>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="panel head">
        <h2>Monthly report</h2>
        <div className="facts monthly">
          {Object.entries({
            "Net P&L": m(s.net, true),
            "Closed trades": s.n,
            Opened: rows.filter((t) => t.opened.startsWith(key)).length,
            "Active days": days.length,
            "Win rate": pct(s.rate),
            "Best day": days[0]
              ? date(days[0].name + "T12:00") + " · " + m(days[0].net)
              : "—",
            "Lowest day": days.length
              ? date(days.at(-1).name + "T12:00") + " · " + m(days.at(-1).net)
              : "—",
            "Top strategy":
              groups(s.trades, "strategy").find((x) => x.name !== "Unspecified")
                ?.name || "—",
          }).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              {v}
            </div>
          ))}
        </div>
      </div>
      {g && (
        <div className="panel">
          <h2 className="head">{date(focus + "T12:00", true)}</h2>
          <Table rows={sorted(g.trades)} m={m} open={open} />
        </div>
      )}
    </>
  );
}
function evidence(s, m, question, focal) {
  const summary = (x) =>
    x.n
      ? x.n +
        (x.n === 1 ? " trade" : " trades") +
        " (" +
        x.win +
        "W, " +
        x.loss +
        "L, " +
        x.flat +
        " flat), win rate " +
        pct(x.rate) +
        ", net " +
        m(x.net, true) +
        ", per trade " +
        m(x.avg, true)
      : "No closed trades";
  const lines = [
    "All closed trades · " +
      summary(s) +
      ", max drawdown " +
      m(s.dd) +
      ", profit factor " +
      num(s.pf) +
      ", average win " +
      m(s.avgW) +
      ", average loss " +
      m(s.avgL),
  ];
  const q = question.toLowerCase();
  if (focal) {
    lines.push(
      "Selected trade · " +
        [
          focal.symbol,
          focal.side,
          focal.closed,
          focal.strategy,
          focal.emotion,
          focal.fomo ? "FOMO" : "",
          focal.revenge ? "Revenge" : "",
          "entry " + price(focal.entry),
          "exit " + price(focal.exit),
          "size " + focal.size,
          "fees " + m(focal.fees),
          "net " + m(pnl(focal), true),
          "R " + num(rr(focal)),
        ]
          .filter(Boolean)
          .join(", "),
    );
    const rest = s.trades.filter((t) => t.id !== focal.id);
    const others = stats(rest);
    const difference = others.n
      ? Number((pnl(focal) - others.avg).toFixed(2))
      : 0;
    lines.push(
      "Other trades · " +
        summary(others) +
        (others.n
          ? difference === 0
            ? ". This result matched their average."
            : ". This result was " +
              m(Math.abs(difference)) +
              (difference > 0 ? " above" : " below") +
              " their average."
          : " for comparison."),
    );
    for (const k of ["strategy", "symbol", "side", "emotion"])
      if (focal[k])
        lines.push(
          "Other " +
            focal[k] +
            " · " +
            summary(stats(rest.filter((t) => t[k] === focal[k]))),
        );
  } else {
    const b = split(s.trades);
    if (b)
      lines.push(
        "Largest historical split · " +
          b.key +
          " " +
          b.name +
          " averaged " +
          m(b.avg, true) +
          " (" +
          b.n +
          ") vs " +
          m(b.other, true) +
          " (" +
          b.otherN +
          " others with labels). Exploratory only.",
      );
    const targeted = [];
    const requested = q.match(/(?:last|recent) (\d+) trades?/);
    if (requested && Number(requested[1]) > 0) {
      const recent = stats(s.trades.slice(-Number(requested[1])));
      return [
        "Most recent closes in this window · " + summary(recent),
        "Most recent " +
          Math.min(recent.n, 6) +
          " · " +
          recent.trades
            .slice(-6)
            .map((t) => t.closed + " " + t.symbol + " " + m(pnl(t), true))
            .join(", "),
      ];
    }
    if (/\b(fees?|commissions?|charges?)\b/.test(q)) {
      const fees = round(s.trades.reduce((v, t) => v + t.fees, 0)),
        missing = s.trades.filter(feeMissing).length;
      return [
        "Recorded fees · " +
          m(fees) +
          " across " +
          s.n +
          " closed trades. " +
          (missing
            ? missing + " with incomplete fees. Results are provisional."
            : "All fees recorded."),
        "Before and after fees · " +
          m(s.net + fees, true) +
          " gross, " +
          m(s.net, true) +
          " after recorded fees.",
        "Average fee · " + m(fees / s.n) + " recorded per closed trade.",
      ];
    }
    const labels = {
      mistake: /mistake|error|slip/,
      strategy: /setup|strateg/,
      side: /direction|long|short/,
      symbol: /ticker|symbol|instrument/,
      emotion: /emotion|feeling|psycholog/,
      session: /session/,
      market: /market/,
      revenge: /revenge/,
      fomo: /fomo/,
    };
    for (const k of Object.keys(labels)) {
      const g = groups(s.trades, (t) => String(t[k] ?? "")).filter(
        (x) => x.name !== "Unspecified",
      );
      if (!g.length) {
        if (labels[k].test(q))
          targeted.push(
            dimensions[k] + " · No labels recorded for this window.",
          );
        continue;
      }
      const match = (x) =>
        x.name.length > 0 &&
        !["true", "false"].includes(x.name) &&
        (" " + q.replace(/[?!,.]/g, " ") + " ").includes(
          " " + x.name.toLowerCase() + " ",
        );
      const named = g.filter(match);
      if (named.length || labels[k].test(q)) {
        const chosen = named.length
          ? named
          : g.length > 6
            ? [...g.slice(0, 3), ...g.slice(-3)]
            : g;
        for (const x of chosen.slice(0, 6)) {
          targeted.push(
            dimensions[k] +
              " " +
              x.name +
              " · " +
              summary(x) +
              ", average win " +
              m(x.avgW) +
              ", average loss " +
              m(x.avgL) +
              ", profit factor " +
              num(x.pf),
          );
        }
        if (named.length === 1) {
          const peers = stats(
            s.trades.filter(
              (t) =>
                t[k] !== "" && t[k] != null && String(t[k]) !== named[0].name,
            ),
          );
          if (peers.n)
            targeted.push(
              "Other " +
                dimensions[k].toLowerCase() +
                " groups · " +
                summary(peers) +
                ". The selected group averaged " +
                m(named[0].avg - peers.avg, true) +
                " per trade relative to these peers.",
            );
        }
        if (g.length > 6 && !named.length)
          targeted.push(
            "Showing 3 highest and 3 lowest groups by net result out of " +
              g.length +
              ".",
          );
      } else {
        lines.push(
          dimensions[k] +
            " (showing " +
            Math.min(3, g.length) +
            " of " +
            g.length +
            ") · " +
            g
              .slice(0, 3)
              .map((x) => x.name + " = " + summary(x))
              .join(" / "),
        );
      }
    }
    if (targeted.length) return targeted;
    lines.push(
      "Most recent closes · " +
        s.trades
          .slice(-4)
          .map((t) => t.closed + " " + t.symbol + " " + m(pnl(t), true))
          .join(", "),
    );
  }
  return lines;
}
function Coach({
  s,
  m,
  ready,
  seed,
  range,
  book,
  go,
  act,
  alertUser,
  db,
  open,
  settings,
}) {
  const [q, set] = use(""),
    [history, update] = use([]),
    [busy, wait] = use(false);
  const init = useRef(false),
    ref = useRef();
  const focal = seed?.t;
  async function send(value, personal = false) {
    if (!value.trim() || busy || (!s.n && !personal)) return;
    const g = focusReport(book, db.trades, db.coaching);
    const facts = personal
      ? [
          goals[g.focus][0] +
            " · " +
            g.recent.met +
            " of " +
            g.recent.n +
            " scored " +
            g.noun +
            " met your goal. " +
            g.recent.unknown +
            " unscored. Target " +
            g.target +
            "%.",
          "Check-in · " + g.message,
          ...(g.pattern ? ["Pattern · " + g.pattern.text] : []),
          "Earlier sample · " +
            (g.previous.n
              ? g.previous.met + " of " + g.previous.n + " met the goal."
              : "No earlier scored entries."),
          "Your commitment · " + (db.coaching.commitment || goals[g.focus][1]),
        ]
      : evidence(s, m, value, focal);
    const missing = s.trades.filter(feeMissing).length;
    if (missing)
      facts.push(
        "Provisional P&L · " +
          missing +
          " closed trades with incomplete fees in this view.",
      );
    const highlights =
      focal && !personal ? [facts[1], facts[2]] : facts.slice(0, 2);
    const item = { value, facts, highlights, personal };
    wait(true);
    set("");
    update((old) => [...old, item]);
    try {
      if (!ready)
        throw Error(
          "On-device language model unavailable. Review the calculated evidence below.",
        );
      const input =
        "Window: " +
        (personal ? "Whole journal, latest 20 goal observations" : range) +
        (s.trades.some(feeMissing)
          ? ". Provisional results with missing fees.\n"
          : ". Net results after fees.\n") +
        facts
          .map((fact, i) => "[" + i + "] " + fact.replace(/[\r\n]/g, " "))
          .join("\n")
          .slice(0, 3800) +
        "\nPrevious question: " +
        (history.at(-1)?.value || "none") +
        "\nCurrent question: " +
        value;
      const out = await api("coach", { input, book: book.id });
      const [row, ...rest] = out.reply.split("\n");
      const chosen = facts[Number(row)];
      if (
        chosen &&
        !highlights.includes(chosen) &&
        !chosen.includes("No closed trades")
      ) {
        item.highlights = [highlights[0], chosen, ...highlights.slice(1)].slice(
          0,
          3,
        );
      }
      const followUp = rest.join(" ").trim();
      if (
        !/^(What|How|Which|When|Did|Were|Was|Could|Why|Is|Do) [^.!?\d]{8,240}\?$/i.test(
          followUp,
        )
      ) {
        item.reply =
          "Which details in your entry notes could help explain the results above?";
      } else item.reply = followUp;
    } catch (e) {
      item.error = e.message;
    }
    update((old) => [...old.slice(0, -1), { ...item }]);
    wait(false);
  }
  useEffect(() => {
    if (!init.current && seed?.question) {
      init.current = true;
      send(seed.question);
    }
  }, []);
  useEffect(() => {
    if (history.length) ref.current?.scrollIntoView({ block: "nearest" });
  }, [history]);
  return (
    <>
      <CoachProfile
        {...{ db, book, act, alertUser, open }}
        go={settings}
        ask={() =>
          send(
            "Coach me on my " +
              goals[db.coaching.focus][0].toLowerCase() +
              " goal.",
            true,
          )
        }
      />
      <div className="coachlayout">
        <div className="panel talk">
          <div className="row apart">
            <h2>
              <Sparkles />{" "}
              {focal ? focal.symbol + " debrief" : "Journal review"}
            </h2>
            <small className="row">
              <LockKeyhole size={14} />
              {ready ? "On-device AI" : "Calculated review"}
            </small>
          </div>
          <div className="messages">
            {!history.length ? (
              <div className="welcome">
                <div className="orb">
                  <Sparkles />
                </div>
                <h2>
                  {!s.n
                    ? "No closed trades in this view"
                    : "What would you like to review?"}
                </h2>
                <p>
                  {s.n
                    ? "Ask about the " +
                      s.n +
                      " closed trades in " +
                      book.name +
                      ". I can compare setups, sessions and tagged emotions."
                    : "Close a trade or adjust the date range to start a review."}
                </p>
                {!!s.n &&
                  [
                    "Review my last 10 trades",
                    "How much did I pay in fees?",
                    "Compare my tagged mistakes",
                    "Which strategies performed best?",
                    "Compare long and short trades",
                    "How did my emotions relate to P&L?",
                  ].map((x) => (
                    <button key={x} onClick={() => send(x)}>
                      {x}
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
              </div>
            ) : (
              history.map(({ value, reply, error, facts, highlights }, i) => (
                <div className="bubble" key={i}>
                  <p>{value}</p>
                  <div>
                    <Sparkles size={18} />
                    <div>
                      <div className="highlights">
                        {highlights.map((line, j) => (
                          <p key={j}>
                            <b>{line.split(" · ")[0]}</b>{" "}
                            {line.split(" · ").slice(1).join(" · ")}
                          </p>
                        ))}
                      </div>
                      {reply || error || "Reviewing your trades…"}
                      <details open={!!error}>
                        <summary>Calculated evidence</summary>
                        {facts.map((x, j) => (
                          <p key={j}>{x}</p>
                        ))}
                      </details>
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={ref} />
          </div>
          <form
            className="chatbar"
            onSubmit={(e) => {
              e.preventDefault();
              send(q);
            }}
          >
            <input
              value={q}
              maxLength={400}
              disabled={!s.n || busy}
              onChange={(e) => set(e.target.value)}
              placeholder="Ask about your closed trades…"
            />
            <button
              aria-label="Send"
              className="primary icon"
              disabled={busy || !s.n || !q.trim()}
            >
              <Send />
            </button>
          </form>
          <small>
            AI can make mistakes. Check figures against the calculated evidence.
          </small>
        </div>
        <div className="panel head review">
          <h2>Review context</h2>
          <p>
            {book.name} · {range}
          </p>
          <div className="facts">
            {[
              ["Closed", s.n],
              ["Net P&L", m(s.net, true)],
              ["Win rate", pct(s.rate)],
              ["Expectancy", m(s.avg, true)],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                {v}
              </div>
            ))}
          </div>
          {!!s.n && (
            <>
              <h3>Pattern to review</h3>
              <p>
                {insight(s, m).find((x) => x[0].endsWith(" pattern"))?.[1] ||
                  insight(s, m)[0][1]}
              </p>
              <small>
                These comparisons describe past trades. Small groups can be
                misleading.
              </small>
            </>
          )}
          {s.n > 0 && (
            <button
              disabled={busy}
              onClick={() =>
                send("Review my outcomes and largest historical split.")
              }
            >
              <Sparkles />
              Review selected period
            </button>
          )}
          {history.length > 0 && !busy && (
            <button
              onClick={() => {
                const item = history.at(-1);
                act("doc", {
                  doc: {
                    kind: "note",
                    type:
                      range === "This month"
                        ? "Monthly review"
                        : range === "This week"
                          ? "Weekly review"
                          : "Daily review",
                    title: ("Coach · " + item.value).slice(0, 115),
                    text: [
                      item.personal ? "Journal goal" : range,
                      ...(s.trades.some(feeMissing)
                        ? ["Provisional results · Some fees are missing."]
                        : []),
                      ...item.highlights,
                      item.reply,
                    ]
                      .filter(Boolean)
                      .join("\n"),
                    date: wallClock(book.zone).slice(0, 10),
                  },
                }).catch(alertUser);
              }}
            >
              <NotebookPen />
              Save to notebook
            </button>
          )}
          <button onClick={go}>
            View journal <ArrowRight />
          </button>
          <small>
            {ready
              ? "Apple on-device model ready"
              : "Language model unavailable"}{" "}
            · Notes and thesis are excluded. Each new view starts a fresh
            review.
          </small>
        </div>
      </div>
    </>
  );
}
function Journal({ rows, m, open, importer, initialStatus }) {
  const [q, set] = use(""),
    [status, choose] = use(initialStatus || "All trades"),
    [side, dir] = use("Both sides"),
    [limit, more] = use(50);
  const filtered = rows.filter(
    (t) =>
      (side === "Both sides" || t.side === side) &&
      (status === "All trades" ||
        (status === "Missing fees"
          ? feeMissing(t)
          : status === "Missing stop"
            ? t.stop == null
            : (status === "Closed") === !!t.closed)) &&
      [t.symbol, t.market, t.strategy, t.tags, t.notes, t.emotion]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="panel">
      <div className="row wrap head">
        <div className="row search">
          <Search size={17} />
          <input
            aria-label="Search journal"
            placeholder="Search trades…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
        </div>
        <Pick
          label="Trade status"
          items={[
            "All trades",
            "Closed",
            "Open",
            "Missing fees",
            "Missing stop",
          ]}
          value={status}
          onChange={choose}
        />
        <Pick
          value={side}
          items={["Both sides", "Long", "Short"]}
          onChange={dir}
        />
        <button className="push" onClick={importer}>
          <Upload />
          Import CSV
        </button>
        <button
          disabled={!filtered.length}
          onClick={() => download(filtered, "edge-trades")}
        >
          <Download />
          Export
        </button>
      </div>
      <Table full rows={filtered.slice(0, limit)} m={m} open={open} />
      <div className="row apart head">
        <small>
          Showing {Math.min(limit, filtered.length)} of {filtered.length} trades
        </small>
        {filtered.length > limit && (
          <button onClick={() => more(limit + 50)}>Show more</button>
        )}
      </div>
    </div>
  );
}
const kinds = [
  "Personal",
  "Demo",
  "Prop firm",
  "Funded",
  "Paper",
  "Backtest",
  "Other",
];
const pages = [
  ["Dashboard", LayoutDashboard],
  ["Trade log", BookOpen],
  ["Calendar", CalendarDays],
  ["Reports", ChartNoAxesCombined],
  ["AI Coach", Sparkles],
  ["Playbooks", BookMarked],
  ["Notebook", NotebookPen],
  ["Achievements", Trophy],
  ["Risk & goals", Target],
  ["Spaces", Users],
  ["Settings", Settings],
  ["20-Trade Review", ListChecks],
  ["Plan & billing", CreditCard],
  ["Weekly reports", CalendarRange],
  ["Macro Dashboard", Globe2],
];
const Brand = () => (
  <div className="mark">
    <span className="bull">
      <img src="/TCC.png" alt="" />
    </span>
    <span>
      The Edge <em>Journal</em>
    </span>
  </div>
);
function Theme({ theme, toggle }) {
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      className="icon"
      aria-label={
        "Switch to " + (theme === "dark" ? "light" : "dark") + " theme"
      }
      title="Switch theme"
      onClick={toggle}
    >
      <Icon />
    </button>
  );
}
function Picture({ image, set }) {
  const [error, err] = use("");
  return (
    <div className="stack pic">
      {image ? (
        <>
          <img className="attachment" src={image} alt="Attached chart" />
          <button type="button" onClick={() => set("")}>
            Remove image
          </button>
        </>
      ) : (
        <label>
          Chart screenshot
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files[0];
              if (!f) return;
              if (
                f.size > 2000000 ||
                !["image/jpeg", "image/webp", "image/png"].includes(f.type)
              )
                return err("Choose a PNG, JPEG or WebP under 2 MB.");
              const r = new FileReader();
              r.onload = () => {
                err("");
                set(r.result);
              };
              r.readAsDataURL(f);
            }}
          />
        </label>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
function Field({
  label,
  name,
  value,
  type = "text",
  options,
  required = false,
  placeholder,
  autoComplete,
  minLength,
  maxLength = 100,
  onChange,
}) {
  const attrs = {
    "aria-label": label,
    name,
    required,
    defaultValue: value ?? "",
    onChange,
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...attrs}>
          {options.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      ) : type === "area" ? (
        <textarea {...attrs} maxLength={maxLength} placeholder={placeholder} />
      ) : (
        <input
          {...attrs}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          step={type === "number" ? "any" : undefined}
          min={type === "number" ? 0 : undefined}
        />
      )}
    </label>
  );
}
function Action({ children, submit, label, cls = "", extra }) {
  const [error, err] = use(""),
    [busy, wait] = use(false);
  return (
    <form
      className={"stack " + cls}
      onSubmit={async (e) => {
        e.preventDefault();
        err("");
        wait(true);
        try {
          await submit(Object.fromEntries(new FormData(e.currentTarget)));
        } catch (ex) {
          err(ex.message);
        } finally {
          wait(false);
        }
      }}
    >
      {children}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary">
        {busy ? "Please wait…" : label}
        <ArrowRight />
      </button>
      {extra}
    </form>
  );
}
function Auth({ theme, toggle, enter, beta }) {
  const [mode, change] = use("Sign in"),
    [visible, see] = use(false);
  const reg = mode === "Create account",
    recover = mode === "Recover access";
  return (
    <div className="auth">
      <section className="cover">
        <div className="covergrid" />
        <img src="/TCC.png" className="bigbull" alt="The Edge Journal bull" />
        <div className="covertext">
          <div className="kicker">
            <i /> Trading journal
          </div>
          <h1>
            Know your trades.
            <br />
            <em>Find your edge.</em>
          </h1>
          <p>
            Track your decisions, review every session and see which setups work
            for you.
          </p>
        </div>
        <svg
          className="tape"
          viewBox="0 0 700 300"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Array.from({ length: 56 }, (_, i) => {
            const y =
              246 -
              3.35 * i +
              21 * Math.sin(i * 0.46) +
              10 * Math.cos(i * 1.53) +
              28 * Math.cos(i * 0.15);
            const h = 8 + Math.abs(Math.sin(i * 35)) * 31;
            return (
              <g
                key={i}
                transform={"translate(" + i * 13 + " " + y + ")"}
                opacity={i % 3 === 1 ? 0.42 : 0.85}
              >
                <path d={"M0 -15V" + (h + 12)} stroke="currentColor" />
                <rect
                  x="-3.7"
                  width="7.4"
                  height={h}
                  rx="1"
                  fill="currentColor"
                />
              </g>
            );
          })}
        </svg>
      </section>
      <section className="authright">
        <div className="row apart">
          <Brand />
          <Theme {...{ theme, toggle }} />
        </div>
        <div className="access">
          <div className="seg status">
            {["Sign in", "Create account"].map((x) => (
              <button
                key={x}
                className={x === mode ? "sel" : ""}
                onClick={() => change(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <h1>
            {reg
              ? "Create your account"
              : recover
                ? "Recover access"
                : "Welcome back"}
          </h1>
          <p>
            {reg
              ? "Start with an empty journal. Add more accounts anytime."
              : recover
                ? "Use your saved recovery key to set a new password."
                : "Sign in to The Edge Journal."}
          </p>
          <Action
            key={mode}
            submit={(d) =>
              enter(reg ? "register" : recover ? "recover" : "login", {
                ...d,
                theme,
              })
            }
            label={
              reg ? "Create account" : recover ? "Reset password" : "Sign in"
            }
          >
            <Field
              name="username"
              label={reg ? "Username" : "Username or email"}
              required
              autoComplete="username"
              placeholder={
                reg ? "Choose a username" : "Enter your username or email"
              }
            />
            {reg && (
              <Field
                name="email"
                label="Email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            )}
            {reg && beta && (
              <Field
                name="invitation"
                label="Private beta invitation"
                type="password"
                autoComplete="off"
                required
              />
            )}
            {recover && <Field name="code" label="Recovery key" required />}
            <div className="password">
              <Field
                name="password"
                label={recover ? "New password" : "Password"}
                type={visible ? "text" : "password"}
                required
                minLength={12}
                maxLength={256}
                autoComplete={
                  reg || recover ? "new-password" : "current-password"
                }
                placeholder={
                  reg || recover
                    ? "At least 12 characters"
                    : "Enter your password"
                }
              />
              <button
                type="button"
                className="plain icon"
                aria-label="Show or hide password"
                onClick={() => see(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {reg && (
              <div className="formgrid">
                <Field name="kind" label="First account" options={kinds} />
                <Field name="currency" label="Currency" options={currencies} />
              </div>
            )}
            {!reg && !recover && (
              <button
                type="button"
                className="plain link push"
                onClick={() => change("Recover access")}
              >
                Forgot password?
              </button>
            )}
          </Action>
          {!reg && (
            <p className="switchauth">
              {recover ? "Remember your password?" : "New to The Edge Journal?"}{" "}
              <button
                className="plain link"
                onClick={() => change(recover ? "Sign in" : "Create account")}
              >
                {recover ? "Sign in" : "Create an account"}
              </button>
            </p>
          )}
        </div>
        <small className="row">
          <LockKeyhole size={14} />
          Your journal stays on this server.
        </small>
      </section>
    </div>
  );
}
function Secret({ secret, close }) {
  return (
    <Modal title={secret.title} close={close}>
      <div className="stack">
        <p>{secret.help} This value is shown once.</p>
        <code>{secret.value}</code>
        <CopyButton value={secret.value} />
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}
function CopyButton({ value }) {
  const [state, set] = use("Copy");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select the text to copy");
        }
      }}
    >
      <Copy />
      {state}
    </button>
  );
}
function BookForm({ book, act, settings }) {
  const [hide, show] = use(book?.hide || []);
  return (
    <Action
      label={settings ? "Save journal" : "Create journal"}
      submit={(d) => act(settings ? "book" : "create", { ...book, ...d, hide })}
    >
      <Field
        label="Journal name"
        name="name"
        maxLength={48}
        value={book?.name}
        required
        placeholder="e.g. Swing account"
      />
      <div className="formgrid">
        <Field
          label="Account type"
          name="kind"
          value={book?.kind}
          options={kinds}
        />
        {settings ? (
          <label>
            Currency
            <input disabled value={book.currency} />
          </label>
        ) : (
          <Field name="currency" label="Currency" options={currencies} />
        )}
      </div>
      <Field
        label="Journal time zone"
        name="zone"
        value={book?.zone || Intl.DateTimeFormat().resolvedOptions().timeZone}
        options={[
          ...new Set([
            book?.zone || Intl.DateTimeFormat().resolvedOptions().timeZone,
            "UTC",
            ...Intl.supportedValuesOf("timeZone"),
          ]),
        ]}
      />
      <small>
        Use exchange wall time. Changing this setting keeps existing trade times
        unchanged.
      </small>
      <Field
        label="Starting balance"
        name="balance"
        type="number"
        value={book?.balance}
      />
      <small>
        Each journal has one fixed currency. Demo and paper accounts also start
        empty.
      </small>
      {settings && (
        <>
          <div className="formgrid">
            {Object.entries({
              dailyLimit: "Daily loss limit",
              target: "Profit target",
              maxLoss: "Drawdown limit",
              threshold: "Break-even band (±)",
              maxTrades: "Entries per day",
              riskBudget: "Risk per trade",
            }).map(([k, v]) => (
              <Field key={k} name={k} label={v} value={book[k]} type="number" />
            ))}
          </div>
          <small>
            Zero disables the limit. The break-even band applies to custom
            outcome reports.
          </small>
          <fieldset>
            <legend>Dashboard widgets</legend>
            {["Metrics", "Performance", "Coach", "Activity", "Trades"].map(
              (w) => (
                <label key={w} className="row">
                  <input
                    type="checkbox"
                    checked={!hide.includes(w)}
                    onChange={(e) =>
                      show(
                        e.target.checked
                          ? hide.filter((x) => x !== w)
                          : [...hide, w],
                      )
                    }
                  />
                  {w}
                </label>
              ),
            )}
          </fieldset>
        </>
      )}
    </Action>
  );
}
function Preferences({
  initial,
  removeJournal,
  db,
  book,
  act,
  addBook,
  theme,
  toggle,
  alertUser,
}) {
  const { user } = db;
  const [tab, choose] = use(initial);
  return (
    <>
      <div className="tabs row wrap">
        {[
          "Profile",
          "Journal settings",
          "Import API",
          "Privacy & security",
        ].map((k) => (
          <button
            key={k}
            className={k === tab ? "selected" : ""}
            onClick={() => choose(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="duo">
        <section className="panel head stack">
          <h2>{tab}</h2>
          {tab === "Profile" && <ProfilePhoto user={user} act={act} />}
          {tab === "Profile" && (
            <Action label="Save profile" submit={(d) => act("profile", d)}>
              <Field
                label="Display name"
                name="display"
                value={user.display}
                maxLength={60}
                required
              />
              <Field
                label="Username"
                name="username"
                value={user.username}
                required
              />
              <Field
                label="Email"
                type="email"
                name="email"
                value={user.email}
                required
              />
              <Field
                name="newPassword"
                type="password"
                autoComplete="new-password"
                label="New password (optional)"
                minLength={12}
                placeholder="At least 12 characters"
              />
              <Field
                name="password"
                type="password"
                label="Current password"
                autoComplete="current-password"
                required
              />
            </Action>
          )}
          {tab === "Journal settings" && (
            <BookForm {...{ book, act }} settings />
          )}
          {tab === "Import API" && (
            <>
              <p>
                Use a write-only key to import completed or open trade rows from
                your own broker adapter. Keys only apply to {book.name}.
              </p>
              <code>POST {location.origin}/api/import</code>
              <p>
                Send JSON with a rows array using the CSV field names. Include
                the key as a Bearer token from your server. Exact duplicates are
                skipped.
              </p>
              <small>
                {book.connected ? "Key active" : "No import key issued"}
              </small>
              <button
                onClick={() => {
                  if (
                    !book.connected ||
                    confirm("Replace the existing import key?")
                  )
                    act("feed", { enabled: true }).catch(alertUser);
                }}
              >
                {book.connected ? "Rotate" : "Generate"} key
              </button>
              {!!book.connected && (
                <button
                  className="danger"
                  onClick={() =>
                    act("feed", { enabled: false }).catch(alertUser)
                  }
                >
                  Revoke key
                </button>
              )}
            </>
          )}
          {tab === "Privacy & security" && (
            <>
              <p>
                Export your current journal, including trades, screenshots and
                research. Keep this file private.
              </p>
              <button
                onClick={() =>
                  saveFile(
                    "journal.json",
                    JSON.stringify(
                      {
                        book,
                        trades: db.trades,
                        docs: db.docs,
                        rules: db.rules,
                        imports: db.imports,
                        coaching: db.coaching,
                        monthlyGoals: db.monthlyGoals,
                        weeks: db.weeks,
                      },
                      null,
                      2,
                    ),
                  )
                }
              >
                <Download />
                Export journal
              </button>
              <Action
                label="Replace recovery key"
                submit={(d) => act("recovery", d)}
              >
                <Field
                  name="password"
                  label="Current password"
                  type="password"
                  required
                />
              </Action>
              <details>
                <summary>Delete user account</summary>
                <div className="stack">
                  <Action
                    label="Delete user account"
                    submit={(d) => {
                      if (
                        confirm(
                          "Permanently delete your account, all journals and spaces you own?",
                        )
                      )
                        return act("delete-user", d);
                    }}
                  >
                    <Field
                      name="password"
                      label="Confirm account password"
                      type="password"
                      required
                    />
                  </Action>
                </div>
              </details>
            </>
          )}
        </section>
        <section className="panel head stack">
          <div className="row apart">
            <h2>Appearance</h2>
            <Theme {...{ theme, toggle }} />
          </div>
          <p>
            {theme === "light" ? "Light" : "Dark"} theme · Saved to your profile
          </p>
          <hr />
          <h2>Trading accounts</h2>
          <AccountRows books={db.books} active={book.id} remove={removeJournal}
            switchTo={(id) => { if (id !== book.id) act("switch", { book: id }).catch(alertUser); }} />
          <button onClick={addBook}>
            <Plus />
            New journal
          </button>
          <small>Switch accounts to manage each journal’s settings.</small>
        </section>
      </div>
    </>
  );
}
function saveFile(name, content) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function autoTags(t) {
  const mins = t.closed
    ? (new Date(t.closed + "Z") - new Date(t.opened + "Z")) / 60000
    : null;
  return [
    mins === null
      ? "Open"
      : mins < 15
        ? "Scalp"
        : t.opened.slice(0, 10) === t.closed.slice(0, 10)
          ? "Intraday"
          : "Overnight",
    t.stop == null
      ? "No stop"
      : rr(t) != null && rr(t) < -1
        ? "Beyond 1R"
        : "Stop logged",
    t.fomo ? "FOMO" : "",
    t.revenge ? "Revenge" : "",
  ].filter(Boolean);
}
function reviewTrade(t, m) {
  return (
    autoTags(t).join(" · ") +
    ". " +
    (t.closed
      ? rr(t) == null
        ? "Log an initial stop to measure net R."
        : "Net result " + num(rr(t)) + "R after " + m(t.fees) + " in fees."
      : "This open position is excluded from realized results.")
  );
}
function reportKey(t, k) {
  const time = new Date(t.opened + "Z"),
    mins = (new Date(t.closed + "Z") - time) / 60000;
  switch (k) {
    case "weekday":
      return time.toLocaleDateString("en-US", {
        weekday: "long",
        timeZone: "UTC",
      });
    case "month":
      return t.closed.slice(0, 7);
    case "hour":
      return t.opened.slice(11, 13) + ":00";
    case "duration":
      return mins < 5
        ? "< 5m"
        : mins < 30
          ? "5–29m"
          : mins < 60
            ? "30–59m"
            : mins < 1440
              ? "1–24h"
              : "1 day or longer";
    case "risk":
      return risk(t) == null
        ? "No stop"
        : risk(t) < 100
          ? "< 100"
          : risk(t) < 500
            ? "100–499"
            : "500+";
    case "r":
      return rr(t) == null
        ? "No R"
        : rr(t) < -1
          ? "< −1R"
          : rr(t) < 0
            ? "−1R to 0"
            : rr(t) < 1
              ? "0 to 1R"
              : rr(t) < 2
                ? "1 to 2R"
                : "2R or more";
    case "result":
      return pnl(t) > 0 ? "Win" : pnl(t) < 0 ? "Loss" : "Flat";
    case "auto":
      return autoTags(t).join(" · ");
    default:
      return typeof t[k] === "boolean"
        ? t[k]
          ? "Yes"
          : "No"
        : String(t[k] ?? "");
  }
}
function Reports({ s, m, open, book, docs, act, alertUser }) {
  const [keys, choose] = use(["strategy", "None"]),
    [selected, select] = use(""),
    [metric, setMetric] = use("Net P&L");
  const list = groups(s.trades, (t) =>
    keys
      .filter((x) => x !== "None")
      .map((k) =>
        k === "result" && Math.abs(pnl(t)) <= book.threshold
          ? "Break-even"
          : reportKey(t, k) || "Unspecified",
      )
      .join(" / "),
  );
  const metrics = {
    "Net P&L": (x) => x.net,
    Expectancy: (x) => x.avg,
    "Win rate": (x) => x.rate,
    "Profit factor": (x) => x.pf,
    "Max drawdown": (x) => x.dd,
    "Total fees": (x) => x.trades.reduce((a, t) => a + t.fees, 0),
    "Average R": (x) => {
      const r = x.trades.map(rr).filter((v) => v != null);
      return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
    },
  };
  const f = metrics[metric],
    ranked = [...list].sort(
      (a, b) => (f(b) ?? -Infinity) - (f(a) ?? -Infinity),
    ),
    detail = list.find((x) => x.name === selected);
  const format = (x) =>
    metric === "Win rate"
      ? pct(x)
      : ["Profit factor", "Average R"].includes(metric)
        ? num(x)
        : m(x);
  const title =
    keys
      .map((k) => dimensions[k])
      .filter(Boolean)
      .join(" × ") +
    " · " +
    metric;
  return (
    <>
      <KPIs {...{ s, m }} />
      <div className="panel head stack">
        <div className="row apart wrap">
          <h2>Custom report</h2>
          <button
            onClick={() =>
              act("doc", {
                doc: { kind: "report", title, keys, metric },
              }).catch(alertUser)
            }
          >
            <Plus />
            Save view
          </button>
        </div>
        <div className="row wrap">
          {keys.map((k, i) => (
            <Pick
              key={i}
              label={i ? "Then by" : "Group by"}
              items={[...(i ? ["None"] : []), ...Object.values(dimensions)]}
              value={dimensions[k] || "None"}
              text={
                (i ? "Then by · " : "Group by · ") + (dimensions[k] || "None")
              }
              onChange={(x) => {
                select("");
                choose(
                  keys.map((v, j) =>
                    j === i
                      ? Object.keys(dimensions).find(
                          (y) => dimensions[y] === x,
                        ) || "None"
                      : v,
                  ),
                );
              }}
            />
          ))}
          <Pick
            label="Sort by"
            items={Object.keys(metrics)}
            value={metric}
            onChange={setMetric}
          />
        </div>
        <small>
          Click a row to inspect its trades. The outcome group uses a ±
          {m(book.threshold)} break-even band. Win rates count every positive
          result.
        </small>
        <div className="row wrap">
          {docs
            .filter((x) => x.kind === "report")
            .map((x) => (
              <div key={x.id} className="row">
                <button
                  onClick={() => {
                    choose(x.keys);
                    setMetric(x.metric);
                    select("");
                  }}
                >
                  {x.title}
                </button>
                <Remove id={x.id} {...{ act, alertUser }} />
              </div>
            ))}
        </div>
      </div>
      <div className="panel">
        <h2 className="head">{title}</h2>
        {!list.length ? (
          <div className="empty">Close a trade to populate this view.</div>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Group",
                    metric,
                    "Trades",
                    "Wins / Losses",
                    "Net P&L",
                    "Win rate",
                    "Avg win",
                    "Avg loss",
                    "Drawdown",
                    "",
                  ].map((x, i) => (
                    <th key={i}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ranked.map((x) => (
                  <tr
                    key={x.name}
                    onClick={() => select(x.name === selected ? "" : x.name)}
                  >
                    <td>
                      <button className="plain">{x.name}</button>
                    </td>
                    <td>
                      <b>{format(f(x))}</b>
                    </td>
                    <td>{x.n}</td>
                    <td>
                      {x.win} / {x.loss}
                    </td>
                    <td className={tone(x.net)}>{m(x.net, true)}</td>
                    <td>{pct(x.rate)}</td>
                    <td>{m(x.avgW)}</td>
                    <td>{m(x.avgL)}</td>
                    <td>{m(x.dd)}</td>
                    <td>
                      <ChevronDown />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {detail && (
        <div className="panel">
          <h2 className="head">{detail.name}</h2>
          <Table rows={sorted(detail.trades)} {...{ m, open }} />
        </div>
      )}
      <div className="panel">
        <h2 className="head">Excursions & exit review</h2>
        <p className="head">
          Enter the high and low during each trade to see how much of the move you captured.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Symbol",
                  "Net P&L",
                  "MFE",
                  "MAE",
                  "Best possible net",
                  "Exit capture",
                  "",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.trades.map((t) => {
                const a = exitStats(t);
                return (
                  a && (
                    <tr key={t.id} onClick={() => open(t)}>
                      <td>{t.symbol}</td>
                      <td>{m(pnl(t))}</td>
                      <td>{m(a.mfe)}</td>
                      <td>{m(a.mae)}</td>
                      <td>{m(a.best)}</td>
                      <td>{pct(a.capture)}</td>
                      <td>
                        <ChevronRight />
                      </td>
                    </tr>
                  )
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
function Remove({ act, id, alertUser }) {
  return (
    <button
      aria-label="Delete entry"
      className="plain icon danger"
      onClick={() => {
        if (confirm("Delete this entry?"))
          act("doc", { remove: id }).catch(alertUser);
      }}
    >
      <Trash2 />
    </button>
  );
}
function Library({
  book,
  strategy,
  act,
  alertUser,
  docs,
  rows,
  m,
  share,
  ask,
}) {
  const [editor, set] = use(null),
    [q, search] = use(""),
    [filter, pick] = use("All");
  const templates = docs.filter((x) => x.kind === "template");
  const types = [
    "Daily review",
    "Weekly review",
    "Rule review",
    "Monthly review",
    "Game plan",
    "Missed day",
    "Lesson",
  ];
  const items = docs.filter(
    (x) =>
      (strategy
        ? x.kind === "strategy"
        : ["note", "template", "event"].includes(x.kind)) &&
      [x.title, x.text, x.date, x.rules, x.scenario]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (filter === "All" || x.type === filter || x.kind === filter),
  );
  const update = (k, v) => set({ ...editor, [k]: v });
  const start = (kind) =>
    set({
      kind,
      title: "",
      text: "",
      date: wallClock(book.zone).slice(0, 10),
      type: kind === "note" ? types[0] : "",
      rules: "",
      scenario: "",
    });
  return (
    <>
      <div className="panel head row wrap">
        <div className="row search">
          <Search />
          <input
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Search entries…"
          />
        </div>
        {!strategy && (
          <>
            <Pick
              value={filter}
              onChange={pick}
              items={["All", ...types, "template", "event"]}
            />
            <button onClick={() => start("template")}>New template</button>
            <button onClick={() => start("event")}>Add event</button>
          </>
        )}
        <button
          className="primary push"
          onClick={() => start(strategy ? "strategy" : "note")}
        >
          <Plus />
          {strategy ? "New playbook" : "New note"}
        </button>
      </div>
      {!items.length && (
        <div className="panel empty">
          {strategy ? <BookMarked /> : <NotebookPen />}
          <h3>
            {strategy
              ? "Define a repeatable setup"
              : "Keep your session notes here"}
          </h3>
          <p>
            {strategy
              ? "Write your rules, then use the playbook name as a trade’s strategy to track its performance."
              : "Save a game plan, review a trading day, or build a reusable template."}
          </p>
        </div>
      )}
      <div className="library">
        {items.map((x) => {
          const s = stats(
            rows.filter((t) =>
              strategy
                ? t.strategy.toLowerCase() === x.title.toLowerCase()
                : t.closed.slice(0, 10) === x.date,
            ),
          );
          return (
            <article key={x.id} className="panel head stack">
              <div className="row apart">
                <small>
                  {x.type || x.kind} · {x.date}
                </small>
                <div className="row">
                  <button
                    className="plain icon"
                    aria-label="Edit entry"
                    onClick={() => set(x)}
                  >
                    <Pencil />
                  </button>
                  <Remove {...{ act, id: x.id, alertUser }} />
                </div>
              </div>
              <h2>{x.title}</h2>
              {x.scenario && <b>{x.scenario}</b>}
              <p className="wrap">{x.text}</p>
              {x.rules && (
                <ul>
                  {x.rules
                    .split("\n")
                    .filter(Boolean)
                    .map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                </ul>
              )}
              {x.image && (
                <img
                  className="attachment"
                  alt="Note screenshot"
                  src={x.image}
                />
              )}
              {strategy && (
                <div className="facts">
                  <div>
                    <small>Closed</small>
                    {s.n}
                  </div>
                  <div>
                    <small>Net P&L</small>
                    {m(s.net, true)}
                  </div>
                  <div>
                    <small>Win rate</small>
                    {pct(s.rate)}
                  </div>
                  <div>
                    <small>Expectancy</small>
                    {m(s.avg, true)}
                  </div>
                </div>
              )}
              <div className="row wrap">
                {x.kind === "template" ? (
                  <button
                    onClick={() =>
                      set({
                        kind: "note",
                        date: wallClock(book.zone).slice(0, 10),
                        title: "",
                        text: x.text,
                        type: types[0],
                      })
                    }
                  >
                    Use template
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      share(
                        [x.title, x.scenario, x.text, x.rules]
                          .filter(Boolean)
                          .join("\n"),
                      )
                    }
                  >
                    <Share2 />
                    Share text
                  </button>
                )}
                {strategy && s.n > 0 && (
                  <button
                    onClick={() => ask("Review my " + x.title + " strategy.")}
                  >
                    <Sparkles />
                    Review
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {editor && (
        <Modal
          close={() => set(null)}
          title={
            (editor.id ? "Edit " : "New ") +
            (strategy ? "playbook" : editor.kind)
          }
        >
          <Action
            label="Save entry"
            submit={async () => {
              await act("doc", { doc: editor });
              set(null);
            }}
          >
            <label>
              Title
              <input
                required
                value={editor.title}
                maxLength={strategy ? 80 : 120}
                onChange={(e) => update("title", e.target.value)}
              />
            </label>
            {editor.kind === "note" && (
              <>
                <label>
                  Note type
                  <select
                    value={editor.type}
                    onChange={(e) => update("type", e.target.value)}
                  >
                    {types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                {templates.length > 0 && (
                  <label>
                    Load template
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const x = templates.find(
                          (v) => v.id === e.target.value,
                        );
                        if (x) update("text", x.text);
                      }}
                    >
                      <option value="">Choose a template</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
            <label>
              Date
              <input
                type="date"
                required
                value={editor.date}
                onChange={(e) => update("date", e.target.value)}
              />
            </label>
            {strategy && (
              <>
                <label>
                  Market scenario
                  <input
                    value={editor.scenario}
                    maxLength={80}
                    onChange={(e) => update("scenario", e.target.value)}
                  />
                </label>
                <label>
                  Entry and exit rules, one per line
                  <textarea
                    rows={5}
                    maxLength={3000}
                    value={editor.rules}
                    onChange={(e) => update("rules", e.target.value)}
                  />
                </label>
              </>
            )}
            <label>
              {strategy ? "Description" : "Notes"}
              <textarea
                rows={5}
                value={editor.text}
                maxLength={3600}
                onChange={(e) => update("text", e.target.value)}
              />
            </label>
            <Picture image={editor.image} set={(v) => update("image", v)} />
          </Action>
        </Modal>
      )}
    </>
  );
}
function Risk({ all, book, m, settings, go }) {
  const s = stats(all),
    today = wallClock(book.zone).slice(0, 10),
    daily = stats(all.filter((t) => t.closed.startsWith(today)));
  const [entry, a] = use(""),
    [stop, b] = use(""),
    [budget, c] = use(book.riskBudget || "");
  const count = dailyEntries(all, today);
  const limits = [
    ["Profit target", s.net, book.target],
    ["Daily loss", Math.max(0, -daily.net), book.dailyLimit],
    ["Largest drawdown", s.dd, book.maxLoss],
    ["Entries today", count, book.maxTrades],
  ];
  return (
    <div className="duo">
      <section className="panel head stack">
        <div className="row apart">
          <h2>Account progress</h2>
          <button onClick={settings}>Set limits</button>
        </div>
        <small>
          {book.name} · All dates · {book.kind}
        </small>
        <button onClick={() => go(7)}>
          <Trophy />
          Monthly target &amp; achievements
        </button>
        <div className="facts">
          <div>
            <small>Starting balance</small>
            {m(book.balance)}
          </div>
          <div>
            <small>Realized balance</small>
            {m(s.net + book.balance)}
          </div>
          <div>
            <small>Open risk with stops</small>
            {m(
              all
                .filter((t) => !t.closed)
                .reduce((v, t) => v + (risk(t) || 0), 0),
            )}
          </div>
          <div>
            <small>Open without stop</small>
            {all.filter((t) => !t.closed && t.stop == null).length}
          </div>
        </div>
        {limits.map(([k, v, max], i) => (
          <div key={k}>
            <div className="row apart">
              <b>{k}</b>
              <span className={max && v >= max ? (i ? "neg" : "pos") : ""}>
                {i === 3 ? v : m(v)} /{" "}
                {max ? (i === 3 ? max : m(max)) : "Unset"}
              </span>
            </div>
            <progress max={max || 1} value={max ? Math.max(v, 0) : 0} />
          </div>
        ))}
        <small>
          Alerts use closed trades and local calendar dates. Balances exclude
          deposits, withdrawals and unrealized results. Limits do not block
          orders.
        </small>
      </section>
      <section className="panel head stack">
        <h2>
          <Calculator />
          Position sizing
        </h2>
        {[
          ["Entry price", entry, a],
          ["Initial stop", stop, b],
          ["Risk budget", budget, c],
        ].map(([k, v, fn]) => (
          <label key={k}>
            {k}
            <input
              type="number"
              min="0"
              step="any"
              value={v}
              onChange={(e) => fn(e.target.value)}
            />
          </label>
        ))}
        <div className="callout">
          <small>Whole units before fees</small>
          <h1>
            {entry > 0 &&
            stop !== "" &&
            +stop >= 0 &&
            +entry !== +stop &&
            budget > 0
              ? num(Math.floor(budget / Math.abs(entry - stop)), 0)
              : "—"}
          </h1>
        </div>
        <small>
          Budget divided by the absolute price difference. Use underlying units
          and the same currency throughout.
        </small>
      </section>
    </div>
  );
}
function Spaces({ db, act, alertUser, refresh }) {
  const [sid, select] = use("");
  const group = db.spaces.find((g) => g.id === sid) || db.spaces[0],
    own = group?.owner === db.user.id;
  const submit = (action, v = {}) =>
    act("space", { action, space: group?.id, ...v });
  const run = (action, v) => submit(action, v).catch(alertUser);
  return (
    <div className="duo">
      <section className="panel head stack">
        <div className="row apart">
          <h2>Review spaces</h2>
          <button onClick={refresh}>
            <RefreshCw />
            Refresh
          </button>
        </div>
        <p>
          Share selected trades and playbooks with mentors or peers on this
          server. Members only see what you post.
        </p>
        {db.spaces.map((s) => (
          <button
            className={s === group ? "selected" : ""}
            key={s.id}
            onClick={() => select(s.id)}
          >
            {s.name} · {s.people.length}
          </button>
        ))}
        <Action label="Create space" submit={(d) => submit("create", d)}>
          <Field name="name" label="Space name" required />
        </Action>
        <Action label="Join space" submit={(d) => submit("join", d)}>
          <Field name="code" label="Private invite code" required />
        </Action>
      </section>
      <section className="panel head stack">
        {group ? (
          <>
            <h2>{group.name}</h2>
            <div className="row wrap">
              {group.people.map((x) => (
                <span className="row" key={x.id}>
                  @{x.username}
                  {x.id === group.owner ? (
                    " · Owner"
                  ) : own ? (
                    <button
                      className="plain"
                      aria-label="Remove member"
                      onClick={() =>
                        confirm("Remove this member?") &&
                        run("kick", { person: x.id })
                      }
                    >
                      <X />
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
            <div className="row wrap">
              {own && (
                <button onClick={() => run("rotate")}>New invite code</button>
              )}
              <button
                className="danger"
                onClick={() =>
                  confirm(
                    own
                      ? "Delete this space and its posts?"
                      : "Leave this space?",
                  ) && run(own ? "delete" : "leave")
                }
              >
                {own ? "Delete space" : "Leave space"}
              </button>
            </div>
            <Action
              key={group.id + group.posts[0]?.id}
              label="Post to space"
              submit={(d) => submit("post", d)}
            >
              <Field
                name="body"
                label="Review or comment"
                type="area"
                maxLength={8000}
                required
              />
            </Action>
            {group.posts.map((p) => (
              <div className="post" key={p.id}>
                <div className="row apart">
                  <small>
                    @{p.username} · {new Date(p.created).toLocaleString()}
                  </small>
                  {(own || p.author === db.user.id) && (
                    <button
                      className="plain danger"
                      onClick={() =>
                        confirm("Delete this post?") &&
                        run("remove", { post: p.id })
                      }
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
                <p className="wrap">{p.body}</p>
              </div>
            ))}
          </>
        ) : (
          <div className="empty">
            <Users />
            <h3>Create or join a private space</h3>
          </div>
        )}
      </section>
    </div>
  );
}
function FilterForm({ current, rows, apply }) {
  return (
    <Action
      label="Apply filters"
      submit={(d) =>
        apply(
          Object.fromEntries(
            Object.entries(d).filter(([k, v]) => v && v !== "Any"),
          ),
        )
      }
    >
      <div className="formgrid">
        <Field type="date" name="after" label="From" value={current.after} />
        <Field
          type="date"
          name="before"
          label="Through"
          value={current.before}
        />
        {[
          "symbol",
          "market",
          "strategy",
          "side",
          "emotion",
          "session",
          "scenario",
          "grade",
          "category",
          "mistake",
          "timeframe",
        ].map((k) => (
          <Field
            key={k}
            name={k}
            label={dimensions[k]}
            value={current[k]}
            options={["Any", ...new Set(rows.map((t) => t[k]).filter(Boolean))]}
          />
        ))}
        <Field name="tag" label="Contains tag" value={current.tag} />
        <Field
          name="outcome"
          label="Result"
          value={current.outcome}
          options={["Any", "Win", "Loss", "Flat", "Open"]}
        />
      </div>
      <button type="button" onClick={() => apply({})}>
        Reset filters
      </button>
    </Action>
  );
}
function Dashboard({ s, m, book, rows, open, ask, go, add, importer, all }) {
  const visible = (k) => !book.hide.includes(k);
  const today = wallClock(book.zone).slice(0, 10);
  const recent = all.filter((t) => t.closed.startsWith(today));
  const limits = [
    book.dailyLimit > 0 &&
      stats(recent).net <= -book.dailyLimit &&
      "Daily loss limit reached",
    book.maxTrades > 0 &&
      dailyEntries(all, today) >= book.maxTrades &&
      "Daily entry limit reached",
    book.maxLoss > 0 &&
      stats(all).dd >= book.maxLoss &&
      "Drawdown limit reached",
  ].filter(Boolean);
  return (
    <>
      {!!limits.length && (
        <p role="alert" className="callout">
          {limits.join(" · ")}
        </p>
      )}
      {!all.length && (
        <section className="onboard">
          <img src="/TCC.png" alt="" />
          <div className="kicker">Getting started</div>
          <h2>Your first trade starts here.</h2>
          <p>
            Log a position or import your history to see performance, patterns
            and trade reviews.
          </p>
          <div className="row wrap">
            <button onClick={add}>
              <Plus />
              Add first trade
            </button>
            <button onClick={importer}>
              <Upload />
              Import CSV
            </button>
          </div>
        </section>
      )}
      {visible("Metrics") && <KPIs {...{ s, m }} />}
      {!!all.length && (
        <div
          className={
            visible("Performance") && visible("Coach") ? "dashboard" : "stack"
          }
        >
          {visible("Performance") && <Chart s={s} m={m} go={add} />}
          {visible("Coach") && <Spotlight {...{ s, m, ask }} />}
        </div>
      )}
      {visible("Activity") && (
        <section className="panel head stack">
          <div className="row apart">
            <h2>Daily activity</h2>
            <button className="plain link" onClick={() => go(2)}>
              Calendar <ArrowRight />
            </button>
          </div>
          <div className="heat">
            {Array.from({ length: 84 }, (_, i) => {
              let d = new Date(today + "T12:00");
              d.setDate(d.getDate() + i - 83);
              let v = stats(rows.filter((t) => t.closed.startsWith(day(d))));
              return (
                <span
                  key={i}
                  title={day(d) + " · " + v.n + " closed · " + m(v.net, true)}
                  data-tone={!v.n ? "" : tone(v.net) || "flat"}
                />
              );
            })}
          </div>
          <div className="row apart">
            <small>Last 12 weeks · Closed trades in view</small>
            <small>
              <b className="pos">● Profit</b>　<b className="neg">● Loss</b>
            </small>
          </div>
        </section>
      )}
      {visible("Trades") && (
        <div className="panel">
          <div className="row apart head">
            <h2>Recent trades</h2>
            <button className="plain link" onClick={() => go(1)}>
              View log <ArrowRight />
            </button>
          </div>
          <Table rows={rows.slice(0, 6)} m={m} open={open} />
        </div>
      )}
      {!all.length && (
        <div className="row wrap shortcuts">
          {[
            [5, "Create a playbook"],
            [6, "Write a game plan"],
            [8, "Set risk limits"],
          ].map(([i, x]) => (
            <button key={i} onClick={() => go(i)}>
              {x}
              <ArrowUpRight />
            </button>
          ))}
        </div>
      )}
      {book.hide.length === 5 && (
        <button onClick={() => go(10)}>Customize dashboard</button>
      )}
    </>
  );
}
function Desk({ db, act, theme, toggle, refresh, notify }) {
  const book = db.books.find((b) => b.id === db.user.active),
    cur = book.currency,
    m = (...args) => money(cur, ...args),
    all = db.trades,
    docs = db.docs;
  const [journalDay, setJournalDay] = use(() =>
    wallClock(book.zone).slice(0, 10),
  );
  useEffect(() => {
    const tick = () => setJournalDay(wallClock(book.zone).slice(0, 10));
    tick();
    const timer = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, [book.zone]);
  const month = journalDay.slice(0, 7);
  const ledger = useMemo(
    () =>
      achievements(all, db.monthlyGoals, month, {
        book,
        docs,
        today: journalDay,
      }),
    [all, db.monthlyGoals, month, book, docs, journalDay],
  );
  const [cards, view] = use(null);
  const [auto, autoChange] = use(localStorage.edgeCelebrations !== "off");
  const setAuto = (value) => {
    autoChange(value);
    localStorage.edgeCelebrations = value ? "on" : "off";
  };
  const prior = useRef({ ledger, n: all.length });
  useEffect(() => {
    const before = prior.current;
    prior.current = { ledger, n: all.length };
    if (!auto || all.length < before.n || before.ledger === ledger) return;
    const fresh = unlocked(before.ledger, ledger);
    if (fresh.length) view(Object.assign(fresh, { fresh: true }));
  }, [ledger, auto]);
  const lastWeek = useRef(weekStart(journalDay));
  useEffect(() => {
    if (lastWeek.current !== weekStart(journalDay)) {
      lastWeek.current = weekStart(journalDay);
      refresh();
    }
  }, [journalDay]);
  useEffect(() => {
    if (!db.beta) return;
    let timer;
    function renew() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        localStorage.edgeSession = String(Date.now());
        act("logout").catch(() => location.reload());
      }, 30 * 60000);
    }
    renew();
    return () => clearTimeout(timer);
  }, [db]);
  const [page, setPage] = use(
      location.hash === "#billing" || !db.plan.verified
        ? 12
        : location.hash === "#macro" ? 14 : location.hash === "#achievements"
          ? 7
          : 0,
    ),
    [menu, setMenu] = use(false),
    [modal, pop] = use(null),
    [range, setRange] = use("All time"),
    [filter, filterBy] = use({}),
    [seed, select] = use(null),
    [tab, tabTo] = use("Profile");
  const close = () => pop(null),
    alertUser = (e) => notify(e.message),
    addBook = () => (db.plan.pro ? pop({ kind: "new" }) : go(12)),
    add = () => (db.plan.readonly ? go(12) : pop({ kind: "trade" })),
    importer = () => (db.plan.readonly ? go(12) : pop({ kind: "import" })),
    open = (t) => pop({ kind: "detail", t }),
    share = (body) => pop({ kind: "share", body });
  function go(i) {
    if (["#billing", "#achievements","#macro"].includes(location.hash))
      history.replaceState(null, "", "/");
    select(null);
    close();
    setMenu(false);
    setPage(!db.plan.pro && [4, 13].includes(i) ? 12 : i);
    tabTo("Profile");
    window.scrollTo(0, 0);
  }
  function ask(question, t, week) {
    go(4);
    if (t) {
      setRange("All time");
      filterBy({});
    }
    if (week) {
      setRange("All time");
      filterBy({ after: week.start, before: week.end });
    }
    select({ question, t, week });
  }
  const rows = sorted(
    within(
      all,
      page === 2 ? "All time" : range,
      new Date(wallClock(book.zone)),
    ).filter((t) =>
      Object.entries(filter).every(([k, v]) => {
        const when = (t.closed || t.opened).slice(0, 10);
        if (k === "after") return when >= v;
        if (k === "before") return when <= v;
        if (k === "tag")
          return [t.tags, ...autoTags(t)]
            .join(" ")
            .toLowerCase()
            .includes(v.toLowerCase());
        if (k === "outcome")
          return (t.closed ? reportKey(t, "result") : "Open") === v;
        return t[k] === v;
      }),
    ),
  );
  const s = stats(rows);
  async function save(data) {
    await act("save", data);
    close();
    if (page === 1 && !data.importing) return;
    select(null);
    filterBy({});
    setRange("All time");
    if (data.importing || (page > 1 && ![11, 13].includes(page))) go(1);
  }
  const common = {
    db,
    book,
    cur,
    rows,
    all,
    m,
    s,
    docs,
    open,
    go,
    ask,
    act,
    share,
    alertUser,
    add,
    addBook,
    importer,
    refresh,
    theme,
    toggle,
    removeJournal: (target) => pop({ kind: "deleteJournal", target }),
    settings: () => {
      go(10);
      tabTo("Journal settings");
    },
  };
  const t = modal?.t;
  const current = pages[page][0];
  const filtered = Object.keys(filter).length;
  const missingFees = (page === 8 ? all : rows).filter(
    (t) => t.closed && feeMissing(t),
  ).length;
  const subtitle = [
    (book.name === book.kind ? "" : book.name + " · ") +
      book.kind +
      " · " +
      cur,
    "Record entries, exits and decisions",
    "Daily performance and monthly review",
    "Compare strategies, risk and execution",
    "Ask about your closed trades",
    "Your setups, rules and results",
    "Plans, notes and reviews",
    "Personal records and milestones · " + book.name,
    "Account progress and exposure",
    "Private groups and mentor feedback",
    "Your profile and trading accounts",
    "One rule · " + book.name + " · " + (book.zone || "local time"),
    "One subscription across your journals",
    "Automatic Monday review · " + book.name + " · " + book.zone,
    "Market conditions · " + book.zone,
  ][page];
  return (
    <div className={"workspace " + (menu ? "menuopen" : "")}>
      {cards && (
        <Celebration
          selection={cards}
          ledger={ledger}
          close={() => view(null)}
          {...{ Modal, book, m }}
        />
      )}
      {menu && (
        <button
          aria-label="Close menu"
          className="scrim"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className="rail">
        <Brand />
        <button className="switcher" onClick={() => pop({ kind: "switch" })}>
          <Wallet />
          <span>
            {book.name}
            <small>
              {book.kind} · {cur}
            </small>
          </span>
          <ChevronsUpDown className="push" />
        </button>
        <div className="railnav">
          {[0, 14, 1, 2, 3, 13, 11, 4, 7, 5, 6, 8, 9, 12].map((i) => {
            const [x, I] = pages[i];
            return (
              <Fragment key={i}>
                {[0, 5, 9].includes(i) && (
                  <small>
                    {i === 0 ? "Workspace" : i === 5 ? "Planning" : "Account"}
                  </small>
                )}
                <button
                  className={page === i ? "here" : ""}
                  onClick={() => go(i)}
                >
                  <I />
                  {x}
                  {i === 13 && db.weeks[0] && db.seen !== db.weeks[0].start && (
                    <i
                      className="newweek"
                      aria-hidden="true"
                      title="New report"
                    />
                  )}
                </button>
              </Fragment>
            );
          })}
        </div>
        <div className="identity row">
          <button className="plain profile-link" title="Profile and settings"
            aria-current={page === 10 ? "page" : undefined}
            onClick={() => go(10)}>
            <Avatar user={db.user} />
            <span>
              {db.user.display}
              <small>@{db.user.username}</small>
            </span>
          </button>
          <button
            className="plain icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => act("logout").catch(alertUser)}
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <div className="desk">
        <div className="toolbar row apart">
          <div className="row">
            <button
              aria-label="Open menu"
              className="mobile icon"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <button
              className="plain booklink"
              onClick={() => pop({ kind: "switch" })}
            >
              <Layers />
              {book.name}
              <ChevronDown />
            </button>
            <span className="division">/</span>
            <span className="crumb">{current}</span>
          </div>
          <div className="row">
            <Theme {...{ theme, toggle }} />
            <button
              className="icon"
              aria-label="Import CSV"
              title="Import CSV"
              onClick={importer}
            >
              <Upload />
            </button>
            <button className="primary" onClick={add}>
              <Plus />
              Add trade
            </button>
          </div>
        </div>
        <main key={page}>
          <div className="hero row apart wrap">
            <div>
              <h1>{current}</h1>
              {db.beta && <small className="rubric">PRIVATE BETA</small>}
              <p>{subtitle}</p>
            </div>
            {page < 6 && (
              <div className="row wrap">
                {page !== 2 && (
                  <Pick
                    label="Date range"
                    icon={CalendarDays}
                    value={range}
                    items={ranges}
                    onChange={(v) => {
                      setRange(v);
                      select(null);
                    }}
                  />
                )}
                <button
                  className={filtered ? "selected" : ""}
                  onClick={() => pop({ kind: "filter" })}
                >
                  <ListFilter />
                  Filters {filtered || ""}
                </button>
                {!!filtered && (
                  <button
                    className="icon"
                    aria-label="Clear filters"
                    onClick={() => {
                      filterBy({});
                      select(null);
                    }}
                  >
                    <X />
                  </button>
                )}
              </div>
            )}
          </div>
          {!db.plan.verified && page !== 12 && (
            <button onClick={() => go(12)}>
              Verify your email to enable journal changes
            </button>
          )}
          {db.plan.readonly && (
            <p className="callout">
              Read-only journal. Export from Settings or choose Pro to resume
              editing.
            </p>
          )}
          {(page < 6 || page === 8) && missingFees > 0 && (
            <p className="callout">
              Provisional results · {missingFees} closed{" "}
              {missingFees === 1 ? "trade" : "trades"} with unconfirmed fees.{" "}
              <button
                className="plain link"
                onClick={() => {
                  go(1);
                  if (page === 8) {
                    filterBy({});
                    setRange("All time");
                  }
                  select({ status: "Missing fees", at: Date.now() });
                }}
              >
                Review fees <ArrowRight size={15} />
              </button>
            </p>
          )}
          {page === 11 && <Review {...common} api={api} />}
          {page === 12 && <Plan {...common} api={api} />}
          {page === 13 && db.plan.pro && <Weekly {...common} />}
          {page === 7 && (
            <Collection
              key={month}
              {...common}
              {...{ month, ledger, auto, setAuto, view, journalDay }}
            />
          )}
          {page === 0 && <Brief {...common} />}
          {page === 0 && <ReviewBanner {...common} />}
          {page === 14 && <Macro {...common} api={api} Modal={Modal} />}
          {page === 0 && <Dashboard {...common} />}
          {page === 1 && (
            <Journal key={seed?.at} {...common} initialStatus={seed?.status} />
          )}
          {page === 2 && (
            <>
              <Calendar {...common} />
              <div className="panel head stack">
                <h2>Events & missed days</h2>
                {docs
                  .filter((x) => x.kind === "event" || x.type === "Missed day")
                  .map((x) => (
                    <p key={x.id}>
                      {x.date} · {x.title} · {x.text}
                    </p>
                  ))}
                <button onClick={() => go(6)}>
                  Manage in notebook <ArrowRight />
                </button>
              </div>
            </>
          )}
          {page === 3 && <Reports {...common} />}
          {page === 4 && (
            <Coach
              key={
                range + JSON.stringify(filter) + seed?.question + seed?.t?.id
              }
              {...common}
              ready={db.ready && db.plan.pro}
              seed={seed}
              range={
                seed?.week ? seed.week.start + " to " + seed.week.end : range
              }
              go={() => go(1)}
            />
          )}
          {(page === 5 || page === 6) && (
            <Library key={page} {...common} strategy={page === 5} />
          )}
          {page === 8 && <Risk {...common} />}
          {page === 9 && <Spaces {...common} />}
          {page === 10 && <Preferences key={tab} {...common} initial={tab} />}
        </main>
      </div>
      {modal && (
        <Modal
          key={modal.kind}
          protect={modal.kind === "trade"}
          close={close}
          wide={["trade", "filter"].includes(modal.kind)}
          title={
            {
              switch: "Trading accounts",
              deleteJournal: "Delete trading account?",
              new: "New journal",
              filter: "Filter trades",
              trade: t ? "Edit trade" : "Add trade",
              detail: t?.symbol,
              share: "Share a snapshot",
              import: "Import trades",
            }[modal.kind]
          }
        >
          {modal.kind === "deleteJournal" && (
            <DeleteJournal target={modal.target} active={book} close={close} act={act} />
          )}
          {modal.kind === "switch" && (
            <div className="stack">
              <AccountRows books={db.books} active={book.id} remove={common.removeJournal}
                switchTo={(id) => {
                  close();
                  setMenu(false);
                  if (id !== book.id) act("switch", { book: id }).catch(alertUser);
                }} />
              <button className="primary" onClick={addBook}>
                <Plus />
                New journal
              </button>
              <button onClick={common.settings}>Manage journal</button>
            </div>
          )}
          {modal.kind === "new" && <BookForm act={act} />}
          {modal.kind === "filter" && (
            <FilterForm
              current={filter}
              rows={all}
              apply={(x) => {
                if (x.after && x.before && x.after > x.before)
                  throw Error("Check the date range.");
                filterBy(x);
                if (x.after || x.before) setRange("All time");
                select(null);
                close();
              }}
            />
          )}
          {modal.kind === "trade" && (
            <Form trade={t} {...{ cur, save, close, docs, book }} />
          )}
          {modal.kind === "import" && (
            <Importer {...{ save, cur, book, all }} />
          )}
          {modal.kind === "detail" && (
            <Detail
              {...{ t, m, ask }}
              closeTrade={() =>
                db.plan.readonly
                  ? go(12)
                  : pop({
                      kind: "trade",
                      t: { ...t, closed: wallClock(book.zone) },
                    })
              }
              edit={() =>
                db.plan.readonly ? go(12) : pop({ kind: "trade", t })
              }
              remove={() => save({ remove: t.id })}
              share={() =>
                share(
                  [
                    t.symbol,
                    t.side,
                    cur,
                    t.opened,
                    t.closed || "Open",
                    "Entry " + price(t.entry),
                    "Exit " + price(t.exit),
                    "Net " + m(pnl(t), true),
                    t.strategy,
                  ].join(" · "),
                )
              }
            />
          )}
          {modal.kind === "share" && (
            <div className="stack">
              <p className="wrap">{modal.body}</p>
              <CopyButton value={modal.body} />
              {db.spaces.length ? (
                <Action
                  label="Post to selected space"
                  submit={async (d) => {
                    await act("space", {
                      space: d.space,
                      action: "post",
                      body: modal.body,
                    });
                    close();
                  }}
                >
                  <label>
                    Review space
                    <select name="space">
                      {db.spaces.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </Action>
              ) : (
                <button onClick={() => go(9)}>Create a review space</button>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
function App() {
  const [db, set] = use(null),
    [secret, reveal] = use(null),
    [toast, say] = use(""),
    [theme, setTheme] = use(
      localStorage.edgeTheme === "dark" ? "dark" : "light",
    );
  const timer = useRef();
  function notify(v) {
    say(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 4000);
  }
  const [welcome, arrive, dismiss] = useArrival(db?.user?.id);
  function apply(x, reason) {
    const { key, invite, recovery, skipped, ...next } = x;
    arrive(next.user, reason);
    if (next.user) setTheme(next.user.theme);
    set(next);
    if (!next.user) reveal(null);
    if (recovery)
      reveal({
        value: recovery,
        title: "Save your recovery key",
        help: "Keep this key in a password manager. You’ll need it to reset your password.",
      });
    if (invite)
      reveal({
        value: invite,
        title: "Space invite code",
        help: "Give this code only to people who should see all posts in this space. Replacing it invalidates previous invites.",
      });
    if (key)
      reveal({
        value: key,
        title: "Import key",
        help: "Store this key securely. It allows trade imports to the current journal.",
      });
  }
  async function refresh(reason) {
    try {
      apply(await api("state"), reason === "startup" ? reason : undefined);
    } catch (e) {
      notify(e.message);
      set({ user: null });
    }
  }
  useEffect(() => {
    refresh("startup");
    const signout = () => {
      apply({ user: null });
      refresh();
    };
    window.addEventListener("expired", signout);
    return () => window.removeEventListener("expired", signout);
  }, []);
  useEffect(() => {
    function change(e) {
      if (e.key === "edgeSession") {
        reveal(null);
        refresh();
      }
    }
    window.addEventListener("storage", change);
    return () => window.removeEventListener("storage", change);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.edgeTheme = theme;
  }, [theme]);
  const act = async (path, d = {}) => {
    const active = db?.books?.find((x) => x.id === db.user?.active);
    const next = await api(path, {
      book: active?.id,
      version: active?.version,
      actor: db?.user?.id,
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...d,
    });
    if (
      [
        "logout",
        "login",
        "register",
        "recover",
        "profile",
        "delete-user",
      ].includes(path)
    )
      localStorage.edgeSession = Date.now().toString();
    apply(
      next,
      ["login", "register", "recover"].includes(path) ? path : undefined,
    );
    if (path === "delete-book") notify("Trading account deleted");
    if (path === "avatar") notify(d.pixels ? "Profile photo saved" : "Profile photo removed");
    if (path === "save")
      notify(
        d.remove
          ? "Trade deleted"
          : d.importing
            ? d.rows.length -
              next.skipped +
              " imported · " +
              next.skipped +
              " skipped"
            : "Trade saved",
      );
    if (
      [
        "doc",
        "profile",
        "book",
        "space",
        "create",
        "rule",
        "coaching",
      ].includes(path)
    )
      notify("Saved");
  };
  const toggle = () => {
    const v = theme === "dark" ? "light" : "dark";
    if (db?.user) act("theme", { theme: v }).catch((e) => notify(e.message));
    else setTheme(v);
  };
  if (!db)
    return (
      <div className="loading">
        <Brand />
      </div>
    );
  return (
    <>
      {db.user ? (
        <Desk
          key={db.user.id + db.user.active}
          {...{ db, act, theme, toggle, refresh, notify }}
        />
      ) : (
        <Auth beta={db.beta} theme={theme} toggle={toggle} enter={act} />
      )}
      {welcome && !secret && (
        <Arrival key={welcome.ticket} user={db.user} dismiss={dismiss} />
      )}
      {secret && <Secret secret={secret} close={() => reveal(null)} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
