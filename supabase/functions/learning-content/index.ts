import { createContentHandler } from "./handler.js";

Deno.serve(
  createContentHandler({
    url: Deno.env.get("SUPABASE_URL"),
    publicKey: Deno.env.get("CONTENT_PUBLISHABLE_KEY"),
    origins: ["http://127.0.0.1:4401", "https://piloto.chiletedevpath.com"],
  }),
);
