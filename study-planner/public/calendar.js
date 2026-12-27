// 나만의 플래너 캘린더 위젯 (Scriptable 앱에 붙여 넣는 코드)
// 동기화 암호는 처음 실행할 때 입력하며, 이 코드가 아니라 아이폰의 키체인에 저장됩니다.
const SITE = "__SITE__";
const PASS = "namane-planner-key", MIN = 6e4, WD = ["일", "월", "화", "수", "목", "금", "토"];
const fm = FileManager.local(), CACHE = fm.joinPath(fm.libraryDirectory(), "namane-calendar.json");
const two = (a, b) => Color.dynamic(new Color(a), new Color(b));
const ink = two("#241b28", "#f3edf5"), dim = two("#6b6070", "#a99fae"), paper = two("#ffffff", "#1c1a1f"), red = two("#c0392b", "#ff8f85"), on = two("#ffffff", "#1c1a1f");
const MOCK = "#a11d56", PLAIN = "#857a8a";

async function load() {
  let why = "";
  try {
    if (!Keychain.contains(PASS)) throw new Error("Scriptable에서 먼저 실행해 주십시오");
    const r = new Request(SITE + "/api/month");
    r.headers = { authorization: "Bearer " + encodeURIComponent(Keychain.get(PASS)) };
    r.timeoutInterval = 15;
    const d = await r.loadJSON(), code = r.response.statusCode;
    if (code === 200) { fm.writeString(CACHE, JSON.stringify(d)); return { d }; }
    why = code === 401 ? "동기화 암호가 맞지 않습니다" : "서버 오류 " + code;
  } catch (e) { why = why || e.message; }
  if (fm.fileExists(CACHE)) return { d: JSON.parse(fm.readString(CACHE)), why };
  return { why };
}
const pad = (n) => String(n).padStart(2, "0");
const key = (x) => x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
const gap = (q) => Math.round((new Date(q + "T00:00:00") - new Date(key(new Date()) + "T00:00:00")) / 864e5);
const tone = (e) => (e.mock ? MOCK : e.c || PLAIN);

/* 위젯의 실제 크기(pt). 화면마다 달라서 가장 가까운 작은 값을 쓴다: [작은 변, 중간 너비, 큰 높이, 아주 큰 너비] */
function sizes() {
  const s = Device.screenSize(), w = Math.min(s.width, s.height);
  if (Device.isPad()) return w >= 1024 ? [170, 378, 378, 795] : w >= 820 ? [155, 342, 342, 715] : w >= 810 ? [146, 320, 320, 669] : [141, 305, 305, 634];
  return w >= 428 ? [170, 364, 382] : w >= 402 && w < 414 ? [168, 360, 358] : w >= 414 ? [159, 348, 357] : w >= 390 ? [158, 338, 354] : w >= 375 && Math.max(s.width, s.height) > 700 ? [155, 329, 345] : [148, 321, 324];
}
function txt(box, s, size, o = {}) {
  const t = box.addText(String(s));
  t.font = o.bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = o.color || ink; t.lineLimit = 1; t.minimumScaleFactor = o.min || 0.8;
  return t;
}
function cell(row, w, h) { const c = row.addStack(); c.size = new Size(w, h); return c; }
// 크기를 정한 칸은 내용을 저절로 가운데에 둔다. 좁은 칸에 빈 간격을 넣으면 글자가 잘린다
function mid(c, draw) { c.centerAlignContent(); draw(c); }
function weeks(first) {
  const off = first.getDay(), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), out = [];
  for (let i = 0; i < off + n; i += 7) out.push(Array.from({ length: 7 }, (_, j) => (i + j >= off && i + j < off + n ? i + j - off + 1 : 0)));
  return out;
}
const dayColor = (j) => (j === 0 ? red : ink);

