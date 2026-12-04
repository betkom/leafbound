import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const git = (args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 20000000,
  });
const staged = git(["ls-files", "-z"]).split("\0").filter(Boolean);
const working = git([
  "ls-files",
  "--cached",
  "--others",
  "--exclude-standard",
  "-z",
])
  .split("\0")
  .filter(Boolean);
const patterns = [
  /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
const known = [];
for (const filename of [".env.local", ".env.ai.local", ".env"]) {
  if (!fs.existsSync(filename)) continue;
  for (const line of fs.readFileSync(filename, "utf8").split(/\r?\n/)) {
    const match = line.match(
      /^([A-Z0-9_]*(?:KEY|TOKEN|PASSWORD|SECRET|DATABASE_URL))\s*=\s*(.+)$/,
    );
    const value = match?.[2].trim().replace(/^['"]|['"]$/g, "");
    if (
      value &&
      value.length > 12 &&
      !/replace|placeholder|example/i.test(value)
    )
      known.push(value);
  }
}
let failure = false;
function check(label, content) {
  if (
    patterns.some((pattern) => pattern.test(content)) ||
    known.some((secret) => content.includes(secret))
  ) {
    console.error("Potential credential in " + label);
    failure = true;
  }
}
for (const file of staged) check("staged " + file, git(["show", ":" + file]));
for (const file of working) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
  if (/(?:^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith(".env.example")) {
    console.error("Environment file included in source: " + file);
    failure = true;
  }
  check(file, fs.readFileSync(file, "utf8"));
}
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (entry.isFile()) check(file, fs.readFileSync(file, "utf8"));
  }
}
if (fs.existsSync("dist")) walk("dist");
if (failure) process.exit(1);
console.log(
  "Secret scan passed for working source, staged content, and deployment bundles.",
);
