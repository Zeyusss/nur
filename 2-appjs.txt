import { SURAHS, AYAH_COUNT, NAMES, ADHKAR, DUAS, CITIES, METHODS } from "./data.js";

// ---------- storage (falls back to memory when the browser blocks it)
const mem = {};
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("nr." + k);
      return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v);
    } catch (e) {
      return k in mem ? mem[k] : d;
    }
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem("nr." + k, JSON.stringify(v));
    } catch (e) {}
  },
};
const AR = "٠١٢٣٤٥٦٧٨٩";
const n = (x) => String(x).replace(/\d/g, (d) => AR[d]);
const pad = (x) => String(x).padStart(2, "0");
const dkey = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());

// ---------- prayer times (astronomical, works offline)
const rad = Math.PI / 180,
  deg = 180 / Math.PI;
const sin = (a) => Math.sin(a * rad),
  cos = (a) => Math.cos(a * rad),
  tan = (a) => Math.tan(a * rad);
const fix = (a, b) => {
  a = a - b * Math.floor(a / b);
  return a < 0 ? a + b : a;
};
function julian(y, m, d) {
  if (m <= 2) {
    y--;
    m += 12;
  }
  const A = Math.floor(y / 100),
    B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function sunPos(jd) {
  const D = jd - 2451545,
    g = fix(357.529 + 0.98560028 * D, 360),
    q = fix(280.459 + 0.98564736 * D, 360),
    L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360),
    e = 23.439 - 0.00000036 * D;
  const RA = (Math.atan2(cos(e) * sin(L), cos(L)) * deg) / 15;
  return { decl: Math.asin(sin(e) * sin(L)) * deg, eqt: q / 15 - fix(RA, 24) };
}
function prayerTimes(date, lat, lng, mk, asrF) {
  const M = METHODS[mk] || METHODS.egy,
    tz = -date.getTimezoneOffset() / 60;
  const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lng / 360;
  const mid = (t) => fix(12 - sunPos(jd + t).eqt, 24);
  const ang = (a, t, ccw) => {
    const d = sunPos(jd + t).decl,
      v = -sin(a) - sin(d) * sin(lat);
    const x = v / (cos(d) * cos(lat));
    const h = (Math.acos(Math.max(-1, Math.min(1, x))) * deg) / 15;
    return mid(t) + (ccw ? -h : h);
  };
  const asr = (f, t) => {
    const d = sunPos(jd + t).decl;
    const a = -Math.atan(1 / (f + tan(Math.abs(lat - d)))) * deg;
    return ang(a, t, false);
  };
  let T = {
    fajr: ang(M[1], 5 / 24, true),
    sunrise: ang(0.833, 6 / 24, true),
    dhuhr: mid(12 / 24),
    asr: asr(asrF || 1, 13 / 24),
    maghrib: ang(0.833, 18 / 24, false),
  };
  T.isha = M[2] === "90" ? T.maghrib + 1.5 : ang(M[2], 18 / 24, false);
  const adj = tz - lng / 15,
    out = {};
  for (const k in T) {
    let h = T[k] + adj;
    if (k === "dhuhr") h += 1 / 60;
    const mins = Math.round(h * 60);
    out[k] = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, mins);
  }
  return out;
}
const PN = [
  ["fajr", "الفجر"],
  ["sunrise", "الشروق"],
  ["dhuhr", "الظهر"],
  ["asr", "العصر"],
  ["maghrib", "المغرب"],
  ["isha", "العشاء"],
];
const FIVE = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
function fmt(d) {
  let h = d.getHours(),
    m = d.getMinutes();
  const s = h >= 12 ? "م" : "ص";
  h = h % 12 || 12;
  return n(h) + ":" + n(pad(m)) + " " + s;
}
function fmtCD(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    c = s % 60;
  return n(pad(h)) + ":" + n(pad(m)) + ":" + n(pad(c));
}

// ---------- settings
const S = {
  get loc() {
    return store.get("loc", { name: CITIES[0][0], lat: CITIES[0][1], lng: CITIES[0][2] });
  },
  get method() {
    return store.get("method", "egy");
  },
  get asr() {
    return store.get("asr", 1);
  },
  get adj() {
    return store.get("hadj", 0);
  },
};
const times = (d = new Date()) => {
  const l = S.loc;
  return prayerTimes(d, l.lat, l.lng, S.method, S.asr);
};
function nextPrayer() {
  const now = new Date(),
    t = times(now);
  for (const k of ["fajr", "dhuhr", "asr", "maghrib", "isha"]) {
    if (t[k] > now) return { k, at: t[k], prev: null };
  }
  const tm = new Date(now);
  tm.setDate(tm.getDate() + 1);
  return { k: "fajr", at: times(tm).fajr };
}
function currentPrayer() {
  const now = new Date(),
    t = times(now);
  let cur = null;
  for (const k of ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]) if (t[k] <= now) cur = k;
  return cur;
}

// ---------- hijri
function hijriParts(d) {
  const dd = new Date(d);
  dd.setDate(dd.getDate() + S.adj);
  const p = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).formatToParts(dd);
  const g = (t) => +p.find((x) => x.type === t).value;
  return { d: g("day"), m: g("month"), y: g("year") };
}
const HM = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
];
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const WK = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const GM = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];
function hijriStr(d) {
  const h = hijriParts(d);
  return n(h.d) + " " + HM[h.m - 1] + " " + n(h.y);
}
const EVENTS = [
  [1, 1, "رأس السنة الهجرية"],
  [1, 10, "عاشوراء"],
  [3, 12, "المولد النبوي"],
  [7, 27, "الإسراء والمعراج"],
  [8, 15, "ليلة النصف من شعبان"],
  [9, 1, "أول رمضان"],
  [9, 27, "ليلة القدر (الأرجح)"],
  [10, 1, "عيد الفطر"],
  [12, 9, "يوم عرفة"],
  [12, 10, "عيد الأضحى"],
];
const RECS = [
  ["ar.alafasy", 128, "مشاري العفاسي"],
  ["ar.husary", 128, "محمود خليل الحصري"],
  ["ar.minshawi", 128, "محمد صديق المنشاوي"],
  ["ar.abdulbasitmurattal", 192, "عبد الباسط عبد الصمد"],
  ["ar.mahermuaiqly", 128, "ماهر المعيقلي"],
];
const TOTAL_AYAT = AYAH_COUNT.reduce((a, b) => a + b, 0);
function upcoming() {
  const out = [],
    base = new Date();
  base.setHours(12, 0, 0, 0);
  for (const [m, d, name] of EVENTS) {
    for (let i = 0; i < 400; i++) {
      const x = new Date(base);
      x.setDate(x.getDate() + i);
      const h = hijriParts(x);
      if (h.m === m && h.d === d) {
        out.push({ name, date: x, days: i });
        break;
      }
    }
  }
  return out.sort((a, b) => a.days - b.days);
}
function dayNote() {
  const now = new Date(),
    h = hijriParts(now),
    w = now.getDay();
  if (h.m === 9) return ["شهر رمضان", "صيام وقيام وختمة. اقرأ وردك قبل الفجر."];
  if (w === 5) return ["يوم الجمعة", "اقرأ سورة الكهف، وأكثر من الصلاة على النبي، وفيه ساعة إجابة."];
  if ([13, 14, 15].includes(h.d))
    return ["من الأيام البيض", "يُستحب صيام اليوم الثالث عشر والرابع عشر والخامس عشر من كل شهر هجري."];
  if (w === 1 || w === 4) return ["الاثنين والخميس", "يُستحب صيامهما، وفيهما تُعرض الأعمال على الله."];
  return ["ورد اليوم", "صفحة من القرآن بعد الفجر، وأذكار الصباح والمساء، وركعتا الضحى."];
}

