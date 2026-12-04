import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import path from "node:path";
const directory = await mkdtemp(path.join(tmpdir(), "leafbound-http-"));
await mkdir(path.join(directory, "dist/client/assets"), { recursive: true });
await writeFile(
  path.join(directory, "dist/client/index.html"),
  "<!doctype html><html><body>Leafbound test page</body></html>",
);
await writeFile(
  path.join(directory, "dist/client/assets/test.css"),
  "body { color: green; }",
);
await writeFile(
  path.join(directory, "dist/client/assets/test.js"),
  'console.log("test asset");',
);
for (const [file, content] of [
  ["test.ttf", "font fixture"],
  ["test.png", "image fixture"],
]) {
  await writeFile(path.join(directory, "dist/client/assets", file), content);
}
const processHandle = spawn(
  process.execPath,
  [path.resolve(".runtime/tests/http-server.mjs")],
  {
    cwd: directory,
    env: { PORT: "0", HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
try {
  const port = await new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(Error("HTTP test server did not start")),
      10000,
    );
    processHandle.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    processHandle.stdout.on("data", (chunk) => {
      const match = String(chunk).match(/Leafbound listening on port (\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
    processHandle.on("exit", (code) => {
      clearTimeout(timeout);
      reject(Error("HTTP test server exited: " + code));
    });
  });
  const origin = "http://127.0.0.1:" + port;
  for (const route of ["/", "/?refresh=1", "/index.html", "/my-shelf"]) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") || "", /^text\/html\b/);
    assert.equal(response.headers.get("content-disposition"), null);
    assert.match(await response.text(), /<!doctype html>/);
  }
  const stylesheet = await fetch(origin + "/assets/test.css");
  assert.match(stylesheet.headers.get("content-type") || "", /^text\/css\b/);
  const script = await fetch(origin + "/assets/test.js");
  assert.match(script.headers.get("content-type") || "", /^text\/javascript\b/);
  for (const [file, type] of [
    ["test.ttf", "font/ttf"],
    ["test.png", "image/png"],
  ]) {
    const asset = await fetch(origin + "/assets/" + file);
    assert.equal(asset.headers.get("content-type"), type);
  }
  const health = await fetch(origin + "/api/health");
  assert.match(
    health.headers.get("content-type") || "",
    /^application\/json\b/,
  );
  console.log(
    "HTTP regression checks passed: home page renders as HTML, direct documents, route fallbacks, CSS/JS/font/image assets, and API media types.",
  );
} finally {
  if (processHandle.exitCode === null) {
    const exited = once(processHandle, "exit");
    processHandle.kill("SIGTERM");
    await exited;
  }
  await rm(directory, { recursive: true, force: true });
}
