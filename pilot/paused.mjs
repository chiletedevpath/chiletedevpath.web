export default {
  fetch(request) {
    const body = request.method === "HEAD" ? null : "El piloto de Chilete DevPath está en pausa.";
    return new Response(body, {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  },
};