// ---------- state & helpers
let root,
  view = "home",
  sub = null,
  tick = null;
const $ = (s, r = root) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
function go(v, s = null) {
  view = v;
  sub = s;
  stopTick();
  render();
  window.scrollTo && window.scrollTo(0, 0);
}
function stopTick() {
  if (tick) {
    clearInterval(tick);
    tick = null;
  }
}
function buzz(ms = 12) {
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch (e) {}
}
function starPath(R, r, k = 8) {
  let d = "";
  for (let i = 0; i < k * 2; i++) {
    const a = (Math.PI * i) / k - Math.PI / 2,
      q = i % 2 ? r : R;
    d += (i ? "L" : "M") + (q * Math.cos(a)).toFixed(2) + "," + (q * Math.sin(a)).toFixed(2);
  }
  return d + "Z";
}
const STAR = starPath(46, 36);
const medal = (c, cls = "") =>
  `<span class="med ${cls}"><svg viewBox="-50 -50 100 100"><path d="${STAR}" fill="#c79a4b" fill-opacity=".16" stroke="#c79a4b" stroke-width="3.2" stroke-linejoin="round"/><circle r="25" fill="none" stroke="#c79a4b" stroke-width="1.6"/></svg><span style="position:relative">${c}</span></span>`;
const IC = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/></svg>',
  mark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M7 4h10v16l-5-4-5 4z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5zM12 6.5v13"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="4"/><path d="M12 3v3M4.5 7.5 6.6 9.6M19.5 7.5 17.4 9.6M2 17h2M20 17h2"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  mosque:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 21v-8a7 7 0 0 1 14 0v8zM12 3v3M9 21v-4a3 3 0 0 1 6 0v4"/></svg>',
  bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 11 12 4l8 7v9H4zM10 20v-5h4v5"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  share:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/></svg>',
  back: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
};
const LOGO = `<svg class="logo" viewBox="-50 -50 100 100"><path d="${starPath(48, 38)}" fill="#4c3423"/><path d="${starPath(40, 31)}" fill="none" stroke="#c79a4b" stroke-width="2"/><circle r="22" fill="none" stroke="#c79a4b" stroke-width="2"/><text y="9" text-anchor="middle" font-size="26" font-weight="800" fill="#f0c874" font-family="NurKufi,sans-serif">نور</text></svg>`;

// ---------- toast, share-as-image, alerts, khatma
function toast(msg) {
  let t = document.getElementById("nrToast");
  if (!t) {
    t = document.createElement("div");
    t.id = "nrToast";
    t.setAttribute("role", "status");
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), 2600);
}
function wrapText(ctx, text, maxW) {
  const w = text.split(" "),
    lines = [];
  let cur = "";
  for (const x of w) {
    const t = cur ? cur + " " + x : x;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = x;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
async function shareAyah(num, an, a) {
  try {
    await document.fonts.load("800 40px NurKufi");
    await document.fonts.load("40px NurNaskh");
  } catch (e) {}
  const W = 1080,
    H = 1350,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#f7f1e7";
  x.fillRect(0, 0, W, H);
  x.strokeStyle = "#c79a4b";
  x.lineWidth = 3;
  x.strokeRect(48, 48, W - 96, H - 96);
  x.lineWidth = 1.2;
  x.strokeRect(62, 62, W - 124, H - 124);
  // eight-point star ornament
  const star = (cx, cy, r1, r2, fill) => {
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? r2 : r1,
        an = (Math.PI * i) / 8;
      x.lineTo(cx + r * Math.sin(an), cy - r * Math.cos(an));
    }
    x.closePath();
    x.fillStyle = fill;
    x.fill();
  };
  star(W / 2, 150, 52, 38, "#4c3423");
  star(W / 2, 150, 34, 24, "#c79a4b");
  star(W / 2, 150, 14, 9, "#f7f1e7");
  x.direction = "rtl";
  x.textAlign = "center";
  x.fillStyle = "#4c3423";
  let fs = 62;
  const fam = getComputedStyle(root).getPropertyValue("--ar") || "";
  const FONT = (s) => s + 'px NurNaskh, "Noto Naskh Arabic", serif';
  let lines;
  do {
    x.font = FONT(fs);
    lines = wrapText(x, a.t, W - 240);
    fs -= 3;
  } while (lines.length * fs * 1.9 > 800 && fs > 30);
  fs += 3;
  const lh = fs * 1.9,
    top = H / 2 - (lines.length * lh) / 2 + 40;
  lines.forEach((l, i) => x.fillText(l, W / 2, top + i * lh));
  x.font = "800 38px NurKufi, sans-serif";
  x.fillStyle = "#1f6b4a";
  x.fillText("﴿ " + n(an) + " ﴾  سورة " + SURAHS[num - 1], W / 2, H - 170);
  x.font = "800 28px NurKufi, sans-serif";
  x.fillStyle = "#a88246";
  x.fillText("نور", W / 2, H - 100);
  c.toBlob(async (b) => {
    const f = new File([b], "ayah-" + num + "-" + an + ".png", { type: "image/png" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: "نور" });
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
    const u = URL.createObjectURL(b),
      l = document.createElement("a");
    l.href = u;
    l.download = f.name;
    document.body.appendChild(l);
    l.click();
    l.remove();
    toast("اتحفظت الصورة على جهازك");
  }, "image/png");
}
// prayer alerts while the app is open (a web page cannot ring in the background)
function chime() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)(),
      t = A.currentTime;
    [
      [523.25, 0],
      [659.25, 0.45],
      [783.99, 0.9],
      [1046.5, 1.4],
    ].forEach(([f, d]) => {
      const o = A.createOscillator(),
        g = A.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(0.18, t + d + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 1.6);
      o.connect(g);
      g.connect(A.destination);
      o.start(t + d);
      o.stop(t + d + 1.7);
    });
  } catch (e) {}
}
let alertTimer = null;
function startAlerts() {
  if (alertTimer) return;
  alertTimer = setInterval(() => {
    if (!store.get("alert", false)) return;
    const now = new Date(),
      t = times(now),
      name = Object.fromEntries(PN);
    for (const k of FIVE) {
      const d = t[k];
      if (Math.abs(now - d) < 20000) {
        const key = dkey(now) + k;
        if (store.get("fired", "") === key) continue;
        store.set("fired", key);
        const msg = "حان الآن وقت صلاة " + name[k];
        toast(msg);
        chime();
        buzz(300);
        try {
          if ("Notification" in window && Notification.permission === "granted")
            new Notification("نور", { body: msg, icon: "17-icon-180.png", tag: "nur-" + k });
        } catch (e) {}
      }
    }
  }, 10000);
}
// khatma plan: finish the Quran in N days, today's target is an ayah range
function ayahAt(idx) {
  let i = Math.max(0, Math.min(TOTAL_AYAT - 1, idx));
  for (let s = 0; s < 114; s++) {
    if (i < AYAH_COUNT[s]) return { s: s + 1, a: i + 1 };
    i -= AYAH_COUNT[s];
  }
  return { s: 114, a: 6 };
}
function khatmaToday() {
  const k = store.get("kh", null);
  if (!k) return null;
  const days = k.days,
    per = TOTAL_AYAT / days,
    t0 = new Date(k.start);
  t0.setHours(0, 0, 0, 0);
  const nowd = new Date();
  nowd.setHours(0, 0, 0, 0);
  const di = Math.min(days - 1, Math.max(0, Math.round((nowd - t0) / 864e5)));
  const from = ayahAt(Math.round(di * per)),
    to = ayahAt(Math.round((di + 1) * per) - 1);
  const done = k.done || [];
  let streak = 0;
  for (let i = di - (done.includes(di) ? 0 : 1); i >= 0; i--) {
    if (done.includes(i)) streak++;
    else break;
  }
  if (done.includes(di)) streak++;
  return {
    k,
    days,
    di,
    from,
    to,
    done,
    streak,
    today: done.includes(di),
    pct: Math.round((100 * done.length) / days),
    finished: done.length >= days,
  };
}
function rangeLbl(f, t) {
  return f.s === t.s
    ? "سورة " + SURAHS[f.s - 1] + " من آية " + n(f.a) + " إلى " + n(t.a)
    : "من " + SURAHS[f.s - 1] + " " + n(f.a) + " إلى " + SURAHS[t.s - 1] + " " + n(t.a);
}
const dayOfAyah = () => {
  const d = new Date();
  const y0 = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - y0) / 864e5);
};
async function ayahOfDay() {
  const idx = ((dayOfAyah() * 97 + new Date().getFullYear() * 31) % TOTAL_AYAT) + 1,
    key = "aod" + idx,
    c = store.get(key, null);
  if (c) return c;
  const [a, t] = await Promise.all([
    fetch("https://api.alquran.cloud/v1/ayah/" + idx + "/quran-uthmani").then((r) => r.json()),
    fetch("https://api.alquran.cloud/v1/ayah/" + idx + "/ar.muyassar").then((r) => r.json()),
  ]);
  const o = { s: a.data.surah.number, a: a.data.numberInSurah, t: a.data.text, f: t.data.text };
  store.set(key, o);
  return o;
}

