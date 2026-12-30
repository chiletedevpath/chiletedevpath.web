const TEST_PROJECT = "https://znsuiyxhsfiknzieevmy.supabase.co";

export function createContentHandler({
  url,
  expectedUrl = TEST_PROJECT,
  publicKey,
  origins,
  request = fetch,
}) {
  return async (req) => {
    const origin = req.headers.get("origin");
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      Vary: "Origin, Authorization",
      ...(origins.includes(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
    if (!origins.includes(origin)) return reply(403, { code: "ORIGIN_DENIED" });
    if (req.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          "Access-Control-Allow-Methods": "GET",
          "Access-Control-Allow-Headers": "authorization, apikey, x-client-info",
        },
      });
    if (req.method !== "GET") return reply(405, { code: "METHOD_DENIED" });
    if (url !== expectedUrl || !publicKey?.startsWith("sb_publishable_"))
      return reply(503, { code: "UNAVAILABLE" });
    const authorization = req.headers.get("authorization") || "";
    if (!/^Bearer [A-Za-z0-9_.-]+$/.test(authorization) || authorization.length > 16000)
      return reply(401, { code: "AUTH_REQUIRED" });
    const params = new URL(req.url).searchParams;
    const activity = params.get("activity");
    const language = params.get("lang") || "es";
    const version = params.get("version") || "1";
    if (
      !/^[a-z][a-z0-9-]{0,79}$/.test(activity || "") ||
      !["es", "en"].includes(language) ||
      !/^[1-9]\d{0,5}$/.test(version)
    )
      return reply(400, { code: "INVALID_REQUEST" });
    try {
      const call = (path) =>
        request(`${url}${path}`, {
          headers: { apikey: publicKey, Authorization: authorization },
          signal: AbortSignal.timeout(10000),
        });
      const auth = await call("/auth/v1/user");
      if (!auth.ok)
        return reply(auth.status === 401 || auth.status === 403 ? 401 : 503, {
          code: auth.status === 401 || auth.status === 403 ? "AUTH_REQUIRED" : "UNAVAILABLE",
        });
      const user = await auth.json();
      if (!user.id || !user.email_confirmed_at) return reply(403, { code: "DENIED" });
      const query = new URLSearchParams({
        select: "activity_id,version,language,module_id,body",
        activity_id: `eq.${activity}`,
        version: `eq.${version}`,
        language: `eq.${language}`,
      });
      // Forward the student's bearer. Never bypass account-state RLS with service_role.
      const response = await call(`/rest/v1/learning_content?${query}`);
      if (!response.ok) return reply(503, { code: "UNAVAILABLE" });
      const rows = await response.json();
      if (!Array.isArray(rows)) return reply(503, { code: "UNAVAILABLE" });
      if (rows.length === 0) return reply(404, { code: "NOT_AVAILABLE" });
      if (rows.length !== 1) return reply(503, { code: "UNAVAILABLE" });
      const row = rows[0];
      if (
        row.activity_id !== activity ||
        row.version !== Number(version) ||
        row.language !== language
      )
        return reply(503, { code: "UNAVAILABLE" });
      return reply(200, row);
    } catch {
      return reply(503, { code: "UNAVAILABLE" });
    }
  };
}
