// 나만의 플래너 위젯 (Scriptable 앱에 붙여 넣는 코드)
// 동기화 암호는 처음 실행할 때 입력하며, 이 코드가 아니라 아이폰의 키체인에 저장됩니다.
const SITE = "__SITE__";
const PASS = "namane-planner-key", MIN = 6e4, HR = 36e5;
const fm = FileManager.local(), CACHE = fm.joinPath(fm.libraryDirectory(), "namane-planner.json");
const ink = Color.dynamic(new Color("#241b28"), new Color("#f3edf5"));
const dim = Color.dynamic(new Color("#6b6070"), new Color("#a99fae"));
const paper = Color.dynamic(new Color("#ffffff"), new Color("#1c1a1f"));

/* 데이터 */
async function load() {
  let why = "";
  try {
    if (!Keychain.contains(PASS)) throw new Error("앱에서 먼저 실행해 주십시오");
    const r = new Request(SITE + "/api/device");
    r.headers = { authorization: "Bearer " + encodeURIComponent(Keychain.get(PASS)) };
    r.timeoutInterval = 15;
    const d = await r.loadJSON(), code = r.response.statusCode;
    if (code === 200) { fm.writeString(CACHE, JSON.stringify(d)); return { d, fresh: true }; }
    why = code === 401 ? "동기화 암호가 맞지 않습니다" : d.error === "neis" ? "나이스가 응답하지 않습니다" : "서버 오류 " + code;
  } catch (e) { why = why || e.message; }
  if (fm.fileExists(CACHE)) return { d: JSON.parse(fm.readString(CACHE)), why };
  return { why };
}
const pad = (n) => String(n).padStart(2, "0");
const key = (t) => { const x = new Date(t); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); };
const hm = (t) => { const x = new Date(t); return pad(x.getHours()) + ":" + pad(x.getMinutes()); };
const dur = (ms) => { const m = Math.floor(ms / MIN), h = Math.floor(m / 60); return h ? h + "시간" + (m % 60 ? " " + (m % 60) + "분" : "") : m + "분"; };
const days = (q) => Math.round((new Date(q + "T00:00:00") - new Date(key(Date.now()) + "T00:00:00")) / 864e5);
const name = (c) => (c.p ? c.p + "교시 " : "") + c.t;

/* 지금 상태: 제목, 남은 시간의 목표 시각, 다음 일과 */
function state(d, now) {
  const day = d.days.find((x) => x.q === key(now));
  if (!day) return { h: "새로 받는 중", s: "인터넷 연결을 확인해 주십시오", list: [], day: { meals: [], events: [] } };
  const L = day.list, cur = L.find((c) => c.s <= now && now < c.e), nx = L.find((c) => c.s > now), pv = L.filter((c) => c.e <= now).pop();
  const next = nx ? hm(nx.s) + " " + name(nx) : "", base = { day, list: L, next };
  if (cur) return { ...base, h: name(cur), s: (cur.yj ? "야자" : "수업") + " 종료까지", to: cur.e, c: cur.c };
  if (nx) {
    const gap = pv ? (nx.s - pv.e) / MIN : 0;
    const h = !pv ? (nx.yj ? "야자 시작 전" : "수업 시작 전") : nx.yj ? (pv.yj ? "야자 쉬는 시간" : "야자 시작 전") : gap >= 30 ? "점심시간" : "쉬는 시간";
    return { ...base, h, s: (nx.yj ? "야자" : "수업") + " 시작까지", to: nx.s };
  }
  for (const x of d.days) if (x.q > day.q && x.list.length) {
    const n = days(x.q);
    return { ...base, h: L.length ? "일과 끝" : "수업 없음", s: day.off || "오늘 공부 " + dur(d.study), next: (n === 1 ? "내일 " : n + "일 뒤 ") + hm(x.list[0].s) + " " + name(x.list[0]) };
  }
  return { ...base, h: L.length ? "일과 끝" : "수업 없음", s: day.off || "오늘 공부 " + dur(d.study) };
}