// ---------- views
function frame(body) {
  const now = new Date();
  const tabs = [
    ["home", "اليوم"],
    ["quran", "القرآن"],
    ["adhkar", "الأذكار"],
    ["tasbih", "السبحة"],
    ["qibla", "القبلة"],
    ["more", "المزيد"],
  ];
  root.innerHTML = `<div class="wrap"><header class="top">${LOGO}<div><div class="hd1">${hijriStr(now)}</div><div class="hd2">${DAYS[now.getDay()]} ${n(now.getDate())} ${GM[now.getMonth()]} ${n(now.getFullYear())}</div></div></header>
 <nav class="tabs">${tabs.map(([k, t]) => `<button data-go="${k}" class="${view === k ? "on" : ""}">${t}</button>`).join("")}</nav>
 <main>${body}</main></div>`;
  root.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)));
}
function render() {
  ({ home: vHome, quran: vQuran, adhkar: vAdhkar, tasbih: vTasbih, qibla: vQibla, more: vMore })[view]();
}
const STARI =
  '<svg class="st" viewBox="-50 -50 100 100"><path d="' +
  STAR +
  '" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>';

function lastCard() {
  const l = store.get("last", null);
  if (!l) return "";
  return `<button class="card sitem lastc" data-last="${l.s}:${l.a}">${medal(n(l.s))}<span><div class="sn">كمّل من حيث وقفت</div><div class="sc">سورة ${SURAHS[l.s - 1]} · آية ${n(l.a)}</div></span></button>`;
}
function khatmaCard() {
  const q = khatmaToday();
  if (!q)
    return `<h2>الختمة</h2><button class="card cat" data-kh="start30"><span class="ic">${IC.mosque}</span><span><b>ابدأ ختمة ٣٠ يوم</b><small>دوس للبدء، وتغيّر المدة من المزيد</small></span></button>`;
  if (q.finished)
    return `<h2>الختمة</h2><div class="card note"><b>ما شاء الله، خلّصت الختمة</b><div>تقدر تبدأ خطة جديدة من المزيد.</div><button class="btn sm" data-kh="plan" style="margin-top:10px">خطة جديدة</button></div>`;
  return `<h2>ورد اليوم · اليوم ${n(q.di + 1)} من ${n(q.days)}</h2><div class="card khc"><div class="rg">${rangeLbl(q.from, q.to)}</div><div class="kbar"><i style="width:${q.pct}%"></i></div><div class="mut" style="font-size:14px">${n(q.pct)}٪ من الختمة${q.streak ? " · " + n(q.streak) + " يوم متواصل" : ""}</div><div class="krow"><button class="btn fill sm" data-kh="open">افتح الورد</button>${q.today ? '<span class="okk">تم اليوم ✓</span>' : '<button class="btn sm" data-kh="done">خلّصت ورد اليوم</button>'}</div></div>`;
}
function vHome() {
  const t = times(),
    np = nextPrayer(),
    cur = currentPrayer(),
    today = dkey(new Date());
  const log = store.get("log", {}),
    dl = log[today] || [];
  const name = Object.fromEntries(PN);
  const wk = [];
  for (let i = 6; i >= 0; i--) {
    const x = new Date();
    x.setDate(x.getDate() - i);
    const c = (log[dkey(x)] || []).length;
    wk.push(`<div>${WK[x.getDay()]}<i class="${c === 5 ? "full" : ""}">${n(c)}</i></div>`);
  }
  const [nt, nb] = dayNote(),
    dua = DUAS[Math.floor(Date.now() / 864e5) % DUAS.length];
  // progress between previous and next prayer
  const seq = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  let prevAt = null;
  {
    const now = new Date();
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const all = [...seq.map((k) => times(y)[k]), ...seq.map((k) => t[k])];
    for (const d of all) if (d <= now) prevAt = d;
  }
  frame(`<section class="hero"><div class="lbl">الصلاة القادمة · ${esc(S.loc.name)}</div><div class="nm">${name[np.k]}</div><div class="tm">${fmt(np.at)}</div><div class="cd" id="cd"></div><div class="prog"><i id="pg"></i></div></section>
 ${lastCard()}
 <h2>مواقيت اليوم</h2><div class="card">${PN.map(([k, l]) => {
   const five = FIVE.includes(k),
     on = dl.includes(k);
   return five
     ? `<button class="prow ${cur === k ? "cur" : ""}" data-p="${k}">${STARI}<span class="nmx">${l}</span><span class="t">${fmt(t[k])}</span><span class="chk ${on ? "on" : ""}"></span></button>`
     : `<div class="prow sub ${cur === k ? "cur" : ""}">${STARI}<span class="nmx">${l}</span><span class="t">${fmt(t[k])}</span><span style="width:26px"></span></div>`;
 }).join("")}</div>
 ${khatmaCard()}
 <h2>آية اليوم</h2><div class="feat" id="aod"><div class="t1">جاري التحميل…</div></div>
 <h2>صلواتك آخر سبعة أيام</h2><div class="card week">${wk.join("")}</div>
 <h2>دعاء اليوم</h2><div class="feat"><div class="t1">من القرآن</div><div class="ar">${dua[0]}</div><div class="src">${dua[1]}</div></div>
 <div class="card note" style="margin-top:14px"><b>${nt}</b><div>${nb}</div></div>
 <div class="foot">المواقيت محسوبة على الجهاز حسب ${METHODS[S.method][0]}. الموقع: ${esc(S.loc.name)}. تقدر تغيّره من المزيد ثم الإعدادات.</div>`);
  root.querySelectorAll("[data-p]").forEach(
    (b) =>
      (b.onclick = () => {
        const l = store.get("log", {}),
          a = l[today] || [],
          k = b.dataset.p;
        l[today] = a.includes(k) ? a.filter((x) => x !== k) : [...a, k];
        store.set("log", l);
        buzz();
        vHome();
      }),
  );
  root.querySelectorAll("[data-last]").forEach(
    (b) =>
      (b.onclick = () => {
        const [ss, aa] = b.dataset.last.split(":").map(Number);
        store.set("goto", aa);
        go("quran", ss);
      }),
  );
  root.querySelectorAll("[data-kh]").forEach(
    (b) =>
      (b.onclick = () => {
        const q = khatmaToday();
        if (b.dataset.kh === "open") {
          sub = q.from.s;
          store.set("goto", q.from.a);
          go("quran", q.from.s);
          return;
        }
        if (b.dataset.kh === "done") {
          const k = store.get("kh");
          k.done = [...new Set([...(k.done || []), q.di])];
          store.set("kh", k);
          buzz(30);
          toast("بارك الله فيك");
          vHome();
        }
        if (b.dataset.kh === "plan") go("more", "kh");
        if (b.dataset.kh === "start30") {
          store.set("kh", { days: 30, start: new Date().toISOString(), done: [] });
          toast("اتبدأت ختمة ٣٠ يوم");
          vHome();
        }
      }),
  );
  ayahOfDay()
    .then((o) => {
      const e = $("#aod");
      if (!e) return;
      e.innerHTML =
        '<div class="t1">سورة ' +
        SURAHS[o.s - 1] +
        " · آية " +
        n(o.a) +
        '</div><div class="ar">' +
        esc(o.t) +
        '</div><div class="src">' +
        esc(o.f) +
        "</div>";
    })
    .catch(() => {
      const e = $("#aod");
      if (e)
        e.innerHTML =
          '<div class="t1">محتاجة نت أول مرة</div><div class="src">هتظهر آية اليوم أول ما يكون فيه اتصال، وبعدها بتتحفظ.</div>';
    });
  const upd = () => {
    const e = $("#cd");
    if (!e) return stopTick();
    const ms = np.at - new Date();
    if (ms <= 0) {
      vHome();
      return;
    }
    e.innerHTML = 'باقي <span dir="ltr" style="unicode-bidi:isolate">' + fmtCD(ms) + "</span>";
    const pg = $("#pg");
    if (pg && prevAt) {
      pg.style.width = Math.min(100, Math.max(0, (100 * (new Date() - prevAt)) / (np.at - prevAt))) + "%";
    }
  };
  upd();
  tick = setInterval(upd, 1000);
}

