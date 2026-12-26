import { json, authorized } from "../_lib.js";

async function neis(env, service, params) {
  const url = new URL("https://open.neis.go.kr/hub/" + service);
  url.search = new URLSearchParams({ KEY: env.NEIS_KEY, Type: "json", pIndex: "1", pSize: "200", ...params });
  const body = await (await fetch(url)).json();
  if (body[service]) return body[service][1].row;
  if (body.RESULT?.CODE === "INFO-200") return []; // 해당 기간에 데이터 없음
  throw new Error(body.RESULT?.MESSAGE || "NEIS error");
}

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
      const code = { ATPT_OFCDC_SC_CODE: p.get("o"), SD_SCHUL_CODE: p.get("c") };
      const kind = (await neis(env, "schoolInfo", code))[0]?.SCHUL_KND_SC_NM || "";
      const service = kind.startsWith("초") ? "elsTimetable" : kind.startsWith("중") ? "misTimetable" : kind.startsWith("특수") ? "spsTimetable" : "hisTimetable";
      const rows = await neis(env, service, { ...code, GRADE: p.get("g"), CLASS_NM: p.get("cl"), TI_FROM_YMD: p.get("from"), TI_TO_YMD: p.get("to"), pSize: "1000" });
      return json(rows.map((r) => ({ d: r.ALL_TI_YMD, p: Number(r.PERIO), n: r.ITRT_CNTNT || "" })));
    }
    const school = { ATPT_OFCDC_SC_CODE: p.get("o"), SD_SCHUL_CODE: p.get("c") };
    const m = p.get("m"); // YYYYMM
    const [meals, events] = await Promise.all([
      neis(env, "mealServiceDietInfo", { ...school, MLSV_FROM_YMD: m + "01", MLSV_TO_YMD: m + "31" }),
      neis(env, "SchoolSchedule", { ...school, AA_FROM_YMD: m + "01", AA_TO_YMD: m + "31" }),
    ]);
    return json({
      meals: meals.map((r) => ({ d: r.MLSV_YMD, t: r.MMEAL_SC_NM, menu: r.DDISH_NM.split(/<br\s*\/?>/i) })),
      events: events.filter((r) => r.EVENT_NM !== "토요휴업일").map((r) => ({ d: r.AA_YMD, n: r.EVENT_NM, off: !!r.SBTR_DD_SC_NM && r.SBTR_DD_SC_NM !== "해당없음" })),
    });
  } catch (e) {
    return json({ error: String(e.message) }, 502);
  }
}
