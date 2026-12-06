import { spawn } from "node:child_process";
import { build } from "esbuild";
await build({
  entryPoints: ["server/node.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "dist/server.mjs",
  external: ["node:*"],
});
const children = [
  spawn(
    process.execPath,
    [
      "--env-file-if-exists=.env.local",
      "--env-file-if-exists=.env.ai.local",
      "dist/server.mjs",
    ],
    { stdio: "inherit" },
  ),
  spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
    { stdio: "inherit" },
  ),
];
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    children.forEach((childProcess) => childProcess.kill(signal));
    process.exit();
  });
