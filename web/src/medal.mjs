import { titles } from "./awards.mjs";
const tau = Math.PI * 2;
const palettes = {
  review: ["#fff7f4", "#ffa2b7", "#da466f", "#8d2049", "#4b1331", "#240f22"],
  plan: ["#f3ffff", "#8ae9ff", "#29a7e7", "#22528f", "#153058", "#081629"],
  pace: ["#fff8df", "#ffbd83", "#f57e38", "#a03a29", "#52202d", "#210f16"],
  budget: ["#f1fff2", "#a7ffc2", "#39bc85", "#186b52", "#0f4137", "#081e1a"],
  best: ["#fffbd8", "#ffcc68", "#c57b2b", "#67380f", "#321827", "#140e19"],
  fast: ["#eefff5", "#6afad9", "#189e94", "#165061", "#073637", "#061622"],
  goal: ["#ecfcff", "#7acaff", "#2777e7", "#203599", "#142c5a", "#090f24"],
  habit: ["#fff4ff", "#dcabff", "#a26cf5", "#5835a0", "#37204f", "#150d28"],
};
function gradient(g, colors) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function radial(c, x, y, r, ...colors) {
  return gradient(c.createRadialGradient(x, y, 0, x, y, r), colors);
}
function linear(c, x, y, u, v, ...colors) {
  return gradient(c.createLinearGradient(x, y, u, v), colors);
}
function shape(c, d, fill, line, width = 1) {
  const p = typeof d === "string" ? new Path2D(d) : d;
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke(p);
  }
}
function circle(c, x, y, r, fill, line, width) {
  const p = new Path2D();
  p.arc(x, y, r, 0, tau);
  shape(c, p, fill, line, width);
}
function sparkle(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  shape(
    c,
    "M0 -1 Q.06 -.06 .75 0 Q.06 .06 0 1 Q-.06 .06 -.75 0 Q-.06 -.06 0 -1",
    color,
  );
  c.restore();
}
function medal(c, type) {
  const [ice, a, b, d, base, night] = palettes[type];
  const rim = linear(c, -94, -110, 85, 127, ice, a, b, ice, a, d, b, ice);
  const foil = linear(c, -64, 0, 64, 0, b, a, ice, a, b, d, a, ice);
  const light = linear(c, -55, -72, 50, 70, ice, a, b, ice, a);
  c.lineJoin = "round";
  c.lineCap = "round";
  // Faceted ribbon tails and stitching.
  for (const s of [1, -1]) {
    c.save();
    c.scale(s, 1);
    shape(
      c,
      "M5 80 L63 47 L107 143 L70 136 L52 164Z",
      linear(c, 20, 125, 88, 96, d, b, d, base),
      a,
      1.2,
    );
    shape(c, "M52 163 L69 134 L26 85Z", d);
    shape(c, "M70 136 L107 143 L47 85Z", b);
    shape(c, "M97 139 L63 71 M54 153 L26 93", null, a, 1.3);
    c.restore();
  }
  // Coin with a milled edge and enamel inlay.
  circle(c, 0, 6, 116, d);
  circle(c, 0, 0, 116, rim, ice, 1.2);
  circle(c, 0, 0, 110, night, d, 2);
  for (let i = 0; i < 96; i++) {
    c.save();
    c.rotate((i * tau) / 96);
    shape(c, "M0 -108 L0 -102", null, i % 4 ? a : ice, i % 4 ? 1.45 : 3.4);
    c.restore();
  }
  circle(c, 0, 0, 100, rim);
  circle(c, 0, 0, 95, radial(c, -30, -54, 155, b, base, night), d, 1.8);
  for (let i = 0; i < 32; i++) {
    c.save();
    c.rotate((i * tau) / 32);
    shape(c, "M0 0 L-6 -94 L6 -94Z", a + "13");
    c.restore();
  }
  circle(c, 0, 0, 87, null, a + "9e", 0.9);
  for (const s of [1, -1]) {
    c.save();
    c.scale(s, 1);
    shape(c, "M9 119 Q122 115 143 -10", null, light, 2);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      c.save();
      c.translate(143 - 132 * t * t, -10 + 245 * t - 116 * t * t);
      c.rotate(Math.atan2(264 * t, 245 - 232 * t));
      c.scale(1 - i * 0.025, 1 - i * 0.025);
      shape(c, "M0 0 Q-4 -25 17 -40 Q20 -14 0 0", light);
      shape(c, "M0 0 L17 -40 Q18 -14 0 0", b);
      if (i > 0) shape(c, "M0 0 Q-20 -12 -12 -31 Q1 -23 0 0", rim);
      c.restore();
    }
    c.restore();
  }
  c.save();
  c.shadowColor = night;
  c.shadowBlur = 15;
  c.shadowOffsetY = 9;
  if (type === "best") {
    for (const s of [1, -1]) {
      c.save();
      c.scale(s, 1);
      shape(c, "M42 -45 H66 Q64 -6 31 1", null, foil, 9);
      shape(c, "M42 -48 H68 Q64 -15 49 -9", null, ice, 1.7);
      c.restore();
    }
    shape(c, "M-12 4 Q0 34 -22 43 H22 Q0 34 12 4Z", foil, ice, 1);
    shape(c, "M-48 -54 Q-47 0 0 18 Q47 0 48 -54 Z", foil, ice, 1);
    c.shadowColor = "transparent";
    shape(c, "M-45 -53 Q-42 -10 0 16 Q-24 -12 -25 -53 Z", ice + "72");
    shape(
      c,
      "M-50 -58 H50 V-50 H-50Z M-22 42H22V48H-22Z M-33 49H33V61H-33Z",
      foil,
      ice,
      1,
    );
    shape(
      c,
      "M0 -43 L5 -32 L17 -31 L8 -22 L10 -10 L0 -16 L-10 -10 L-8 -22 L-17 -31 L-5 -32Z",
      d,
      ice,
      1.3,
    );
  } else if (type === "fast") {
    shape(c, "M6 -65 H49 L14 -12 H47 L-38 73 L-13 12 H-50 Z", foil, ice, 2);
    c.shadowColor = "transparent";
    shape(c, "M6 -65 L49 -65 L-8 -4 L-50 12 Z", light);
    shape(c, "M-8 -4 L47 -12 L-38 73 Z", light);
    shape(c, "M-8 -4 L-13 12 L-38 73Z", b);
  } else if (type === "review") {
    // Bound journal, bookmark and three embossed lines.
    shape(
      c,
      "M-42 -46 Q-42 -57 -30 -57 H41 V56 H-30 Q-42 56 -42 44Z",
      foil,
      ice,
      2,
    );
    c.shadowColor = "transparent";
    shape(c, "M-30 40 H40 V52 H-30 Q-40 46 -30 40Z", ice);
    shape(c, "M-23 -56 V39", null, d, 3);
    shape(c, "M-10 -22 H26 M-10 -6 H26 M-10 10 H12", null, d, 5);
    shape(c, "M9 41 V66 L17 59 L25 66 V41", light, d, 1);
  } else if (type === "plan") {
    // Compass rose.
    circle(c, 0, 0, 58, base, foil, 7);
    c.shadowColor = "transparent";
    for (let i = 0; i < 16; i++) {
      c.save();
      c.rotate((tau * i) / 16);
      shape(c, i % 4 ? "M0 -46V-42" : "M0 -48V-36", null, ice, i % 4 ? 2 : 4);
      c.restore();
    }
    shape(c, "M-42 46 L-14 -14 L42 -46 L14 14Z", foil, ice, 2);
    shape(c, "M-14 -14 L42 -46 L0 0Z M0 0 L14 14 L-42 46Z", a);
    circle(c, 0, 0, 9, d, ice, 3);
  } else if (type === "pace") {
    // Hourglass.
    shape(
      c,
      "M-42 -47 C-41 -8 -6 -9 -6 0 S-41 8 -42 47 H42 C41 8 6 9 6 0 S41 -8 42 -47Z",
      base,
      rim,
      6,
    );
    c.shadowColor = "transparent";
    shape(c, "M-50 -59 H50 V-47 H-50Z M-50 47 H50 V59 H-50Z", foil, ice, 1.4);
    shape(
      c,
      "M-27 -30 H27 Q25 -20 0 -4 Q-25 -20 -27 -30Z M-31 40 L0 21 L31 40Z",
      light,
    );
    for (const y of [1, 8, 15]) circle(c, 0, y, 2, ice);
  } else if (type === "budget") {
    // Scales.
    shape(c, "M0 -45V47 M-26 52 H26 M-51 -31 H51", null, foil, 9);
    c.shadowColor = "transparent";
    circle(c, 0, -43, 10, light, ice, 2);
    for (const x of [-44, 44]) {
      c.save();
      c.translate(x, 0);
      shape(c, "M-22 9 L0 -31 L22 9", null, ice, 3);
      shape(c, "M-25 9 H25 Q21 29 0 29 Q-21 29 -25 9Z", foil, ice, 1);
      c.restore();
    }
  } else if (type === "habit") {
    shape(
      c,
      "M0 -65 Q25 -48 57 -45 V-9 Q54 39 0 67 Q-54 39 -57 -9 V-45 Q-25 -48 0 -65Z",
      rim,
      ice,
      1.5,
    );
    c.shadowColor = "transparent";
    shape(
      c,
      "M0 -53 Q18 -41 46 -36 V-9 Q41 33 0 54 Q-41 33 -46 -9 V-36 Q-18 -41 0 -53Z",
      linear(c, -36, -50, 22, 47, b, d, base),
      ice,
    );
    shape(c, "M0 -53 Q18 -41 46 -36 V-9 Q41 33 0 54Z", ice + "1f");
    shape(c, "M-26 1 L-7 19 L28 -18", null, ice, 11);
  } else {
    for (const radius of [58, 37, 15]) circle(c, 0, 0, radius, null, light, 10);
    shape(c, "M0 0L54 -54", null, ice, 7);
    shape(c, "M42 -42 L43 -62 L68 -78 L63 -61 L79 -64 L61 -43Z", foil, ice, 1);
  }
  c.restore();
  sparkle(c, 0, 119, 15, ice);
  sparkle(c, -83, -80, 14, ice);
  sparkle(c, 91, 66, 9, ice);
}
function layer(w, h) {
  const el = document.createElement("canvas");
  el.width = 2 * w;
  el.height = 2 * h;
  const c = el.getContext("2d");
  c.scale(2, 2);
  return c;
}
export function paintBadge(el, type) {
  const c = el.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, el.width, el.height);
  c.translate(el.width / 2, el.height * 0.44);
  c.scale(el.width / 355, el.width / 355);
  medal(c, type);
}
function caption(c, text, x, y, size, weight, color, spacing = 0, max = 465) {
  c.font = weight + " " + size + "px Inter, sans-serif";
  c.textAlign = "center";
  c.fillStyle = color;
  c.letterSpacing = spacing + "px";
  c.fillText(text, x, y, max);
}
export function cardText(award, amount) {
  const summary = {
    review: "Trade notes on 5 active days in a row",
    plan: "5 entries following every playbook rule",
    pace: "5 trading days within my entry cap",
    budget: "10 entries within my risk budget",
  }[award.type];
  if (summary) return summary;
  return award.type === "habit"
    ? "10 entries in a row with initial stops"
    : award.type === "best"
      ? amount
        ? amount + "   ·   Net profit"
        : "My biggest winning trade so far"
      : (amount ? amount + " target" : "Monthly target") +
        " hit on day " +
        award.day;
}
export async function prepareCard(award, amount, kind) {
  const { type, date } = award;
  const [ice, a, b, d, base, night] = palettes[type];
  const logo = new Image();
  logo.src = "/TCC.png";
  await Promise.all([
    document.fonts.load("700 40px Inter"),
    logo.decode().catch(() => {}),
  ]);
  const bg = layer(540, 675),
    front = layer(540, 675),
    badge = layer(360, 360);
  bg.fillStyle = radial(bg, 270, 245, 413, d, base, night);
  bg.fillRect(0, 0, 540, 675);
  let seed = 148;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 50000; i++) {
    bg.fillStyle = rand() < 0.5 ? "#ffffff09" : "#00000012";
    bg.fillRect(rand() * 540, rand() * 675, 1, 1);
  }
  bg.save();
  bg.translate(270, 252);
  const beams = radial(bg, 0, 0, 295, a + "64", a + "00");
  for (let i = 0; i < 58; i++) {
    bg.rotate(tau / 58);
    shape(bg, "M0 0 L-5 -290 L9 -290Z", beams);
  }
  for (const r of [153, 162, 188]) circle(bg, 0, 0, r, null, a + "40", 0.7);
  for (let i = 0; i < 160; i++) {
    const phi = rand() * tau,
      r = rand() * 158 + 110,
      x = Math.sin(phi) * r,
      y = Math.cos(phi) * r;
    if (y > -165 && y < 166) circle(bg, x, y, rand() * 1.4, a + "95");
  }
  for (const [x, y, r] of [
    [-181, -64, 10],
    [162, -97, 12],
    [199, 47, 7],
    [-202, 83, 8],
    [-107, -133, 6],
    [129, 119, 6],
  ])
    sparkle(bg, x, y, r, ice);
  bg.restore();
  for (let i = 0; i < 20; i++) {
    const y = 540 + i * 7;
    shape(
      bg,
      "M0 " +
        y +
        " Q110 " +
        (y + 88) +
        " 270 " +
        (y + 100) +
        " Q430 " +
        (y + 88) +
        " 540 " +
        y,
      null,
      a + "32",
      0.8,
    );
  }
  bg.strokeStyle = a + "78";
  bg.lineWidth = 1;
  bg.strokeRect(16, 16, 508, 643);
  for (const x of [16, 524]) for (const y of [16, 659]) sparkle(bg, x, y, 8, a);
  if (logo.naturalWidth) {
    bg.save();
    bg.beginPath();
    bg.arc(55, 54, 19, 0, tau);
    bg.clip();
    bg.drawImage(logo, 35, 34, 40, 40);
    bg.restore();
  }
  caption(bg, "The Edge Journal", 159, 60, 17, 680, "#ffffff", -0.5);
  caption(bg, "MILESTONE", 447, 58, 11, 700, a, 1.7);
  caption(
    front,
    {
      best: "TRADE RECORD",
      review: "CONSISTENCY",
      plan: "DISCIPLINE",
      pace: "DISCIPLINE",
      budget: "RISK MANAGEMENT",
      habit: "DISCIPLINE",
      goal: "MONTHLY GOAL",
      fast: "MONTHLY GOAL",
    }[type],
    270,
    457,
    13,
    700,
    a,
    3.2,
  );
  caption(front, titles[type], 270, 519, 51, 740, "white", -2.3);
  caption(front, cardText(award, amount), 270, 557, 19, 500, ice, -0.35);
  shape(front, "M180 587 H254 M286 587 H360", null, a + "ad", 1);
  sparkle(front, 270, 587, 8, a);
  const stamp = new Date(date.slice(0, 10) + "T12:00:00Z").toLocaleDateString(
    "en-GB",
    {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  );
  caption(
    front,
    (stamp + "   /   " + kind).toUpperCase(),
    270,
    621,
    12,
    650,
    ice,
    1.6,
  );
  badge.translate(180, 180);
  medal(badge, type);
  const particles = Array.from({ length: 64 }, () => [
    rand() * tau,
    140 + rand() * 230,
    2 + rand() * 5,
    rand() * 0.32,
    rand(),
  ]);
  return (el, t = 3) => {
    const c = el.getContext("2d");
    c.setTransform(el.width / 540, 0, 0, el.height / 675, 0, 0);
    c.drawImage(bg.canvas, 0, 0, 540, 675);
    const clamp = (x) => Math.min(1, Math.max(0, x));
    const k = clamp(t / 0.85) - 1,
      scale = 1 + 3 * k * k * k + 2 * k * k;
    c.save();
    c.translate(270, 252);
    c.rotate(k * 0.29);
    c.scale(scale, scale);
    c.globalAlpha = clamp(t * 4);
    c.drawImage(badge.canvas, -180, -180, 360, 360);
    if (t > 0.65 && t < 1.5) {
      c.globalCompositeOperation = "screen";
      const x = -180 + (430 * (t - 0.65)) / 0.85;
      c.fillStyle = linear(
        c,
        x - 40,
        -20,
        x + 30,
        0,
        "#ffffff00",
        "#ffffff94",
        "#ffffff00",
      );
      c.beginPath();
      c.arc(0, 0, 116, 0, tau);
      c.fill();
    }
    c.restore();
    c.save();
    const fade = clamp((t - 0.35) * 2);
    c.globalAlpha = fade;
    c.drawImage(front.canvas, 0, 20 * (1 - fade), 540, 675);
    c.restore();
    if (t < 2.4) {
      for (const [angle, dist, size, delay, color] of particles) {
        const p = clamp((t - 0.29 - delay) / 1.7);
        if (p <= 0 || p >= 1) continue;
        const r = 80 + dist * (1 - (1 - p) ** 3);
        c.save();
        c.globalAlpha = Math.sin(Math.PI * p) ** 0.7;
        c.translate(
          270 + r * Math.cos(angle),
          246 + r * Math.sin(angle) + p * p * 165,
        );
        c.rotate(angle + p * 6);
        if (color < 0.5) sparkle(c, 0, 0, size * 1.5, ice);
        else {
          c.fillStyle = color > 0.75 ? a : ice;
          c.fillRect(-size / 2, -size, size, size * 1.75);
        }
        c.restore();
      }
    }
  };
}