// ----- Quran
const qcache = {};
async function qfetch(num) {
  if (qcache[num]) return qcache[num];
  const c = store.get("q" + num, null);
  if (c) {
    qcache[num] = c;
    return c;
  }
  const [a, t] = await Promise.all([
    fetch("https://api.alquran.cloud/v1/surah/" + num + "/quran-uthmani").then((r) => r.json()),
    fetch("https://api.alquran.cloud/v1/surah/" + num + "/ar.muyassar").then((r) => r.json()),
  ]);
  const d = a.data.ayahs.map((x, i) => ({
    n: x.numberInSurah,
    g: x.number,
    t: x.text,
    f: t.data.ayahs[i].text,
  }));
  qcache[num] = d;
  store.set("q" + num, d);
  return d;
}
let audio = null,
  playing = null;
const norm = (s) => s.replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآٱ]/g, "ا");
function vQuran() {
  if (sub) return vSurah(sub);
  const last = store.get("last", null);
  frame(`${last ? `<h2>آخر علامة</h2><button class="card sitem" style="width:100%" data-s="${last.s}" data-a="${last.a}">${medal(n(last.s))}<span><div class="sn">سورة ${SURAHS[last.s - 1]}</div><div class="sc">كملت عند آية ${n(last.a)}</div></span></button>` : ""}
 ${bmList()}
 <h2>السور</h2><input type="search" id="q" placeholder="ابحث باسم السورة، أو اكتب كلمة من الآية"><div id="qs"></div><div class="sgrid" id="sl" style="margin-top:14px"></div>`);
  const draw = (f) => {
    $("#sl").innerHTML = SURAHS.map((s, i) => ({ s, i }))
      .filter((x) => !f || norm(x.s).includes(f) || String(x.i + 1) === f)
      .map(
        (x) =>
          `<button class="card sitem" data-s="${x.i + 1}">${medal(n(x.i + 1))}<span><div class="sn">${x.s}</div><div class="sc">${n(AYAH_COUNT[x.i])} آية</div></span></button>`,
      )
      .join("");
    root.querySelectorAll("#sl [data-s]").forEach(
      (b) =>
        (b.onclick = () => {
          sub = +b.dataset.s;
          store.set("goto", 0);
          render();
          window.scrollTo && window.scrollTo(0, 0);
        }),
    );
  };
  draw("");
  root.querySelectorAll("[data-bm]").forEach(
    (b) =>
      (b.onclick = () => {
        const [ss, aa] = b.dataset.bm.split(":").map(Number);
        sub = ss;
        store.set("goto", aa);
        render();
      }),
  );
  $("#q").oninput = (e) => {
    const v = norm(e.target.value.trim());
    draw(v);
    textSearch(v);
  };
  if (last)
    root.querySelector("[data-a]").onclick = () => {
      sub = last.s;
      store.set("goto", last.a);
      render();
    };
}
function bmList() {
  const b = store.get("bm", []);
  if (!b.length) return "";
  return `<h2>علاماتي</h2><div class="bms">${b
    .slice(0, 12)
    .map((x) => `<button class="chip" data-bm="${x.s}:${x.a}">${SURAHS[x.s - 1]} · ${n(x.a)}</button>`)
    .join("")}</div>`;
}
function textSearch(v) {
  const out = $("#qs");
  if (!out) return;
  if (v.length < 3) {
    out.innerHTML = "";
    return;
  }
  let have = 0,
    hits = [];
  for (let i = 1; i <= 114 && hits.length < 30; i++) {
    const d = store.get("q" + i, null);
    if (!d) continue;
    have++;
    for (const a of d) {
      if (norm(a.t).includes(v)) {
        hits.push({ s: i, a: a.n, t: a.t });
        if (hits.length >= 30) break;
      }
    }
  }
  out.innerHTML =
    (have < 114
      ? `<div class="mut" style="font-size:14px;margin-top:8px">البحث في الآيات بيشتغل على ${n(have)} سورة محمّلة. حمّل القرآن كله من الإعدادات عشان يبحث في الكل.</div>`
      : "") +
    hits
      .map(
        (h) =>
          `<button class="card hit" data-bm="${h.s}:${h.a}"><div class="ar">${esc(h.t)}</div><div class="src">${SURAHS[h.s - 1]} · ${n(h.a)}</div></button>`,
      )
      .join("");
  out.querySelectorAll("[data-bm]").forEach(
    (b) =>
      (b.onclick = () => {
        const [ss, aa] = b.dataset.bm.split(":").map(Number);
        sub = ss;
        store.set("goto", aa);
        render();
      }),
  );
}
async function vSurah(num) {
  stopAudio();
  const fs = store.get("fs", 27);
  frame(`<button class="back" id="bk">${IC.back} كل السور</button>
 <section class="sh"><div class="sn2">سورة ${SURAHS[num - 1]}</div><div class="sc2">${n(AYAH_COUNT[num - 1])} آية</div><div class="fz"><button class="btn sm" id="fm">أصغر</button><button class="btn sm" id="fp">أكبر</button></div></section>
 <div id="body" class="mut" style="padding:30px 0;text-align:center">جاري التحميل…</div>
 <div style="display:flex;justify-content:space-between;margin-top:26px">${num < 114 ? `<button class="btn fill" id="nx">السورة التالية</button>` : "<span></span>"}${num > 1 ? `<button class="btn" id="pv">السابقة</button>` : ""}</div>`);
  $("#bk").onclick = () => {
    sub = null;
    stopAudio();
    render();
  };
  $("#fm").onclick = () => {
    store.set("fs", Math.max(20, fs - 2));
    vSurah(num);
  };
  $("#fp").onclick = () => {
    store.set("fs", Math.min(44, fs + 2));
    vSurah(num);
  };
  if ($("#nx"))
    $("#nx").onclick = () => {
      sub = num + 1;
      store.set("goto", 0);
      render();
      window.scrollTo && window.scrollTo(0, 0);
    };
  if ($("#pv"))
    $("#pv").onclick = () => {
      sub = num - 1;
      store.set("goto", 0);
      render();
      window.scrollTo && window.scrollTo(0, 0);
    };
  let data;
  try {
    data = await qfetch(num);
  } catch (e) {
    $("#body").innerHTML =
      "ما قدرتش أحمّل السورة. اتأكد من النت وجرّب تاني. السور اللي فتحتها قبل كده بتشتغل من غير نت.";
    return;
  }
  const BSM = data[0].t.startsWith("بِسْمِ") && num !== 1 && num !== 9;
  const clean = (a) => (a.n === 1 && BSM ? a.t.split(" ").slice(4).join(" ") : a.t);
  const nn = (v) =>
    `<span class="nn"><svg viewBox="-50 -50 100 100"><path d="${STAR}" fill="#c79a4b" fill-opacity=".18" stroke="#c79a4b" stroke-width="4" stroke-linejoin="round"/></svg><span style="position:relative">${n(v)}</span></span>`;
  $("#body").className = "";
  $("#body").style.cssText = "";
  $("#body").innerHTML =
    (num !== 1 && num !== 9 ? '<div class="bsm">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : "") +
    data
      .map(
        (a) =>
          `<div class="ay" id="a${a.n}" data-n="${a.n}"><div class="tx" style="font-size:${fs}px">${esc(clean(a))}${nn(a.n)}</div></div>`,
      )
      .join("");
  root
    .querySelectorAll(".ay")
    .forEach((el) => (el.querySelector(".tx").onclick = () => pick(num, data, +el.dataset.n)));
  const g = store.get("goto", 0);
  if (g) {
    pick(num, data, g, true);
  }
}
function pick(num, data, an, scroll) {
  root.querySelectorAll(".ay").forEach((e) => {
    e.classList.remove("sel");
    e.querySelectorAll(".tools,.taf").forEach((x) => x.remove());
  });
  const el = $("#a" + an);
  if (!el) return;
  el.classList.add("sel");
  const a = data[an - 1],
    isP = playing === a.g,
    mk = store.get("last", null) || {};
  el.insertAdjacentHTML(
    "beforeend",
    `<div class="tools"><button class="ib ${isP ? "on" : ""}" data-t="play" title="استماع">${isP ? IC.stop : IC.play}</button><button class="ib" data-t="taf" title="التفسير">${IC.book}</button><button class="ib ${mk.s === num && mk.a === an ? "on" : ""}" data-t="mark" title="علامة" aria-label="علامة">${IC.mark}</button><button class="ib" data-t="bm" title="حفظ في علاماتي" aria-label="حفظ في علاماتي">${IC.star}</button><button class="ib" data-t="cp" title="نسخ" aria-label="نسخ">${IC.copy}</button><button class="ib" data-t="sh" title="مشاركة كصورة" aria-label="مشاركة كصورة">${IC.share}</button></div>`,
  );
  el.querySelector("[data-t=bm]").onclick = (e) => {
    const b = store.get("bm", []);
    const i = b.findIndex((x) => x.s === num && x.a === an);
    if (i >= 0) b.splice(i, 1);
    else b.unshift({ s: num, a: an });
    store.set("bm", b.slice(0, 50));
    e.currentTarget.classList.toggle("on", i < 0);
    toast(i < 0 ? "اتحفظت في علاماتي" : "اتشالت من علاماتي");
  };
  el.querySelector("[data-t=cp]").onclick = async () => {
    const t = a.t + " ﴿" + n(an) + "﴾ [" + SURAHS[num - 1] + "]";
    try {
      await navigator.clipboard.writeText(t);
      toast("اتنسخت الآية");
    } catch (e) {
      toast("المتصفح منع النسخ");
    }
  };
  el.querySelector("[data-t=sh]").onclick = () => shareAyah(num, an, a);
  el.querySelector("[data-t=mark]").onclick = (e) => {
    store.set("last", { s: num, a: an });
    pick(num, data, an);
  };
  el.querySelector("[data-t=taf]").onclick = () => {
    const o = el.querySelector(".taf");
    if (o) o.remove();
    else el.insertAdjacentHTML("beforeend", `<div class="taf">${esc(a.f)}</div>`);
  };
  el.querySelector("[data-t=play]").onclick = () => {
    if (playing === a.g) {
      stopAudio();
      pick(num, data, an);
      return;
    }
    playAyah(num, data, an);
  };
  if (scroll) el.scrollIntoView && el.scrollIntoView({ block: "center" });
}
function stopAudio() {
  if (audio) {
    audio.pause();
    audio = null;
  }
  playing = null;
}
async function playAyah(num, data, an) {
  stopAudio();
  const a = data[an - 1];
  if (!a) return;
  playing = a.g;
  pick(num, data, an);
  const fail = () => {
    const t = $("#a" + an + " [data-t=play]");
    if (t) t.title = "الصوت مش متاح دلوقتي";
    playing = null;
    audio = null;
    const x = $("#a" + an + " .tools");
    if (x && !x.querySelector(".mut"))
      x.insertAdjacentHTML(
        "beforeend",
        '<span class="mut" style="align-self:center;font-size:14px">الصوت مش متاح دلوقتي</span>',
      );
  };
  const rc = RECS.find((r) => r[0] === store.get("rec", "ar.alafasy")) || RECS[0];
  let url = "https://cdn.islamic.network/quran/audio/" + rc[1] + "/" + rc[0] + "/" + a.g + ".mp3";
  try {
    const r = await fetch(url);
    if (!r.ok) throw 0;
    url = URL.createObjectURL(await r.blob());
  } catch (e) {}
  if (playing !== a.g) return;
  audio = new Audio(url);
  audio.onended = () => {
    if (an < data.length) {
      pick(num, data, an + 1, true);
      playAyah(num, data, an + 1);
    } else {
      playing = null;
      audio = null;
      pick(num, data, an);
    }
  };
  audio.onerror = fail;
  audio.play().catch(fail);
}

// ----- Adhkar
const CAT = {
  morning: ["sun", "من بعد الفجر"],
  evening: ["moon", "من بعد العصر"],
  prayer: ["mosque", "بعد كل صلاة"],
  sleep: ["bed", "قبل ما تنام"],
  daily: ["home", "البيت والأكل والسفر"],
};
function vAdhkar() {
  if (sub) return vZikr(sub);
  const order = ["morning", "prayer", "daily", "evening", "sleep"];
  frame(`<h2>أذكار اليوم</h2>${order.map((k) => `<button class="card cat" data-k="${k}"><span class="ic">${IC[CAT[k][0]]}</span><span><b>${ADHKAR[k].t}</b><small>${CAT[k][1]} · ${n(ADHKAR[k].items.length)} ذكر</small></span></button>`).join("")}
 <div class="foot">النصوص من الأذكار الصحيحة المعروفة (حصن المسلم). عدّاد كل ذكر بيتحفظ لليوم ويتصفّر تلقائي بكرة.</div>`);
  root.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => go("adhkar", b.dataset.k)));
}
function ringSvg(c, tot) {
  const R = 24,
    C = 2 * Math.PI * R,
    p = Math.min(1, c / tot);
  return `<svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="${R}" fill="none" stroke="#e6d8c2" stroke-width="4"/><circle cx="27" cy="27" r="${R}" fill="none" stroke="${p >= 1 ? "#1f6b4a" : "#c79a4b"}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/></svg>`;
}
function vZikr(k) {
  const A = ADHKAR[k],
    day = dkey(new Date());
  let st = store.get("z", {});
  if (st.day !== day) st = { day };
  frame(
    `<button class="back" id="bk">${IC.back} الأذكار</button><div class="ttl">${A.t}</div>${A.items
      .map((z, i) => {
        const c = st[k + i] || 0,
          dn = c >= z.n;
        return `<div class="card zk ${dn ? "done" : ""}" data-i="${i}"><div class="ar">${esc(z.a)}</div><div class="mt"><span>${z.s || ""}</span><button class="ring cnt">${ringSvg(c, z.n)}<span>${dn ? "✓" : n(c) + "/" + n(z.n)}</span></button></div></div>`;
      })
      .join("")}`,
  );
  $("#bk").onclick = () => go("adhkar");
  root.querySelectorAll(".zk").forEach(
    (el) =>
      (el.querySelector(".cnt").onclick = () => {
        const i = +el.dataset.i,
          z = A.items[i];
        let s = store.get("z", {});
        if (s.day !== day) s = { day };
        if ((s[k + i] || 0) < z.n) {
          s[k + i] = (s[k + i] || 0) + 1;
          store.set("z", s);
          buzz(10);
          const sy = window.scrollY;
          vZikr(k);
          window.scrollTo && window.scrollTo(0, sy);
        }
      }),
  );
}

