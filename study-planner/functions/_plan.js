// 위젯과 알람에 보낼 내용을 계산한다.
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
const m2t = (m) => p2(Math.floor(m / 60) % 24) + ":" + p2(m % 60);
const norm = (x) => String(x || "").toLowerCase().replace(/\s+/g, "");
const clean = (n) => n.replace(/\[[^\]]*\]/g, "").replace(/^[\s*·-]+/, "").trim();
const srt = (l) => l.sort((a, b) => a.s - b.s);

export function plan({ items, days, rows, events, meals, now, count = 3 }) {
  const ofKind = (k) => Object.keys(items).filter((i) => items[i].k === k).map((id) => ({ id, ...items[id] }));
  const T = items.ttcfg, ds = items.settings?.ds ?? 5;
  const subs = ofKind("sub").filter((s) => !s.hidden).sort((a, b) => a.o - b.o);
  const words = (s) => [s.name, ...String(s.alias || "").split(",")].map(norm);
  const pick = (t, ok) => { let best = "", len = 0; for (const s of subs) for (const w of words(s)) if (w && w.length > len && ok(t, w)) { best = s.id; len = w.length; } return best; };
  const detect = (n) => pick(norm(n).replaceAll("수학여행", ""), (t, w) => t.includes(w));
  const exact = (n) => pick(norm(n), (t, w) => t.startsWith(w) && /^[ⅰ-ⅻ0-9ivxa-e()·.-]*$/.test(t.slice(w.length)));
  const hue = (id) => {
    const s = items[id];
    if (s?.k !== "sub") return GRAY;
    if (s.pc || !COLORS.includes(s.c)) return s.c;
    for (const i in items) if (i !== id && items[i].k === "sub" && Math.abs(items[i].o - s.o) === 1) return GRAY;
    return s.c;
  };
  const perAt = (p) => (p < T.lp ? t2m(T.s0) + (p - 1) * (T.len + T.br) : t2m(T.ls) + (p - T.lp) * (T.len + T.br));
  const perOf = (m) => { if (T) for (let p = 1; p < 13; p++) if (perAt(p) === m) return p; return 0; };
  const ttl = (c) => c.name || items[c.sub]?.name || "과목 없음";
  const csub = (c) => (c.yj || c.man ? c.sub : c.n ? exact(c.n) : c.name && c.sub && perOf(c.s) ? exact(c.name) : c.sub);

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
    const base = ofKind("cls").filter((c) => c.day === wdi(q));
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
      out.push(hit || L.length > 1 ? b : { ...b, n: L[0], man: 0, name: L[0], sub: exact(L[0]) });
    }
    for (const p in by) if (!used[p] && by[p].size === 1) { const n = [...by[p]][0], s = perAt(+p); out.push({ n, name: n, sub: exact(n), s, e: s + T.len, p: +p }); }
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
  const tasks = ofKind("task").filter((t) => !t.done && t.date >= today)
    .sort((x, y) => x.date.localeCompare(y.date) || (x.time || "99").localeCompare(y.time || "99")).slice(0, 12)
    .map((t) => { const u = t.sub === "none" ? "" : t.sub || detect(t.title); return { title: t.title, date: t.date, time: t.time || "", dday: t.dday ? 1 : 0, c: u ? hue(u) : "" }; });
  let study = 0;
  for (const d in days) for (const x of Object.values(days[d])) {
    if (!x || x.del) continue;
    if (x.tot > 0) { if (d === today) study += Math.min(x.tot, DAY); } else study += Math.max(0, Math.min(b, x.e) - Math.max(a, x.s)) || 0;
  }
  return { at: now, today, days: D, tasks, study, alarms: alarms(items.alm, D, now) };
}

// 설정값: 'n' 알림, 'a' 시계 알람, '' 끔
function alarms(A, D, now) {
  if (!A) return [];
  const out = [], add = (kind, at, text) => { if (A[kind] && at > now) out.push({ at, how: A[kind], text, id: kind + at }); };
  const lead = (+A.lead || 0) * MIN, soon = lead ? A.lead + "분 뒤 " : "";
  for (const d of D) {
    d.list.forEach((c, i) => {
      const nx = d.list[i + 1], name = (c.p ? c.p + "교시 " : "") + c.t, gap = nx ? (nx.s - c.e) / MIN : 0;
      add(c.yj ? "ys" : "cs", c.s - lead, soon + name + " 시작");
      if (nx && gap <= 0) return;
      const mins = gap >= 60 ? Math.floor(gap / 60) + "시간" + (gap % 60 ? " " + (gap % 60) + "분" : "") : gap + "분";
      if (c.yj) add("ye", c.e, nx?.yj ? `쉬는 시간입니다 (${mins})` : "야자가 끝났습니다");
      else add("ce", c.e, !nx ? "수업이 모두 끝났습니다" : nx.yj ? "수업이 끝났습니다" : gap >= 30 ? `점심시간입니다 (${mins})` : `쉬는 시간입니다 (${mins})`);
    });
    if ((A.sd || []).includes(wdi(d.q))) for (const t of [A.s1, A.s2, A.s3]) if (t) add("st", t0(d.q) + t2m(t) * MIN, "공부할 시간입니다");
  }
  return out.sort((x, y) => x.at - y.at).map((x) => ({ ...x, q: keyOf(x.at), hm: m2t(Math.floor((x.at + KST) / MIN) % 1440) }));
}
