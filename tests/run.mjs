import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
await mkdir(".runtime/tests", { recursive: true });
await build({
  entryPoints: ["server/node.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: ".runtime/tests/http-server.mjs",
  external: ["node:*"],
});
for (const test of [
  "recommendations",
  "discovery",
  "google-auth",
  "catalog",
  "book-details",
  "standalone",
  "http",
]) {
  const outfile = path.resolve(".runtime/tests/" + test + ".mjs");
  await build({
    entryPoints: ["tests/" + test + ".test.ts"],
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    outfile,
    external: ["node:*"],
  });
  await import(pathToFileURL(outfile).href);
}