// ----- Tasbih
const TS = [
  ["سُبْحَانَ اللَّهِ", 33],
  ["الْحَمْدُ لِلَّهِ", 33],
  ["اللَّهُ أَكْبَرُ", 34],
  ["لَا إِلَٰهَ إِلَّا اللَّهُ", 100],
  ["أَسْتَغْفِرُ اللَّهَ", 100],
  ["لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", 100],
  ["اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", 100],
];
function beadsSvg(c, tg) {
  const R = 134,
    rs = tg > 50 ? 3.6 : 7;
  let s = "";
  for (let i = 0; i < tg; i++) {
    const a = (2 * Math.PI * i) / tg - Math.PI / 2,
      x = 150 + R * Math.cos(a),
      y = 150 + R * Math.sin(a);
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rs}" fill="${i < c ? "#c79a4b" : "none"}" stroke="#c79a4b" stroke-width="1.6"/>`;
  }
  return `<svg viewBox="0 0 300 300" width="300" height="300">${s}</svg>`;
}
function vTasbih() {
  let T = store.get("ts", { i: 0, c: 0, tot: 0 });
  const [ph, tg] = TS[T.i];
  frame(`<div class="tasbih"><div class="phrase">${ph}</div><div class="beads" id="tp"><span id="bd">${beadsSvg(T.c, tg)}</span><div class="mid"><b>${T.c}</b><span>من ${n(tg)}</span></div></div>
 <div class="mut" id="tt">إجمالي كل الأذكار: ${n(T.tot)}</div>
 <div class="seg"><button class="btn" id="rs">تصفير</button><button class="btn fill" id="nx">الذكر التالي</button></div></div>`);
  $("#tp").onclick = () => {
    T.c++;
    T.tot++;
    if (T.c >= tg) {
      buzz(120);
      T.c = 0;
    } else buzz(8);
    store.set("ts", T);
    $("#bd").innerHTML = beadsSvg(T.c, tg);
    $(".beads .mid b").textContent = T.c;
    $("#tt").textContent = "إجمالي كل الأذكار: " + n(T.tot);
  };
  $("#rs").onclick = () => {
    T.c = 0;
    store.set("ts", T);
    vTasbih();
  };
  $("#nx").onclick = () => {
    T.i = (T.i + 1) % TS.length;
    T.c = 0;
    store.set("ts", T);
    vTasbih();
  };
}

