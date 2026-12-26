export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function authorized(request, env) {
  if (!env.SYNC_KEY) return false;
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(request.headers.get("authorization") || ""), hash("Bearer " + encodeURIComponent(env.SYNC_KEY))]);
  return a.every((x, i) => x === b[i]);
}

export async function neis(env, service, params) {
  const url = new URL("https://open.neis.go.kr/hub/" + service);
  url.search = new URLSearchParams({ KEY: env.NEIS_KEY, Type: "json", pIndex: "1", pSize: "200", ...params });
  const body = await (await fetch(url)).json();
  if (body[service]) return body[service][1].row;
  if (body.RESULT?.CODE === "INFO-200") return []; // 해당 기간에 데이터 없음
  throw new Error(body.RESULT?.MESSAGE || "NEIS error");
}

export async function timetable(env, code, grade, cls, from, to) {
  const kind = (await neis(env, "schoolInfo", code))[0]?.SCHUL_KND_SC_NM || "";
  const service = kind.startsWith("초") ? "elsTimetable" : kind.startsWith("중") ? "misTimetable" : kind.startsWith("특수") ? "spsTimetable" : "hisTimetable";
  const rows = await neis(env, service, { ...code, GRADE: String(grade), CLASS_NM: String(cls), TI_FROM_YMD: from, TI_TO_YMD: to, pSize: "1000" });
  return rows.map((r) => ({ d: r.ALL_TI_YMD, p: Number(r.PERIO), n: r.ITRT_CNTNT || "" }));
}

export const schoolEvent = (r) => ({ d: r.AA_YMD, n: r.EVENT_NM, off: !!r.SBTR_DD_SC_NM && r.SBTR_DD_SC_NM !== "해당없음" });