/* 날짜 아래에 일정 이름까지 쓰는 달력 */
function full(w, by, first, W, H, big) {
  const cw = W / 7, R = weeks(first), today = key(new Date()), f = big ? 10 : 8.5, ch = big ? 14 : 12;
  const head = w.addStack();
  WD.forEach((d, j) => mid(cell(head, cw, 14), (c) => txt(c, d, 9, { color: j === 0 ? red : dim })));
  const rh = Math.floor((H - 14) / R.length), max = Math.max(1, Math.floor((rh - 17) / (ch + 1)));
  for (const r of R) {
    const row = w.addStack();
    r.forEach((d, j) => {
      const c = cell(row, cw, rh); c.layoutVertically();
      if (!d) { c.addSpacer(); return; }
      const q = key(new Date(first.getFullYear(), first.getMonth(), d)), L = by[q] || [], now = q === today;
      const top = c.addStack(); top.size = new Size(cw, 16);
      mid(top, (t) => { const b = t.addStack(); b.size = new Size(20, 15); b.cornerRadius = 7.5; if (now) b.backgroundColor = ink; mid(b, (z) => txt(z, d, 10, { bold: now, color: now ? on : dayColor(j) })); });
      const show = L.length > max ? L.slice(0, max - 1) : L;
      for (const e of show) {
        const o = c.addStack(); o.size = new Size(cw, ch + 1); o.setPadding(0, 1, 1, 1);
        const chip = o.addStack(); chip.size = new Size(cw - 2, ch); chip.cornerRadius = 2.5; chip.backgroundColor = new Color(tone(e), e.mock ? 1 : 0.24); chip.setPadding(0, 2, 0, 1); chip.centerAlignContent();
        txt(chip, e.n, f, { min: 0.85, bold: !!e.mock, color: e.mock ? new Color("#ffffff") : ink });
      }
      if (show.length < L.length) mid(cell(c, cw, ch), (z) => txt(z, "+" + (L.length - show.length), 8.5, { color: dim }));
      c.addSpacer();
    });
  }
}
/* 일정이 있는 날을 색으로 칠한 작은 달력 */
function mini(box, by, first, W, H) {
  const cw = W / 7, R = weeks(first), today = key(new Date()), rh = Math.floor((H - 12) / R.length);
  const head = box.addStack();
  WD.forEach((d, j) => mid(cell(head, cw, 12), (c) => txt(c, d, 8, { color: j === 0 ? red : dim })));
  for (const r of R) {
    const row = box.addStack();
    r.forEach((d, j) => mid(cell(row, cw, rh), (c) => {
      if (!d) return c.addSpacer();
      const q = key(new Date(first.getFullYear(), first.getMonth(), d)), L = by[q] || [], now = q === today, s = Math.min(cw, rh) - 1, b = c.addStack();
      b.size = new Size(s, s); b.cornerRadius = now ? s / 2 : 4;
      if (now) b.backgroundColor = ink; else if (L.length) b.backgroundColor = new Color(tone(L[0]), L[0].mock ? 1 : 0.32);
      mid(b, (z) => txt(z, d, 9.5, { bold: now || !!L.length, min: 0.6, color: now ? on : L[0]?.mock ? new Color("#ffffff") : dayColor(j) }));
    }));
  }
}
function upcoming(box, list, n) {
  const L = list.filter((e) => gap(e.q) >= 0).slice(0, n);
  if (!L.length) return txt(box, "다가오는 일정이 없습니다", 11, { color: dim });
  L.forEach((e, i) => {
    if (i) box.addSpacer(5);
    const r = box.addStack(), g = gap(e.q); r.centerAlignContent(); r.spacing = 5;
    const bar = r.addStack(); bar.size = new Size(4, 13); bar.cornerRadius = 2; bar.backgroundColor = new Color(tone(e));
    txt(r, e.n, 12, { bold: !!e.mock }); r.addSpacer(); txt(r, g === 0 ? "오늘" : g === 1 ? "내일" : +e.q.slice(5, 7) + "/" + +e.q.slice(8), 11, { color: dim });
  });
}
/* 긴 위젯의 아래쪽: 오늘, 내일, 모레 일정 */
function three(w, by, W) {
  const n = new Date(), left = (box, wd, h, t, size, o) => { const c = cell(box, wd, h); c.centerAlignContent(); txt(c, t, size, o); c.addSpacer(); };
  ["오늘", "내일", "모레"].forEach((name, i) => {
    const x = new Date(n.getFullYear(), n.getMonth(), n.getDate() + i), L = by[key(x)] || [], more = L.length > 3;
    const line = w.addStack(); line.size = new Size(W, 1); line.backgroundColor = two("#e4dde6", "#3a353f");
    w.addSpacer(5);
    const r = w.addStack(); r.size = new Size(W, 46); r.topAlignContent();
    const a = r.addStack(); a.layoutVertically(); a.size = new Size(62, 46);
    left(a, 62, 17, name, 13, { bold: true }); left(a, 62, 14, x.getMonth() + 1 + "/" + x.getDate() + " " + WD[x.getDay()], 10.5, { color: dim }); a.addSpacer();
    const b = r.addStack(); b.layoutVertically(); b.size = new Size(W - 62, 46);
    if (!L.length) left(b, W - 62, 16, "일정이 없습니다", 12, { color: dim });
    (more ? L.slice(0, 2) : L).forEach((e) => {
      const o = b.addStack(); o.size = new Size(W - 62, 15); o.centerAlignContent(); o.spacing = 6;
      const bar = o.addStack(); bar.size = new Size(4, 12); bar.cornerRadius = 2; bar.backgroundColor = new Color(tone(e));
      txt(o, e.n, 12, { bold: !!e.mock }); o.addSpacer(); if (e.t) txt(o, e.t, 10.5, { color: dim });
    });
    if (more) left(b, W - 62, 14, "외 " + (L.length - 2) + "개", 10.5, { color: dim });
    b.addSpacer(); w.addSpacer(3);
  });
}
function build(res, family, param) {
  const w = new ListWidget(), n = new Date();
  w.backgroundColor = paper; w.url = SITE + "/#plan";
  w.refreshAfterDate = new Date(Math.min(+n + 30 * MIN, +new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5)));
  if (!res.d) { txt(w, "캘린더", 14, { bold: true }); const t = txt(w, res.why, 12, { color: dim }); t.lineLimit = 4; return w; }
  const first = new Date(n.getFullYear(), n.getMonth() + (param.replace(/\s/g, "") === "다음달" ? 1 : 0), 1), by = {}, [sm, mw, lh, xw] = sizes();
  for (const e of res.d.list) (by[e.q] ||= []).push(e);
  if (family === "accessoryRectangular" || family === "accessoryInline" || family === "accessoryCircular") {
    const e = res.d.list.find((e) => gap(e.q) >= 0), g = e && gap(e.q), dd = g ? "D-" + g : "오늘";
    if (family === "accessoryRectangular") { txt(w, "다음 일정", 11); txt(w, e ? e.n : "없음", 14, { bold: true }); if (e) txt(w, +e.q.slice(5, 7) + "월 " + +e.q.slice(8) + "일 · " + dd, 12); }
    else txt(w, !e ? "일정 없음" : family === "accessoryInline" ? dd + " " + e.n : dd, 12, { bold: true, min: 0.5 });
    return w;
  }
  const P = 12, m = first.getMonth() + 1;
  w.setPadding(P, P, P - 2, P);
  if (family === "small") { txt(w, m + "월", 12, { bold: true }); w.addSpacer(2); mini(w, by, first, sm - 2 * P, sm - 2 * P - 18); return w; }
  if (family === "medium") {
    const top = w.addStack(); top.spacing = 14;
    const a = top.addStack(); a.layoutVertically(); a.size = new Size(sm - 2 * P, 0); txt(a, m + "월", 12, { bold: true }); a.addSpacer(2); mini(a, by, first, sm - 2 * P, sm - 2 * P - 18);
    const b = top.addStack(); b.layoutVertically(); txt(b, "다가오는 일정", 12, { bold: true }); b.addSpacer(6); upcoming(b, res.d.list, 5); b.addSpacer();
    return w;
  }
  const xl = family === "extraLarge", W = (xl ? xw || mw : mw) - 2 * P, head = w.addStack(); head.centerAlignContent();
  txt(head, first.getFullYear() + "년 " + m + "월", 15, { bold: true }); head.addSpacer();
  const tall = family === "extraLargePortrait", dd = res.d.list.filter((e) => e.dday && gap(e.q) >= 0).slice(0, 2);
  txt(head, res.why ? "저장된 내용" : dd.map((e) => e.n + (gap(e.q) ? " D-" + gap(e.q) : " D-DAY")).join(" · "), 11, { color: dim, min: 0.6 });
  w.addSpacer(4);
  if (tall) { full(w, by, first, W, 2 * lh - sm - 2 * P - 26 - 172, false); w.addSpacer(); three(w, by, W); } // 긴 위젯 높이 = 작은 위젯 3개와 사이 간격 2개
  else { full(w, by, first, W, lh - 2 * P - 26, xl); w.addSpacer(); }
  return w;
}
async function askKey() {
  const a = new Alert(); a.title = "동기화 암호"; a.message = "플래너 설정에 넣은 것과 같은 암호를 입력해 주십시오.";
  a.addSecureTextField("동기화 암호"); a.addAction("저장"); a.addCancelAction("취소");
  if ((await a.presentAlert()) === 0 && a.textFieldValue(0).trim()) Keychain.set(PASS, a.textFieldValue(0).trim());
}

if (config.runsInWidget) Script.setWidget(build(await load(), config.widgetFamily, String(args.widgetParameter || "")));
else {
  if (!Keychain.contains(PASS)) await askKey();
  const m = new Alert(); m.title = "캘린더 위젯";
  for (const t of ["큰 위젯 미리보기", "중간 위젯 미리보기", "작은 위젯 미리보기", "동기화 암호 다시 입력"]) m.addAction(t);
  m.addCancelAction("닫기");
  const i = await m.presentSheet();
  if (i === 3) await askKey();
  if (i >= 0) {
    const res = await load();
    if (res.why) { const a = new Alert(); a.title = "새 내용을 받지 못했습니다"; a.message = res.why; a.addAction("확인"); await a.presentAlert(); }
    const k = i === 3 ? 0 : i, w = build(res, ["large", "medium", "small"][k], "");
    await [() => w.presentLarge(), () => w.presentMedium(), () => w.presentSmall()][k]();
  }
}
Script.complete();
