import { normalize, round } from "./model.mjs";
// One closed row for each matched lot. The input must start and finish flat.
export function matchFills(input, currency, zone) {
  const queues = new Map(),
    trades = [];
  const fills = input
    .map((r, i) => {
      const amount = Number(r.quantity ?? r.qty),
        price = Number(r.price ?? r.average_price),
        fee = Number(r.fees || r.commission || 0);
      const symbol = String(r.tradingsymbol || r.symbol || r.ticker || "")
          .toUpperCase()
          .trim(),
        side = String(
          r.transaction_type || r.trade_type || r.side || r.action || "",
        ).toLowerCase();
      const ts = String(
        r.fill_timestamp ||
          r.order_execution_time ||
          r.timestamp ||
          r.time ||
          "",
      )
        .trim()
        .replace(" ", "T");
      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !Number.isFinite(price) ||
        price <= 0 ||
        fee < 0 ||
        !Number.isFinite(fee) ||
        !["buy", "sell"].includes(side) ||
        !symbol ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(ts) ||
        !Number.isFinite(Date.parse(ts + "Z")) ||
        new Date(ts + "Z").toISOString().slice(0, Math.min(ts.length, 19)) !==
          ts.slice(0, 19) ||
        (r.currency && r.currency !== currency)
      )
        throw Error(
          "Check execution at row " +
            (i + 2) +
            ". Use quantity, price, symbol, side and timestamp in the journal currency.",
        );
      return {
        ts,
        symbol,
        key: [r.exchange || "", r.product || "", symbol].join("|"),
        side,
        price,
        amount,
        known: !!String(r.fees ?? r.commission ?? "").trim(),
        rate: fee / amount,
        index: i,
      };
    })
    .sort((a, b) => a.ts.localeCompare(b.ts));
  for (const f of fills) {
    if (!queues.has(f.key)) queues.set(f.key, []);
    const q = queues.get(f.key);
    while (q.length && q[0].side !== f.side && f.amount > 0) {
      const a = q[0],
        size = Math.min(f.amount, a.amount);
      trades.push(
        normalize(
          {
            symbol: f.symbol,
            currency,
            side: a.side === "buy" ? "Long" : "Short",
            entry: a.price,
            exit: f.price,
            opened: a.ts.slice(0, 16),
            closed: f.ts.slice(0, 16),
            size,
            feestatus: a.known && f.known ? "known" : "unknown",
            fees: round((a.rate + f.rate) * size),
            tags: "FIFO",
            execution: [a.ts, a.index, f.ts, f.index].join("/"),
          },
          zone,
        ),
      );
      a.amount = round(a.amount - size);
      f.amount = round(f.amount - size);
      if (!a.amount) q.shift();
    }
    if (f.amount > 0) q.push(f);
  }
  if ([...queues.values()].some((q) => q.length))
    throw Error(
      "Unmatched fills. Supply a complete flat-to-flat history for each symbol or record open positions manually.",
    );
  if (!trades.length) throw Error("No matched executions found.");
  return trades;
}
