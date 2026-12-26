export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function authorized(request, env) {
  if (!env.SYNC_KEY) return false;
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(request.headers.get("authorization") || ""), hash("Bearer " + encodeURIComponent(env.SYNC_KEY))]);
  return a.every((x, i) => x === b[i]);
}