/* 그리기 */
function txt(box, s, size, o = {}) {
  const t = box.addText(String(s));
  t.font = o.bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = o.color || ink; t.lineLimit = o.lines || 1; t.minimumScaleFactor = o.min || 0.75;
  return t;
}
function timer(box, to, size, color) {
  const t = box.addDate(new Date(to));
  t.applyTimerStyle(); t.font = Font.boldMonospacedSystemFont(size); t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  if (color) t.textColor = color;
}
function row(box, color, left, right, bold) {
  const r = box.addStack(); r.centerAlignContent(); r.spacing = 5;
  const bar = r.addStack(); bar.size = new Size(4, 13); bar.cornerRadius = 2; bar.backgroundColor = color ? new Color(color) : dim;
  txt(r, left, 12, { bold }); r.addSpacer();
  if (right) txt(r, right, 11, { color: dim });
}
function nowBox(box, d, S, why) {
  const top = box.addStack(); top.centerAlignContent(); top.spacing = 5;
  if (S.c) { const b = top.addStack(); b.size = new Size(5, 17); b.cornerRadius = 2.5; b.backgroundColor = new Color(S.c); }
  txt(top, S.h, 16, { bold: true });
  box.addSpacer(4); txt(box, S.s, 11, { color: dim });
  if (S.to) timer(box, S.to, 26, ink);
  box.addSpacer();
  if (S.next) { txt(box, "다음", 10, { color: dim }); txt(box, S.next, 12, { lines: 2 }); }
  const dd = d.tasks.find((t) => t.dday), n = dd && days(dd.date);
  if (dd) txt(box, dd.title + (n > 0 ? " D-" + n : " D-DAY"), 11, { color: dim });
  if (why) txt(box, "저장된 내용 " + hm(d.at), 9, { color: dim });
}
function tasksBox(box, d, max) {
  txt(box, "할 일", 12, { bold: true }); box.addSpacer(5);
  if (!d.tasks.length) return txt(box, "남은 할 일이 없습니다", 12, { color: dim });
  d.tasks.slice(0, max).forEach((t, i) => {
    const n = days(t.date);
    if (i) box.addSpacer(5);
    row(box, t.c, t.title, n <= 0 ? t.time || "오늘" : n === 1 ? "내일" : +t.date.slice(5, 7) + "/" + +t.date.slice(8));
  });
}
function mealBox(box, S, lines) {
  const M = S.day.meals, h = new Date().getHours(), m = M.find((x) => x.t === (h < 9 ? "조식" : h < 14 ? "중식" : "석식")) || M.find((x) => x.t === "중식") || M[0];
  txt(box, m ? m.t : "급식", 12, { bold: true }); box.addSpacer(4);
  txt(box, m ? m.menu.join(", ") : "오늘은 급식 정보가 없습니다", 12, { lines, color: m ? ink : dim, min: 0.8 });
}
function listBox(box, S, now, max) {
  txt(box, "오늘 시간표", 12, { bold: true }); box.addSpacer(5);
  if (!S.list.length) return txt(box, S.day.off || "수업이 없습니다", 12, { color: dim });
  const from = Math.max(0, Math.min(S.list.findIndex((c) => c.e > now) < 0 ? S.list.length : S.list.findIndex((c) => c.e > now) - 1, S.list.length - max));
  S.list.slice(from, from + max).forEach((c, i) => { if (i) box.addSpacer(5); row(box, c.c, name(c), hm(c.s), c.s <= now && now < c.e); });
}
function col(box, w) { const c = box.addStack(); c.layoutVertically(); if (w) c.size = new Size(w, 0); return c; }

function build(res, family, param) {
  const w = new ListWidget(), now = Date.now(), d = res.d;
  w.url = SITE; w.backgroundColor = paper;
  if (!d) { txt(w, "플래너", 14, { bold: true }); txt(w, res.why, 12, { color: dim, lines: 4 }); w.refreshAfterDate = new Date(now + 15 * MIN); return w; }
  const S = state(d, now), next = [now + 30 * MIN, S.to ? S.to + 1000 : Infinity, +new Date(key(now) + "T00:00:05") + 24 * HR];
  w.refreshAfterDate = new Date(Math.min(...next));
  if (family === "accessoryInline") { txt(w, S.to ? S.h + " · " + hm(S.to) + (S.c ? "까지" : " 시작") : S.h, 12); return w; }
  if (family === "accessoryCircular") { w.addAccessoryWidgetBackground = true; const t = txt(w, S.h, 11, { bold: true, min: 0.5 }); t.centerAlignText(); if (S.to) { const u = txt(w, "~" + hm(S.to), 11, { min: 0.5 }); u.centerAlignText(); } return w; }
  if (family === "accessoryRectangular") { txt(w, S.h, 14, { bold: true }); if (S.to) timer(w, S.to, 15); else txt(w, S.s, 12); if (S.next) txt(w, S.next, 12); return w; }
  w.setPadding(14, 14, 12, 14);
  if (family === "small") { nowBox(w, d, S, !res.fresh); return w; }
  const big = family !== "medium", top = w.addStack(), a = col(top, 122);
  top.spacing = 14;
  nowBox(a, d, S, !res.fresh);
  const b = col(top), kind = param || "할 일";
  if (big || kind === "시간표") listBox(b, S, now, big ? 8 : 5); else if (kind === "급식") mealBox(b, S, 7); else tasksBox(b, d, 5);
  b.addSpacer();
  if (big) { w.addSpacer(12); const bot = w.addStack(); bot.spacing = 14; const m = col(bot, 122); mealBox(m, S, 8); m.addSpacer(); const t = col(bot); tasksBox(t, d, 6); t.addSpacer(); w.addSpacer(); }
  return w;
}