// ----- Qibla
function qiblaBearing() {
  const l = S.loc,
    p1 = l.lat,
    p2 = 21.4225,
    dl = 39.8262 - l.lng;
  return fix(Math.atan2(sin(dl) * cos(p2), cos(p1) * sin(p2) - sin(p1) * cos(p2) * cos(dl)) * deg, 360);
}
function vQibla() {
  const qb = qiblaBearing();
  frame(`<div style="text-align:center"><h2 style="justify-content:center">اتجاه القبلة من ${esc(S.loc.name)}</h2><div class="ttl" style="font-size:50px"><span dir="ltr" style="unicode-bidi:isolate">${n(Math.round(qb))}°</span></div><div class="mut">من الشمال مع عقارب الساعة</div>
 <svg class="compass" viewBox="-150 -150 300 300"><circle r="146" fill="#fcf8f0" stroke="#c79a4b" stroke-width="2.5"/><circle r="138" fill="none" stroke="#c79a4b" stroke-width="1"/><g id="dial">
 ${[...Array(72)].map((_, i) => `<line y1="-138" y2="${i % 9 === 0 ? -120 : i % 3 === 0 ? -127 : -131}" stroke="#a97c30" stroke-width="${i % 9 === 0 ? 2.4 : 1}" transform="rotate(${i * 5})"/>`).join("")}
 <path d="${starPath(100, 38, 8)}" fill="#c79a4b" fill-opacity=".2" stroke="#a97c30" stroke-width="1.4"/>
 <text y="-100" text-anchor="middle" font-size="22" font-weight="800" fill="#4c3423" font-family="NurKufi,sans-serif">ش</text>
 <text y="108" text-anchor="middle" font-size="18" fill="#8a7660" font-family="NurKufi,sans-serif">ج</text>
 <text x="104" y="6" text-anchor="middle" font-size="18" fill="#8a7660" font-family="NurKufi,sans-serif">ق</text>
 <text x="-104" y="6" text-anchor="middle" font-size="18" fill="#8a7660" font-family="NurKufi,sans-serif">غ</text>
 <g transform="rotate(${qb})"><path d="M0 -92 L-11 -20 L0 -30 L11 -20Z" fill="#1f6b4a"/><path d="M0 40 L-8 -20 L0 -12 L8 -20Z" fill="#4c3423" opacity=".35"/><rect x="-9" y="-116" width="18" height="18" rx="2" fill="#4c3423"/><rect x="-9" y="-111" width="18" height="3" fill="#f0c874"/></g></g>
 <circle r="7" fill="#4c3423"/><circle r="3" fill="#f0c874"/></svg>
 <div id="cs" class="mut" style="min-height:28px">السهم الأخضر ناحية الكعبة. على الموبايل شغّل البوصلة عشان تتحرك مع اتجاهك.</div>
 <button class="btn fill" id="on" style="margin-top:12px">شغّل البوصلة</button></div>`);
  $("#on").onclick = async () => {
    try {
      if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== "granted") {
          $("#cs").textContent = "محتاج تسمح بالوصول للحساسات.";
          return;
        }
      }
    } catch (e) {}
    let got = false;
    const h = (e) => {
      let hd = null;
      if (typeof e.webkitCompassHeading === "number") hd = e.webkitCompassHeading;
      else if (e.alpha != null && (e.absolute || e.type === "deviceorientationabsolute")) hd = 360 - e.alpha;
      if (hd == null) return;
      got = true;
      const d = $("#dial");
      if (!d) {
        window.removeEventListener("deviceorientation", h, true);
        window.removeEventListener("deviceorientationabsolute", h, true);
        return;
      }
      d.setAttribute("transform", "rotate(" + -hd + ")");
      const diff = Math.abs(fix(qb - hd + 180, 360) - 180);
      $("#cs").textContent = diff < 6 ? "أنت في اتجاه القبلة" : "لف لحد ما الكعبة تبقى لفوق";
    };
    window.addEventListener("deviceorientationabsolute", h, true);
    window.addEventListener("deviceorientation", h, true);
    setTimeout(() => {
      if (!got && $("#cs"))
        $("#cs").textContent =
          "الجهاز ده مفيهوش بوصلة أو المتصفح مانعها. استخدم الزاوية فوق مع بوصلة الموبايل.";
    }, 2500);
    $("#on").remove();
  };
}

