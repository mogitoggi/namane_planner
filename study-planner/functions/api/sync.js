import { json, authorized } from "../_lib.js";

const KEY = /^(items\/[\w-]{1,40}|days\/\d{4}-\d\d-\d\d\/[\w-]{1,40})$/;

export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.SYNC_KEY) return json({ error: "setup" }, 500);
  if (!(await authorized(request, env))) return json({ error: "auth" }, 401);
  const { since = 0, ops = [] } = await request.json();
  if (!Array.isArray(ops) || ops.length > 40) return json({ error: "bad" }, 400);

  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS records (k TEXT PRIMARY KEY, v TEXT, seq INTEGER NOT NULL)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS records_seq ON records (seq)"),
  ]);
  const upsert = env.DB.prepare(
    "INSERT INTO records (k, v, seq) VALUES (?1, ?2, (SELECT COALESCE(MAX(seq), 0) + 1 FROM records)) " +
    "ON CONFLICT (k) DO UPDATE SET v = excluded.v, seq = excluded.seq");
  const writes = ops
    .filter((o) => KEY.test(o.k) && JSON.stringify(o.v ?? null).length < 20000)
    .map((o) => upsert.bind(o.k, o.v == null ? null : JSON.stringify(o.v)));
  if (writes.length) await env.DB.batch(writes);

  const { results } = await env.DB.prepare("SELECT k, v, seq FROM records WHERE seq > ?1 ORDER BY seq LIMIT 500").bind(Number(since) || 0).all();
  return json({
    rows: results.map((r) => ({ k: r.k, v: r.v == null ? null : JSON.parse(r.v) })),
    seq: results.length ? results[results.length - 1].seq : Number(since) || 0,
    more: results.length === 500,
  });
}
