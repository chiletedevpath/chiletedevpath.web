import { createDeleteHandler } from "./handler.js";

Deno.serve(
  createDeleteHandler({
    url: Deno.env.get("SUPABASE_URL"),
    serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    origins: ["http://127.0.0.1:4401", "https://piloto.chiletedevpath.com"],
  }),
);
