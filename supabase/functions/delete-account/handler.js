export function createDeleteHandler({
  url,
  expectedUrl = "https://znsuiyxhsfiknzieevmy.supabase.co",
  serviceKey,
  reauthMethod = "password",
  origins,
  request = fetch,
  now = Date.now,
}) {
  return async (req) => {
    const origin = req.headers.get("origin");
    const headers = {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    if (origins.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
    const reply = (status, code) => new Response(JSON.stringify({ code }), { status, headers });
    if (!origins.includes(origin)) return reply(403, "ORIGIN_DENIED");
    if (req.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
        },
      });
    if (req.method !== "POST") return reply(405, "METHOD_DENIED");
    if (url !== expectedUrl || !serviceKey || !["password", "otp"].includes(reauthMethod))
      return reply(503, "UNAVAILABLE");
    const authorization = req.headers.get("authorization") || "";
    if (!/^Bearer [A-Za-z0-9_.-]+$/.test(authorization) || authorization.length > 16000)
      return reply(401, "AUTH_REQUIRED");
    try {
      if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
        return reply(415, "JSON_REQUIRED");
      const body = await req.text();
      if (body.length > 100 || JSON.parse(body).confirmation !== "ELIMINAR")
        return reply(400, "CONFIRMATION_REQUIRED");
      const call = (path, options = {}) =>
        request(`${url}${path}`, {
          ...options,
          signal: AbortSignal.timeout(15000),
          headers: {
            apikey: serviceKey,
            Authorization: authorization,
            "Content-Type": "application/json",
            ...options.headers,
          },
        });
      // Claims are inspected only after Auth has validated the exact bearer token.
      const verified = await call("/auth/v1/user");
      if (!verified.ok) return reply(401, "AUTH_REQUIRED");
      const user = await verified.json();
      const token = authorization.slice(7);
      const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (!user.id || claims.sub !== user.id || !user.email_confirmed_at)
        return reply(403, "DENIED");
      const recent = (method) =>
        Array.isArray(claims.amr) &&
        claims.amr.some(
          (entry) =>
            entry.method === method &&
            Number.isFinite(entry.timestamp) &&
            now() / 1000 - entry.timestamp >= 0 &&
            now() / 1000 - entry.timestamp <= 300,
        );
      if (!recent(reauthMethod)) return reply(403, "REAUTH_REQUIRED");
      const factorsResponse = await call(
        `/auth/v1/admin/users/${encodeURIComponent(user.id)}/factors`,
        {
          headers: { Authorization: `Bearer ${serviceKey}` },
        },
      );
      if (!factorsResponse.ok) return reply(403, "FACTOR_CHECK_REQUIRED");
      const factors = await factorsResponse.json();
      if (!Array.isArray(factors)) return reply(403, "FACTOR_CHECK_REQUIRED");
      if (
        factors.some((factor) => factor.status === "verified") &&
        (claims.aal !== "aal2" || !recent("totp"))
      )
        return reply(403, "MFA_REQUIRED");
      const eligible = await call("/rest/v1/rpc/can_delete_own_account", {
        method: "POST",
        body: "{}",
      });
      if (!eligible.ok || (await eligible.json()) !== true) return reply(403, "DENIED");
      const deletion = await call(`/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${serviceKey}` },
      });
      return deletion.ok ? reply(200, "DELETED") : reply(502, "DELETE_NOT_CONFIRMED");
    } catch {
      return reply(503, "NOT_CONFIRMED");
    }
  };
}
