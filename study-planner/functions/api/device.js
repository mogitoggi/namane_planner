// 아이폰 위젯과 단축어가 읽는 주소. 앱의 기록을 읽기만 하고 고치지 않는다.
import { json, authorized, neis, timetable, schoolEvent } from "../_lib.js";
import { plan, keyOf, addD, ymd } from "../_plan.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB || !env.SYNC_KEY) return json({ error: "setup" }, 500);
  if (!(await authorized(request, env))) return json({ error: "auth" }, 401);
  const now = Date.now(), q = keyOf(now), items = {}, days = {};
  const { results } = await env.DB.prepare("SELECT k, v FROM records WHERE v IS NOT NULL AND (k LIKE 'items/%' OR k LIKE ?1 OR k LIKE ?2)")
    .bind("days/" + q + "/%", "days/" + addD(q, -1) + "/%").all();
  for (const r of results) {
    const [t, a, b] = r.k.split("/");
    if (t === "items") items[a] = JSON.parse(r.v); else (days[a] ||= {})[b] = JSON.parse(r.v);
  }

  const S = items.settings?.school, T = items.ttcfg, from = ymd(q), to = ymd(addD(q, 2));
  let rows = [], events = [], meals = [];
  if (S && env.NEIS_KEY) {
    const code = { ATPT_OFCDC_SC_CODE: S.o, SD_SCHUL_CODE: S.c };
    try {
      [rows, events, meals] = await Promise.all([
        T ? timetable(env, code, T.g, T.c, from, to) : [],
        neis(env, "SchoolSchedule", { ...code, AA_FROM_YMD: ymd(addD(q, -75)), AA_TO_YMD: to, pSize: "1000" }),
        neis(env, "mealServiceDietInfo", { ...code, MLSV_FROM_YMD: from, MLSV_TO_YMD: to }),
      ]);
    } catch { return json({ error: "neis" }, 502); } // 위젯은 전에 받아 둔 내용을 계속 보여 준다
    events = events.filter((r) => r.EVENT_NM !== "토요휴업일").map(schoolEvent);
    meals = meals.map((r) => ({ d: r.MLSV_YMD, t: r.MMEAL_SC_NM, menu: r.DDISH_NM.split(/<br\s*\/?>/i).map((x) => x.replace(/\s*\([\d.\s]*\)/g, "").replace(/^[\s*]+/, "").trim()).filter(Boolean) }));
  }
  return json(plan({ items, days, rows, events, meals, now }));
}
