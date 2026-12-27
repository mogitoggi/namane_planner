// 위젯에 보낼 내용을 계산한다.
// 시간표와 과목 색 규칙은 public/index.html의 dayPlan, offDay, exact, hue와 같아야 한다. 한쪽을 고치면 다른 쪽도 고친다.
const MIN = 6e4, HR = 36e5, DAY = 864e5, KST = 9 * HR;
const COLORS = ["#b0245f", "#2f6fb5", "#2c8a6b", "#b9771f", "#7554b8", "#c2513c", "#338a9d", "#75822f"], GRAY = "#857a8a";
const p2 = (n) => String(n).padStart(2, "0");
export const keyOf = (ts) => new Date(ts + KST).toISOString().slice(0, 10); // 한국 날짜
export const t0 = (q) => Date.parse(q + "T00:00:00+09:00");
export const addD = (q, n) => keyOf(t0(q) + n * DAY);
export const ymd = (q) => q.replaceAll("-", "");
const wdi = (q) => (new Date(q + "T00:00:00Z").getUTCDay() + 6) % 7;
const t2m = (t) => { const [a, b] = t.split(":").map(Number); return a * 60 + b; };
const norm = (x) => String(x || "").toLowerCase().replace(/\s+/g, "");
const clean = (n) => n.replace(/\[[^\]]*\]/g, "").replace(/^[\s*·-]+/, "").trim();
const srt = (l) => l.sort((a, b) => a.s - b.s);

// 전국 모의고사 시행일. public/index.html의 MOCK과 같은 표다 [날짜, 고1·2, 고3]
export const MOCK = [["2026-03-24","3월 학력평가","3월 학력평가"],["2026-05-07","","5월 학력평가"],["2026-06-04","6월 학력평가","6월 모의평가"],["2026-07-08","","7월 학력평가"],["2026-09-02","9월 학력평가","9월 모의평가"],["2026-10-20","10월 학력평가","10월 학력평가"],["2026-11-19","","대학수학능력시험"],
 ["2027-03-24","3월 학력평가","3월 학력평가"],["2027-05-11","","5월 학력평가"],["2027-06-03","6월 학력평가","6월 모의평가"],["2027-07-08","","7월 학력평가"],["2027-08-25","8월 학력평가","8월 모의평가"],["2027-10-19","10월 학력평가","10월 학력평가"],["2027-11-18","","대학수학능력시험"]];

function kit(items) {
  const ofKind = (k) => Object.keys(items).filter((i) => items[i].k === k).map((id) => ({ id, ...items[id] }));
  const T = items.ttcfg;
  const subs = ofKind("sub").filter((s) => !s.hidden).sort((a, b) => a.o - b.o);
  const words = (s) => [s.name, ...String(s.alias || "").split(",")].map(norm);
  const pick = (t, ok, S = subs) => { let best = "", len = 0; for (const s of S) for (const w of words(s)) if (w && w.length > len && ok(t, w)) { best = s.id; len = w.length; } return best; };
  const detect = (n) => pick(norm(n).replaceAll("수학여행", ""), (t, w) => t.includes(w));
  const exact = (n, S) => pick(norm(n), (t, w) => t.startsWith(w) && /^[ⅰ-ⅻ0-9ivxa-e()·.-]*$/.test(t.slice(w.length)), S);
  const hue = (id) => {
    const s = items[id];
    if (s?.k !== "sub") return GRAY;
    if (s.pc || !COLORS.includes(s.c)) return s.c;
    for (const i in items) if (i !== id && items[i].k === "sub" && Math.abs(items[i].o - s.o) === 1) return GRAY;
    return s.c;
  };
  const perAt = (p, T = items.ttcfg) => (p < T.lp ? t2m(T.s0) + (p - 1) * (T.len + T.br) : t2m(T.ls) + (p - T.lp) * (T.len + T.br));
  const perOf = (m) => { if (T) for (let p = 1; p < 13; p++) if (perAt(p) === m) return p; return 0; };
  const ttl = (c) => c.name || items[c.sub]?.name || "과목 없음";
  const M = {};
  for (const c of ofKind("cls")) if (c.man && !c.yj && c.sub && (c.n || c.name)) M[norm(c.n || c.name)] = c.sub;
  for (const k in items.cmap?.m) if (items.cmap.m[k]) M[k] = items.cmap.m[k];
  for (const k in M) if (M[k] !== "-" && (items[M[k]]?.k !== "sub" || items[M[k]].hidden)) delete M[k];
  const head = (t, S) => { let best = "", len = 1; for (const s of S) { const w = norm(s.name); if (w.length > len && t.startsWith(w)) { best = s.id; len = w.length; } } return best; };
  const auto = (n) => {
    for (const S of [subs.filter((s) => hue(s.id) !== GRAY), subs])
      for (const t of new Set([norm(n), norm(n).replace(/^(공통|통합|심화|기초|기본|고급|실용|일반|융합)+/, "")])) { const x = t && (exact(t, S) || head(t, S)); if (x) return x; }
    return "";
  };
  const nsub = (n) => { const m = M[norm(n)]; return m === "-" ? "" : m && hue(m) !== GRAY ? m : auto(n) || m || ""; };
  const csub = (c) => { const n = c.n || c.name; return c.yj || !n || (!c.man && !c.n && c.sub && !perOf(c.s) && !M[norm(n)]) ? c.sub : nsub(n); };
  return { ofKind, T, detect, hue, perAt, perOf, ttl, csub, nsub, exact };
}

