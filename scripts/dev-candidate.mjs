import { spawn } from "node:child_process";
import { CANDIDATE_PLATFORM_URL } from "../src/data/platform-environment.js";

const child = spawn(
  process.execPath,
  ["node_modules/astro/bin/astro.mjs", "dev", "--host", "127.0.0.1", "--port", "4402"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PUBLIC_PLATFORM_CANDIDATE: "true",
      PUBLIC_PLATFORM_PILOT: "false",
      PUBLIC_PLATFORM_URL: CANDIDATE_PLATFORM_URL,
      PUBLIC_PLATFORM_PUBLISHABLE_KEY: "sb_publishable_8l8LGe-wRxElMS1aF2l9ww_Ml2CwXyx",
    },
  },
);
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
