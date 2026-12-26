import { json, authorized } from "../_lib.js";

// 앞의 모델이 안 되면 다음 모델로 읽는다.
const MODELS = [
  ["@cf/qwen/qwen3.8-27b", { reasoning_effort: "low", chat_template_kwargs: { enable_thinking: false } }],
  ["@cf/mistralai/mistral-small-3.1-24b-instruct", {}],
];
const PROMPT = `이 이미지는 공부 시간 기록 앱(열품타 등)의 화면 캡처다. 화면에 적힌 공부 시간을 옮겨 적어라.
다른 말 없이 아래 모양의 JSON만 출력한다.
{"total":"05:12:30","records":[{"date":"2026-12-26","subject":"수학","time":"01:23:45"}]}
규칙:
- 과목별 시간이 보이면 과목마다 한 줄. 전체 합계는 records에 넣지 말고 total에만 적는다.
- 월간 달력처럼 날짜별 시간만 보이면 시간이 적힌 날짜마다 한 줄, subject는 null, total은 null.
- date: 화면에 보이는 날짜. 연도가 보이면 YYYY-MM-DD, 안 보이면 MM-DD, 날짜가 아예 없으면 null.
- time: 화면에 적힌 시간을 시:분:초로 적는다. "1시간 20분"은 "01:20:00", 분:초만 있으면 "00:분:초". 시간이 0이면 뺀다.
- subject: 화면에 적힌 과목 이름 그대로.
- 목표 시간, D-day, 순위, 다른 사람의 기록, 시계, 하루 최대 집중 시간, 시작·종료 시각은 넣지 않는다.
- 보이지 않거나 읽을 수 없는 값은 지어내지 않는다. 공부 기록이 없으면 records는 [].`;

function parse(out) {
  const c = out?.response ?? out?.choices?.[0]?.message?.content ?? "";
  if (c && typeof c === "object" && !Array.isArray(c)) return c.records ? c : null;
  const text = (Array.isArray(c) ? c.map((x) => x.text || "").join("") : String(c)).replace(/<think>[\s\S]*?<\/think>/g, "");
  try { const o = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); return Array.isArray(o.records) ? o : null; } catch { return null; }
}

export async function onRequestPost({ request, env }) {
  if (!(await authorized(request, env))) return json({ error: "auth" }, 401);
  if (!env.AI) return json({ error: "noai" }, 500);
  const { image } = await request.json();
  if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(image) || image.length > 6e6) return json({ error: "bad" }, 400);
  let last = "";
  for (const [model, extra] of MODELS) {
    try {
      const out = await env.AI.run(model, {
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: image } }] }],
        max_tokens: 6000, temperature: 0, ...extra,
      });
      const o = parse(out);
      if (o) return json({ total: o.total ?? null, records: o.records.slice(0, 200).map((r) => ({ date: r.date ?? null, subject: r.subject ?? null, time: r.time ?? null })) });
      last = "unreadable";
    } catch (e) {
      last = String(e?.message || e);
      if (/daily free allocation|neurons/i.test(last)) return json({ error: "limit" }, 429);
    }
  }
  return json({ error: "ai", detail: last.slice(0, 200) }, 502);
}
