import { useEffect, useState } from "react";
import {
  Cloud,
  CloudOff,
  RefreshCw,
  MonitorSmartphone,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import "./web.css";

export function Access({ db, act, alertUser, go, refresh }) {
  const [busy, set] = useState(false);
  async function change(action, params) {
    set(true);
    try {
      await act(action, params);
    } catch (e) {
      alertUser(e);
    } finally {
      set(false);
    }
  }
  return (
    <div className="stack">
      <div className="duo">
        <section className="panel head stack webpanel">
          <span className="webicon">
            <Cloud />
          </span>
          <h2>{db.hosted ? "Private web beta" : "Local browser preview"}</h2>
          <p>
            {db.hosted
              ? "Sign in from any supported browser to use the same journals."
              : "This preview stores records on this computer in a separate web database. It has no connection to the personal Mac app."}{" "}
            Each signed-in browser can work in a different journal.
          </p>
          <p>
            Keep this page online while saving. Changes from other browsers
            appear automatically on the dashboard and trade log. An open editor
            will wait for you to review updates.
          </p>
          <button onClick={() => go(10)}>
            Manage account <ArrowRight />
          </button>
        </section>
        <section className="panel head stack webpanel">
          <span className="webicon">
            <Sparkles />
          </span>
          <h2>{db.ready ? "Cloud AI enabled" : "Calculated coaching"}</h2>
          <p>
            Your journal calculates the results behind each review.{" "}
            {db.configured
              ? "Optional AI adds a reflection question."
              : "AI generation is off on this server. You can still review your goals, fees, setups and behavior."}
          </p>
          {db.configured && (
            <>
              <small>
                When enabled, requests send your questions, selected trade
                statistics and labels, goal and commitment to OpenAI.
                Exclude personal details. Trade notes and images are excluded
                from automatic context. You can turn this off anytime.
              </small>
              <button
                disabled={busy}
                onClick={() => change("ai-consent", { enabled: !db.ready })}
              >
                {db.ready
                  ? "Turn off cloud AI"
                  : "Allow sharing and enable cloud AI"}
              </button>
            </>
          )}
          <button onClick={() => go(4)}>
            Open coach <ArrowRight />
          </button>
        </section>
      </div>
      <section className="panel head stack webpanel">
        <div className="row apart wrap">
          <h2>
            <MonitorSmartphone /> Signed-in browsers
          </h2>
          <button onClick={refresh}>
            <RefreshCw /> Refresh
          </button>
        </div>
        {db.devices.map((d, i) => (
          <div className="row apart wrap deviceentry" key={i}>
            <div>
              <b>{d.label}</b>
              <small>Signed in {new Date(d.created).toLocaleString()}</small>
            </div>
            <span>{d.current ? "This browser" : "Other browser"}</span>
          </div>
        ))}
        <div className="row apart wrap">
          <small>
            <ShieldCheck size={15} /> Sessions close after 30 minutes of
            inactivity or 24 hours.
          </small>
          <button
            disabled={busy || db.devices.length < 2}
            onClick={() => change("signout-others")}
          >
            Sign out other devices
          </button>
        </div>
      </section>
    </div>
  );
}

export function Sync({ db, api, canRefresh, refresh, go }) {
  const [state, set] = useState("current");
  useEffect(() => {
    let dead = false,
      running = false;
    async function poll() {
      if (document.hidden || running || dead) return;
      running = true;
      try {
        const r = await api("revision");
        if (dead) return;
        if (r.user !== db.user.id) {
          window.dispatchEvent(new Event("expired"));
          return;
        }
        if (r.revision !== db.revision) {
          if (
            canRefresh &&
            !document.querySelector("dialog[open]") &&
            !document.activeElement?.matches("input,textarea,select")
          ) {
            await refresh();
          } else set("update");
        } else set("current");
      } catch {
        if (!dead) set("unreachable");
      } finally {
        running = false;
      }
    }
    set("current");
    const timer = setInterval(poll, 12000);
    window.addEventListener("focus", poll);
    window.addEventListener("online", poll);
    document.addEventListener("visibilitychange", poll);
    return () => {
      dead = true;
      clearInterval(timer);
      window.removeEventListener("focus", poll);
      window.removeEventListener("online", poll);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [db, canRefresh]);
  const label =
    state === "unreachable"
      ? "Disconnected · Retry"
      : state === "update"
        ? "Changes available"
        : db.hosted
          ? "Web beta"
          : "Local preview";
  return (
    <button
      className={"syncstate " + state}
      title={label}
      aria-label={label}
      onClick={state === "current" ? () => go(12) : refresh}
    >
      {state === "unreachable" ? (
        <CloudOff />
      ) : state === "update" ? (
        <RefreshCw />
      ) : (
        <Cloud />
      )}
      <span>{label}</span>
    </button>
  );
}
