// npm run dev:local — the app with a pretend Supabase. Your data stays in .local-data.
import { spawn } from "node:child_process";
import { startLocalSupabase } from "./local-supabase.mjs";
const local = await startLocalSupabase({ folder: ".local-data" });
console.log("Sign in with any email. The code is always 123456.");
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: local.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local" },
});
const stop = async () => { next.kill(); await local.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("exit", stop);
