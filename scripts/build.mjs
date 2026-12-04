import { build as viteBuild } from "vite";
import { build } from "esbuild";
import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
await rm("dist", { recursive: true, force: true });
await viteBuild();
await build({
  entryPoints: ["server/node.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "dist/server.mjs",
  packages: "bundle",
  external: ["node:*"],
  sourcemap: false,
});
// A single-file deployment for Bun hosts, without embedding keys or runtime data.
const assets = {};
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else {
      const ext = path.extname(file),
        type =
          {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".svg": "image/svg+xml",
            ".png": "image/png",
            ".ttf": "font/ttf",
            ".woff2": "font/woff2",
            ".webp": "image/webp",
          }[ext] || "application/octet-stream";
      assets[
        "/" + path.relative("dist/client", file).split(path.sep).join("/")
      ] = [type, gzipSync(await readFile(file)).toString("base64")];
    }
  }
}
await walk("dist/client");
await mkdir(".runtime", { recursive: true });
const functionEntry = `import {handleApi,secureResponse} from '../server/router';\nconst assets=${JSON.stringify(assets)};\nconst handler={port:Number(process.env.PORT)||3000,async fetch(request){const pathname=new URL(request.url).pathname;if(pathname.startsWith('/api/'))return secureResponse(await handleApi(request));const item=assets[pathname==='/'?'/index.html':pathname]||assets['/index.html'];return secureResponse(new Response(Buffer.from(item[1],'base64'),{headers:{'Content-Type':item[0],'Content-Encoding':'gzip','Cache-Control':pathname.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'}}));}};export default handler;`;
await writeFile(".runtime/function-entry.ts", functionEntry);
await build({
  entryPoints: [".runtime/function-entry.ts"],
  bundle: true,
  platform: "node",
  target: "es2022",
  format: "esm",
  outfile: "dist/railway-function.mjs",
  external: ["node:*"],
  minify: true,
});
console.log("Built standalone Node server and optional Bun deployment bundle.");
