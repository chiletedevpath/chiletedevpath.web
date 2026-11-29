const revokedCodes = new Set([
  "session_not_found",
  "refresh_token_not_found",
  "refresh_token_already_used",
]);

export async function checkSession(client) {
  try {
    const { data, error } = await client.auth.refreshSession();
    if (error)
      return [400, 401].includes(error.status) && revokedCodes.has(error.code)
        ? "revoked"
        : "unavailable";
    return data.session ? "verified" : "revoked";
  } catch {
    return "unavailable";
  }
}
