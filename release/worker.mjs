const origin = "https://chiletedevpath.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy":
        "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    };
    if (
      url.origin !== origin ||
      !(url.pathname === "/acceso" || url.pathname.startsWith("/acceso/"))
    )
      return new Response("Not found", { status: 404, headers });
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405, headers: { ...headers, Allow: "GET, HEAD" } });
    try {
      const response = await env.ASSETS.fetch(request);
      const result = new Response(response.body, response);
      for (const [name, value] of Object.entries(headers)) result.headers.set(name, value);
      return result;
    } catch {
      return new Response("Temporarily unavailable", { status: 503, headers });
    }
  },
};
