import { json, authorized, neis, timetable, schoolEvent } from "../_lib.js";

export async function onRequestGet({ request, env }) {
  if (!(await authorized(request, env))) return json({ error: "auth" }, 401);
  if (!env.NEIS_KEY) return json({ error: "nokey" }, 500);
  const p = new URL(request.url).searchParams;
  try {
    if (p.has("q")) {
      const rows = await neis(env, "schoolInfo", { SCHUL_NM: p.get("q") });
      return json(rows.map((r) => ({ o: r.ATPT_OFCDC_SC_CODE, c: r.SD_SCHUL_CODE, n: r.SCHUL_NM, r: r.LCTN_SC_NM })));
    }
    if (p.has("g")) { // 학급 시간표
      return json(await timetable(env, { ATPT_OFCDC_SC_CODE: p.get("o"), SD_SCHUL_CODE: p.get("c") }, p.get("g"), p.get("cl"), p.get("from"), p.get("to")));
    }
    const school = { ATPT_OFCDC_SC_CODE: p.get("o"), SD_SCHUL_CODE: p.get("c") };
    const m = p.get("m"); // YYYYMM
    const [meals, events] = await Promise.all([
      neis(env, "mealServiceDietInfo", { ...school, MLSV_FROM_YMD: m + "01", MLSV_TO_YMD: m + "31" }),
      neis(env, "SchoolSchedule", { ...school, AA_FROM_YMD: m + "01", AA_TO_YMD: m + "31" }),
    ]);
    return json({
      meals: meals.map((r) => ({ d: r.MLSV_YMD, t: r.MMEAL_SC_NM, menu: r.DDISH_NM.split(/<br\s*\/?>/i) })),
      events: events.filter((r) => r.EVENT_NM !== "토요휴업일").map(schoolEvent),
    });
  } catch (e) {
    return json({ error: String(e.message) }, 502);
  }
}