export function plan({ items, days, rows, events, meals, now, count = 3 }) {
  const { ofKind, T, detect, hue, perAt, perOf, ttl, csub, nsub, exact } = kit(items), ds = items.settings?.ds ?? 5;
  const offDay = (q) => {
    const x = events.find((e) => e.d === ymd(q) && (e.off || (/방학(?!식)/.test(e.n) && !/개학/.test(e.n))));
    if (x) return x.n;
    for (const e of events.filter((e) => e.d <= ymd(q)).sort((a, b) => b.d.localeCompare(a.d))) {
      if (/개학|시업|입학식/.test(e.n)) return "";
      if (/방학식|종업식/.test(e.n)) return e.d < ymd(q) ? "방학" : "";
    }
    return "";
  };
  const dayPlan = (q) => {
    const all = ofKind("cls").filter((c) => c.day === wdi(q)), V = ofKind("vac").find((v) => v.a <= q && q <= v.b);
    if (V) {
      const h = events.find((e) => e.d === ymd(q) && e.off && !/방학|휴업|재량|개학|졸업|종업/.test(e.n));
      return h ? { off: h.n, list: [] } : { off: "", list: srt(all.filter((c) => c.vac === V.id).map((c) => {
        if (!c.vp) return c;
        const v = { s0: "09:00", len: 50, br: 10, lp: 99, ls: "13:30", ...V }, s = perAt(c.vp, v); // 방학 수업의 교시 시각
        return { ...c, s, e: s + v.len, p: c.vp };
      })) };
    }
    const base = all.filter((c) => !c.vac);
    const R = T ? rows.filter((x) => x.d === ymd(q) && x.p > 0 && clean(x.n)) : [];
    if (!R.length) { const off = offDay(q); return off ? { off, list: [] } : { off: "", list: srt(base) }; }
    const by = {}, out = [], used = {};
    for (const x of R) (by[x.p] ||= new Set()).add(clean(x.n));
    for (const b of base) {
      const p = b.yj ? 0 : perOf(b.s), N = by[p];
      if (!p) { out.push(b); continue; }
      used[p] = 1;
      if (!N) { if (!b.n) out.push(b); continue; }
      const L = [...N], hit = L.some((n) => [b.n, ttl(b)].some((v) => v && norm(v) === norm(n)) || (!b.n && b.sub && exact(n) === b.sub));
      out.push(hit || L.length > 1 ? b : { ...b, n: L[0], man: 0, name: L[0], sub: nsub(L[0]) });
    }
    for (const p in by) if (!used[p] && by[p].size === 1) { const n = [...by[p]][0], s = perAt(+p); out.push({ n, name: n, sub: nsub(n), s, e: s + T.len, p: +p }); }
    return { off: "", list: srt(out) };
  };

  const q0 = keyOf(now);
  const D = Array.from({ length: count }, (_, i) => {
    const q = addD(q0, i), P = dayPlan(q);
    return {
      q, off: P.off,
      list: P.list.map((c) => ({ t: ttl(c), p: c.yj ? 0 : c.p || perOf(c.s), s: t0(q) + c.s * MIN, e: t0(q) + c.e * MIN, yj: c.yj ? 1 : 0, c: hue(csub(c)) })),
      meals: meals.filter((m) => m.d === ymd(q)).map((m) => ({ t: m.t, menu: m.menu })),
      events: [...new Set(events.filter((e) => e.d === ymd(q)).map((e) => e.n))],
    };
  });

  // 할 일과 D-day, 오늘 공부량은 앱처럼 '하루가 시작되는 시각'을 기준으로 한다
  const today = keyOf(now - ds * HR), a = t0(today) + ds * HR, b = a + DAY;
  const mocks = Object.entries(items.mdd?.m || {}).map(([date, title]) => ({ title, date, dday: 1, sub: "none" })); // D-day로 켠 모의고사
  const tasks = [...ofKind("task"), ...mocks, ...ofKind("exam").map((x) => ({ title: x.name, date: x.a, dday: 1, nh: x.nh, sub: "none" }))].filter((t) => t.date >= today)
    .sort((x, y) => x.date.localeCompare(y.date) || (x.time || "99").localeCompare(y.time || "99")).slice(0, 12)
    .map((t) => { const u = t.sub === "none" ? "" : t.sub || detect(t.title); return { title: t.title, date: t.date, time: t.time || "", dday: t.dday && !t.nh ? 1 : 0, c: u ? hue(u) : "" }; });
  let study = 0;
  for (const d in days) for (const x of Object.values(days[d])) {
    if (!x || x.del) continue;
    if (x.tot > 0) { if (d === today) study += Math.min(x.tot, DAY); } else study += Math.max(0, Math.min(b, x.e) - Math.max(a, x.s)) || 0;
  }
  return { at: now, today, days: D, tasks, study, alarms: [] }; // alarms: 예전 위젯 코드가 예약해 둔 알림을 스스로 지우도록 빈 목록을 보낸다
}

