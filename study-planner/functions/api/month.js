// 캘린더 위젯이 읽는 주소: 이번 달 1일부터 다음 달 말일까지의 내 일정과 모의고사.
import { json, authorized, neis, schoolEvent } from "../_lib.js";
import { agenda, keyOf, ymd } from "../_plan.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB || !env.SYNC_KEY) return json({ error: "setup" }, 500);
  if (!(await authorized(request, env))) return json({ error: "auth" }, 401);
  const now = Date.now(), q = keyOf(now), items = {};
  const { results } = await env.DB.prepare("SELECT k, v FROM records WHERE v IS NOT NULL AND k LIKE 'items/%'").all();
  for (const r of results) items[r.k.slice(6)] = JSON.parse(r.v);
  const from = q.slice(0, 7) + "-01", to = new Date(Date.UTC(+q.slice(0, 4), +q.slice(5, 7) + 1, 0)).toISOString().slice(0, 10);
  const S = items.settings?.school;
  let events = [];
  if (S && env.NEIS_KEY) try {
    events = (await neis(env, "SchoolSchedule", { ATPT_OFCDC_SC_CODE: S.o, SD_SCHUL_CODE: S.c, AA_FROM_YMD: ymd(from), AA_TO_YMD: ymd(to), pSize: "1000" })).map(schoolEvent);
  } catch { /* 학교 자료가 없어도 전국 모의고사 날짜는 보여 준다 */ }
  return json({ at: now, list: agenda({ items, events, from, to }) });
}