/* 알림: 앞으로 사흘 치를 아이폰에 미리 맡겨 두므로 그 뒤에는 인터넷이 없어도 울린다 */
async function remind(d) {
  const L = d.alarms.filter((x) => x.how === "n" && x.at > Date.now()).slice(0, 45);
  const want = new Set(L.map((x) => "planner-" + x.id)), old = (await Notification.allPending()).map((n) => n.identifier).filter((i) => i.startsWith("planner-") && !want.has(i));
  if (old.length) await Notification.removePending(old);
  for (const x of L) {
    const n = new Notification();
    n.identifier = "planner-" + x.id; n.threadIdentifier = "planner"; n.title = x.text; n.body = "나만의 플래너"; n.sound = "default"; n.openURL = SITE;
    n.setTriggerDate(new Date(x.at));
    await n.schedule();
  }
  return L;
}
async function askKey() {
  const a = new Alert(); a.title = "동기화 암호"; a.message = "플래너 설정에 넣은 것과 같은 암호를 입력해 주십시오.";
  a.addSecureTextField("동기화 암호"); a.addAction("저장"); a.addCancelAction("취소");
  if ((await a.presentAlert()) === 0 && a.textFieldValue(0).trim()) Keychain.set(PASS, a.textFieldValue(0).trim());
}
async function say(title, message) { const a = new Alert(); a.title = title; a.message = message; a.addAction("확인"); await a.presentAlert(); }

/* 실행 */
const input = String(args.shortcutParameter || "").trim();
if (config.runsInWidget) {
  const res = await load();
  if (res.fresh) try { await remind(res.d); } catch (e) { console.error(e); }
  Script.setWidget(build(res, config.widgetFamily, String(args.widgetParameter || "").trim()));
} else if (input) { // 단축어: 오늘 남은 '시계 알람' 시각을 목록으로 돌려준다
  const res = await load();
  if (!res.fresh) throw new Error(res.why);
  const today = key(Date.now());
  Script.setShortcutOutput([...new Set(res.d.alarms.filter((x) => x.how === "a" && x.q === today && x.at > Date.now()).map((x) => x.hm))]);
} else {
  if (!Keychain.contains(PASS)) await askKey();
  const m = new Alert(); m.title = "나만의 플래너";
  for (const t of ["작은 위젯 미리보기", "중간 위젯 미리보기", "큰 위젯 미리보기", "알림 예약", "동기화 암호 다시 입력"]) m.addAction(t);
  m.addCancelAction("닫기");
  const i = await m.presentSheet();
  if (i === 4) await askKey();
  if (i >= 0) {
    const res = await load();
    if (!res.fresh) await say("새 내용을 받지 못했습니다", res.why);
    if (i < 3) { const w = build(res, ["small", "medium", "large"][i], ""); await [() => w.presentSmall(), () => w.presentMedium(), () => w.presentLarge()][i](); }
    else if (res.fresh) { const L = await remind(res.d); await say("연결되었습니다", L.length ? `알림 ${L.length}개를 예약했습니다.\n처음 알림: ${L[0].q.slice(5).replace("-", "/")} ${L[0].hm} ${L[0].text}` : "예약할 알림이 없습니다. 플래너의 '위젯과 알림'에서 알림 시각을 정해 주십시오."); }
  }
}
Script.complete();