// 캘린더 위젯: 기간 안의 내 일정과 모의고사. events는 나이스 학사일정(없으면 빈 목록)
export function agenda({ items, events, from, to }) {
  const { ofKind, T, detect, hue } = kit(items), out = [];
  for (const t of ofKind("task")) if (t.date >= from && t.date <= to) {
    const u = t.sub === "none" ? "" : t.sub || detect(t.title);
    out.push({ q: t.date, n: t.title, t: t.time || "", c: u ? hue(u) : "", dday: t.dday && !t.nh ? 1 : 0 });
  }
  for (const x of ofKind("exam")) for (let q = x.a < from ? from : x.a, i = 0; q <= x.b && q <= to && i < 31; q = addD(q, 1), i++) out.push({ q, n: x.name, mock: 1, dday: q === x.a && !x.nh ? 1 : 0 }); // 성적 탭의 시험
  const real = new Set();
  for (const e of events) if (/모의고사|모의평가|학력평가|수학능력시험/.test(e.n)) {
    const q = e.d.slice(0, 4) + "-" + e.d.slice(4, 6) + "-" + e.d.slice(6);
    if (q >= from && q <= to && !out.some((x) => x.mock && x.q === q && x.n === e.n)) { out.push({ q, n: e.n, mock: 1, dday: items.mdd?.m?.[q] ? 1 : 0 }); real.add(q); }
  }
  if (!items.settings?.school?.n?.includes("중학교")) for (const [q, a, b] of MOCK) {
    if (q < from || q > to || real.has(q)) continue;
    const year = +q.slice(0, 4) - (q.slice(5, 7) < "03" ? 1 : 0), g = T ? T.g + year - (T.y || 2026) : 0;
    const n = g === 1 || g === 2 ? a : g === 3 ? b : a === b ? a : [a && "고1·2 " + a, "고3 " + b].filter(Boolean).join(", ");
    if (n) out.push({ q, n, mock: 1, dday: items.mdd?.m?.[q] ? 1 : 0 });
  }
  return out.sort((x, y) => x.q.localeCompare(y.q) || (y.mock || 0) - (x.mock || 0) || (x.t || "99").localeCompare(y.t || "99"));
}
