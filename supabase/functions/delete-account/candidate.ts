import { createDeleteHandler } from "./handler.js";

Deno.serve(
  createDeleteHandler({
    url: Deno.env.get("SUPABASE_URL"),
    expectedUrl: "https://bpkjqxsvvhawfraliooh.supabase.co",
    serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    reauthMethod: "otp",
    origins: ["http://127.0.0.1:4402"],
  }),
);
