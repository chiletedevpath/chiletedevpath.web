import { createContentHandler } from "./handler.js";

Deno.serve(
  createContentHandler({
    url: Deno.env.get("SUPABASE_URL"),
    expectedUrl: "https://bpkjqxsvvhawfraliooh.supabase.co",
    publicKey: Deno.env.get("CONTENT_PUBLISHABLE_KEY"),
    origins: ["http://127.0.0.1:4402"],
  }),
);
