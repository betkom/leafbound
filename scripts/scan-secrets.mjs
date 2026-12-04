import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const paths = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const patterns = [
  /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
const local = fs.existsSync(".env.local")
  ? fs.readFileSync(".env.local", "utf8")
  : "";
const key = local.match(/^OPENAI_API_KEY\s*=\s*["']?([^\s"']+)/m)?.[1];
const stagedPaths = new Set(
  execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean),
);
let failure = false;
function check(file) {
  if (!fs.statSync(file).isFile()) return;
  const content = fs.readFileSync(file, "utf8");
  if (stagedPaths.has(file)) {
    const staged = execFileSync("git", ["show", ":" + file], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 20_000_000,
    });
    if (patterns.some((p) => p.test(staged)) || (key && staged.includes(key))) {
      console.error("Potential credential in staged file " + file);
      failure = true;
    }
  }
  if (patterns.some((p) => p.test(content)) || (key && content.includes(key))) {
    console.error("Potential credential in " + file);
    failure = true;
  }
}
for (const file of paths) {
  if (!fs.existsSync(file)) continue;
  if (/(?:^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith(".env.example")) {
    console.error("Environment file included in source: " + file);
    failure = true;
  }
  check(file);
}
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (fs.statSync(file).isDirectory()) walk(file);
    else check(file);
  }
}
if (fs.existsSync("dist")) walk("dist");
if (failure) process.exit(1);
console.log("Secret scan passed for publishable source and build output.");