// ----- More
function vMore() {
  if (sub)
    return { names: vNames, duas: vDuas, cal: vCal, zakat: vZakat, set: vSet, kh: vKh, qada: vQada }[sub]();
  frame(
    `<div style="margin-top:14px">${[
      ["names", "أسماء الله الحسنى", "٩٩ اسم، واسم لكل يوم"],
      ["duas", "أدعية من القرآن", n(DUAS.length) + " دعاء"],
      ["kh", "خطة الختمة", "اختم القرآن في المدة اللي تناسبك"],
      ["qada", "عدّاد القضاء", "صلوات فاتتك وبتقضيها"],
      ["cal", "التقويم والمناسبات", "رمضان والأعياد"],
      ["zakat", "حاسبة الزكاة", "النصاب والمقدار"],
      ["set", "الإعدادات", "المدينة وطريقة الحساب"],
    ]
      .map(
        ([k, t, m]) =>
          `<button class="card tile2" data-m="${k}">${medal("")}<span><b class="k" style="font-weight:800;font-size:16px">${t}</b><div class="mut" style="font-size:13px;line-height:1.4">${m}</div></span></button>`,
      )
      .join("")}</div>`,
  );
  root.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => go("more", b.dataset.m)));
}
const back = () => {
  $("#bk").onclick = () => go("more");
};
const BK = `<button class="back" id="bk">${IC.back} المزيد</button>`;
function vNames() {
  const td = Math.floor(Date.now() / 864e5) % 99;
  frame(
    `${BK}<div class="ttl">أسماء الله الحسنى</div><div class="mut" style="margin:0 4px 14px">الاسم الأخضر هو اسم اليوم. احفظ اسم كل يوم.</div><div class="nm99">${NAMES.map((x, i) => `<div class="${i === td ? "today" : ""}"><small>${n(i + 1)}</small>${x}</div>`).join("")}</div>`,
  );
  back();
}
function vDuas() {
  frame(
    `${BK}<div class="ttl">أدعية من القرآن</div>${DUAS.map((d) => `<div class="card zk"><div class="ar">${d[0]}</div><div class="mt"><span>${d[1]}</span></div></div>`).join("")}`,
  );
  back();
}
function vCal() {
  const up = upcoming();
  frame(`${BK}<div class="ttl">التقويم</div><div class="mut" style="margin:0 4px">${hijriStr(new Date())}</div><h2>المناسبات القادمة</h2><div class="card">${up.map((e) => `<div class="ev"><b>${e.name}</b><span>${e.days === 0 ? "النهارده" : "بعد " + n(e.days) + " يوم"} · ${n(e.date.getDate())} ${GM[e.date.getMonth()]}</span></div>`).join("")}</div>
 <div class="foot">التاريخ الهجري محسوب بتقويم أم القرى. في مصر ممكن يختلف يوم عن إعلان دار الإفتاء، وتقدر تعدّله من الإعدادات.</div>`);
  back();
}
function vZakat() {
  frame(`${BK}<div class="ttl">حاسبة الزكاة</div><div class="mut" style="margin:0 4px">زكاة المال ٢٫٥٪ لو بلغ النصاب وحال عليه الحول.</div>
 <label>سعر جرام الذهب عيار ٢١ بالجنيه</label><input type="number" id="g" inputmode="decimal">
 <label>إجمالي ما تملكه من نقد وذهب وفضة وأسهم للتجارة</label><input type="number" id="m" inputmode="decimal">
 <label>الديون المستحقة عليك الآن</label><input type="number" id="d" inputmode="decimal">
 <div class="card res" id="r" style="display:none"></div><div class="foot">النصاب = ما يعادل ٨٥ جرام ذهب عيار ٢٤، يعني حوالي ٩٧ جرام عيار ٢١. اكتب السعر الحالي من محل الصاغة.</div>`);
  back();
  const calc = () => {
    const g = +$("#g").value,
      m = +$("#m").value,
      d = +$("#d").value || 0,
      r = $("#r");
    if (!g || !m) {
      r.style.display = "none";
      return;
    }
    const nisab = g * 85 * (24 / 21),
      net = m - d;
    r.style.display = "block";
    r.innerHTML =
      net >= nisab
        ? `<div class="mut">الزكاة المستحقة</div><b>${n(Math.round(net * 0.025).toLocaleString("en"))} جنيه</b><div class="mut" style="font-size:14px">النصاب ${n(Math.round(nisab).toLocaleString("en"))} جنيه</div>`
        : `مالك بعد الدين أقل من النصاب (${n(Math.round(nisab).toLocaleString("en"))} جنيه)، فمفيش زكاة عليك حاليًا.`;
  };
  ["g", "m", "d"].forEach((i) => ($("#" + i).oninput = calc));
}

