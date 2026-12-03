import { spawnSync } from "node:child_process";

if (process.env.PGDATABASE !== "fmp_demo") throw Error("Setup requires PGDATABASE=fmp_demo.");
const passwords = ["MAKER", "CHECKER", "ADMIN"].map(role => process.env["FMP_DEMO_" + role + "_PASSWORD"]);
if (passwords.some(p => !p || p.length < 12 || p.startsWith("choose_")) || new Set(passwords).size !== 3)
  throw Error("Set three distinct demo passwords (12+ characters) in .env.local.");
for (const script of ["migrate", "seed-demo-users", "seed-opening", "seed-volume"]) {
  const result = spawnSync(process.execPath, ["scripts/" + script + ".mjs"], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log("Demo ready. Open /login after starting the server.");
