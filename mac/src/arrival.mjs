export const AWAY_MS = 30_000;

export function shouldWelcome(reason, navigation, last, now, macLaunch = false) {
  if (["register", "login", "recover"].includes(reason)) return true;
  if (reason !== "startup") return false;
  if (macLaunch) return true;
  if (navigation === "reload") return false;
  return (
    !Number.isFinite(last) || last <= 0 || now < last || now - last >= AWAY_MS
  );
}

export function salutation(user, hour) {
  const full = user.display?.trim();
  const handle = user.username?.trim();
  const first =
    full && full !== handle
      ? full.split(/\s+/u)[0]
      : handle || full || "trader";
  const name = first.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  const period =
    hour >= 5 && hour < 12
      ? "Morning"
      : hour >= 12 && hour < 17
        ? "Afternoon"
        : "Evening";
  return { name, period };
}