function vKh() {
  const q = khatmaToday();
  frame(`${BK}<div class="ttl">خطة الختمة</div>
 ${q ? `<div class="card khc"><div class="rg">اليوم ${n(q.di + 1)} من ${n(q.days)}</div><div class="kbar"><i style="width:${q.pct}%"></i></div><div class="mut" style="font-size:14px">${n(q.pct)}٪ · ${n(q.done.length)} يوم خلصتهم</div></div>` : ""}
 <label>تخلّص القرآن في كام يوم؟</label>
 <div class="bms">${[
   [30, "٣٠ يوم"],
   [60, "٦٠ يوم"],
   [90, "٩٠ يوم"],
   [180, "٦ شهور"],
   [365, "سنة"],
 ]
   .map(([d, l]) => `<button class="chip ${(q ? q.days === d : d === 30) ? "on" : ""}" data-d="${d}">${l}</button>`)
   .join("")}</div>
 <div class="foot">هنقسم القرآن (${n(TOTAL_AYAT)} آية) على الأيام بالتساوي، وهتلاقي ورد كل يوم على الصفحة الرئيسية. لو فاتك يوم مفيش مشكلة، الورد بيتحدد بالتاريخ فتقدر تعوّضه.</div>
 ${q ? '<div style="margin-top:18px"><button class="btn sm" id="khx">إلغاء الخطة</button></div>' : ""}`);
  back();
  root.querySelectorAll("[data-d]").forEach(
    (b) =>
      (b.onclick = () => {
        store.set("kh", { days: +b.dataset.d, start: new Date().toISOString(), done: [] });
        toast("اتبدأت الخطة");
        vKh();
      }),
  );
  if ($("#khx"))
    $("#khx").onclick = () => {
      store.set("kh", null);
      vKh();
    };
}
const QP = [
  ["fajr", "الفجر"],
  ["dhuhr", "الظهر"],
  ["asr", "العصر"],
  ["maghrib", "المغرب"],
  ["isha", "العشاء"],
];
function vQada() {
  const q = store.get("qada", {});
  frame(`${BK}<div class="ttl">عدّاد القضاء</div><div class="mut" style="font-size:14px;margin-bottom:12px">اكتب عدد الصلوات اللي عليك، وكل ما تقضي صلاة دوس "قضيت". الأرقام بتتحفظ على جهازك بس.</div>
 <div class="card">${QP.map(([k, l]) => `<div class="prow"><span class="nmx">${l}</span><span style="flex:1"></span><button class="btn sm" data-q="${k}:-1" aria-label="قضيت ${l}">قضيت</button><b style="min-width:46px;text-align:center">${n(q[k] || 0)}</b><button class="btn sm" data-q="${k}:1" aria-label="زوّد ${l}">+</button></div>`).join("")}</div>
 <div class="foot">المجموع: ${n(QP.reduce((a, [k]) => a + (q[k] || 0), 0))} صلاة.</div>`);
  back();
  root.querySelectorAll("[data-q]").forEach(
    (b) =>
      (b.onclick = () => {
        const [k, d] = b.dataset.q.split(":"),
          o = store.get("qada", {});
        o[k] = Math.max(0, (o[k] || 0) + +d);
        store.set("qada", o);
        buzz();
        vQada();
      }),
  );
}
function vSet() {
  const L = S.loc;
  frame(`${BK}<div class="ttl">الإعدادات</div>
 <label>المدينة</label><select id="c">${CITIES.map((c, i) => `<option value="${i}" ${c[0] === L.name ? "selected" : ""}>${c[0]}</option>`).join("")}${CITIES.some((c) => c[0] === L.name) ? "" : `<option selected>${esc(L.name)}</option>`}</select>
 <div style="margin-top:12px"><button class="btn sm" id="gps">استخدم موقعي الحالي</button> <span class="mut" id="gs"></span></div>
 <label>طريقة الحساب</label><select id="m">${Object.entries(METHODS)
   .map(([k, v]) => `<option value="${k}" ${k === S.method ? "selected" : ""}>${v[0]}</option>`)
   .join("")}</select>
 <label>وقت العصر</label><select id="a"><option value="1" ${S.asr == 1 ? "selected" : ""}>الجمهور (ظل المثل)</option><option value="2" ${S.asr == 2 ? "selected" : ""}>الأحناف (ظل المثلين)</option></select>
 <label>القارئ</label><select id="rc">${RECS.map((r) => `<option value="${r[0]}" ${r[0] === store.get("rec", "ar.alafasy") ? "selected" : ""}>${r[2]}</option>`).join("")}</select>
 <label>تنبيه وقت الصلاة</label><div><button class="btn sm" id="al">${store.get("alert", false) ? "شغّال، دوس للإيقاف" : "فعّل التنبيه"}</button> <span class="mut" id="als"></span></div>
 <div class="mut" style="font-size:13px;margin-top:6px">التنبيه بيشتغل لما التطبيق يكون مفتوح (صفحة الويب مبتقدرش ترن وهي مقفولة).</div>
 <label>القرآن بدون نت</label><div><button class="btn sm" id="off">حمّل القرآن كله للجهاز</button> <span class="mut" id="os"></span></div>
 <label>تعديل التاريخ الهجري</label><select id="h">${[-1, 0, 1].map((v) => `<option value="${v}" ${S.adj === v ? "selected" : ""}>${v === 0 ? "من غير تعديل" : v > 0 ? "يوم زيادة" : "يوم نقص"}</option>`).join("")}</select>`);
  back();
  $("#c").onchange = (e) => {
    const c = CITIES[+e.target.value];
    store.set("loc", { name: c[0], lat: c[1], lng: c[2] });
  };
  $("#m").onchange = (e) => store.set("method", e.target.value);
  $("#a").onchange = (e) => store.set("asr", +e.target.value);
  $("#h").onchange = (e) => store.set("hadj", +e.target.value);
  $("#rc").onchange = (e) => store.set("rec", e.target.value);
  $("#al").onclick = async () => {
    if (store.get("alert", false)) {
      store.set("alert", false);
      vSet();
      return;
    }
    try {
      if ("Notification" in window && Notification.permission === "default")
        await Notification.requestPermission();
    } catch (e) {}
    store.set("alert", true);
    chime();
    vSet();
  };
  $("#off").onclick = async () => {
    const b = $("#off");
    b.disabled = true;
    let f = 0;
    for (let i = 1; i <= 114; i++) {
      $("#os").textContent = "جاري التحميل " + n(i) + " / " + n(114);
      try {
        await qfetch(i);
      } catch (e) {
        f++;
      }
    }
    $("#os").textContent = f
      ? "خلصت، بس " + n(f) + " سورة ماتحمّلتش. جرّب تاني"
      : "تمام، القرآن كله بقى على جهازك";
    b.disabled = false;
  };
  $("#gps").onclick = () => {
    if (!navigator.geolocation) {
      $("#gs").textContent = "المتصفح مش بيدعم تحديد الموقع";
      return;
    }
    $("#gs").textContent = "جاري التحديد…";
    navigator.geolocation.getCurrentPosition(
      (p) => {
        store.set("loc", { name: "موقعي الحالي", lat: p.coords.latitude, lng: p.coords.longitude });
        vSet();
      },
      () => {
        $("#gs").textContent = "ما قدرتش أحدد الموقع. اختار مدينتك من القايمة.";
      },
      { timeout: 10000 },
    );
  };
}

export function mount(el) {
  root = el;
  startAlerts();
  root.classList.add("nr");
  try {
    const h = (location.hash || "").slice(1).split("/");
    if (["home", "quran", "adhkar", "tasbih", "qibla", "more"].includes(h[0])) {
      view = h[0];
      if (h[1]) sub = isNaN(+h[1]) ? h[1] : +h[1];
    }
  } catch (e) {}
  render();
}
