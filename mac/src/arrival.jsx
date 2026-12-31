import { useLayoutEffect, useRef, useState } from "react";
import { AWAY_MS, salutation, shouldWelcome } from "./arrival.mjs";
import "./arrival.css";

const keyFor = (id) => "edge.mac.departure." + id;
function stamp(id) {
  try {
    localStorage.setItem(keyFor(id), String(Date.now()));
  } catch {}
}

export function useArrival(userId) {
  const [pending, setPending] = useState(null);
  const ticket = useRef(0);
  // Only the first authenticated load and explicit authentication can start a welcome.
  // Polls, account edits and changes of trading journal never restart it.
  function arrive(user, reason) {
    if (!user) {
      ticket.current++;
      setPending(null);
      return;
    }
    if (!reason) return;
    const ticketId = ++ticket.current;
    const nav = performance.getEntriesByType("navigation")[0]?.type;
    let last = 0;
    try {
      last = Number(localStorage.getItem(keyFor(user.id)));
    } catch {}
    const launched = window.edgeMacLaunch === true;
    if (launched) delete window.edgeMacLaunch;
    if (shouldWelcome(reason, nav, last, Date.now(), launched)) {
      setPending({ id: user.id, ticket: ticketId });
    }
  }
  useLayoutEffect(() => {
    if (!userId) return;
    let closed = false;
    const mark = () => {
      if (!closed) stamp(userId);
    };
    const onClose = () => {
      mark();
      closed = true;
      setPending(null);
    };
    const onReopen = (event) => {
      closed = false;
      mark();
      if (event.detail >= AWAY_MS && !document.querySelector("dialog[open]")) {
        setPending({ id: userId, ticket: ++ticket.current });
      }
    };
    window.addEventListener("edge-window-close", onClose);
    window.addEventListener("edge-window-return", onReopen);
    mark();
    // pagehide covers normal closes. The heartbeat covers abrupt browser exits.
    const timer = setInterval(mark, 10000);
    window.addEventListener("pagehide", mark);
    document.addEventListener("visibilitychange", mark);
    return () => {
      window.removeEventListener("edge-window-close", onClose);
      window.removeEventListener("edge-window-return", onReopen);
      clearInterval(timer);
      window.removeEventListener("pagehide", mark);
      document.removeEventListener("visibilitychange", mark);
      mark();
    };
  }, [userId]);
  return [pending?.id === userId ? pending : null, arrive, setPending];
}

export function Arrival({ user, dismiss }) {
  const ref = useRef(null);
  const [{ name, period }] = useState(() =>
    salutation(user, new Date().getHours()),
  );
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const timer = setTimeout(
      () => dismiss(null),
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 1400 : 2600,
    );
    return () => {
      clearTimeout(timer);
      dialog.close();
    };
  }, [dismiss]);
  return (
    <dialog
      ref={ref}
      className="arrival"
      aria-labelledby="arrival-message"
      onCancel={() => dismiss(null)}
    >
      <button
        type="button"
        aria-label="Continue to journal"
        onClick={() => dismiss(null)}
      >
        <img className="arrival-mark" src="/TCC.png" alt="" draggable="false" />
        <span className="arrival-center">
          <span id="arrival-message">
            <span>Good {period},</span>
            <bdi
              style={{
                fontSize:
                  "min(1em, max(24px, " +
                  134 / Math.max(1, Array.from(name).length) +
                  "vw))",
              }}
            >
              {name}
            </bdi>
          </span>
          <span className="arrival-track" aria-hidden="true">
            <i />
          </span>
        </span>
      </button>
    </dialog>
  );
}
