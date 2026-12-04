import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { handleApi, secureResponse } from "./router";
const root = path.resolve("dist/client");
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};
const server = createServer(async (req, res) => {
  try {
    const origin =
      process.env.APP_ORIGIN || `http://${req.headers.host || "localhost"}`;
    const url = new URL(req.url || "/", origin);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers))
      if (value)
        headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      const data = Buffer.from(chunk);
      size += data.length;
      if (size > 1500000) {
        res.writeHead(413);
        res.end("Request too large");
        return;
      }
      chunks.push(data);
    }
    const request = new Request(url, {
      method: req.method,
      headers,
      ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
    });
    let response: Response;
    if (url.pathname.startsWith("/api/")) response = await handleApi(request);
    else {
      const requested = path.resolve(
        root,
        "." + decodeURIComponent(url.pathname),
      );
      // Resolve the actual document before choosing its media type.
      const file =
        requested === root ? path.join(root, "index.html") : requested;
      if (!file.startsWith(root + path.sep) && file !== root) {
        res.writeHead(404);
        res.end();
        return;
      }
      try {
        const bytes = await readFile(file);
        response = new Response(bytes, {
          headers: {
            "Content-Type":
              mime[path.extname(file)] || "application/octet-stream",
            "Cache-Control": file.includes("/assets/")
              ? "public,max-age=31536000,immutable"
              : "no-cache",
          },
        });
      } catch {
        response = new Response(await readFile(path.join(root, "index.html")), {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache",
          },
        });
      }
    }
    response = secureResponse(response);
    const responseHeaders: Record<string, string | string[]> =
      Object.fromEntries(response.headers);
    const cookies = response.headers.getSetCookie();
    if (cookies.length) responseHeaders["set-cookie"] = cookies;
    res.writeHead(response.status, responseHeaders);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "The request could not be completed." }));
  }
});
const port = process.env.PORT === undefined ? 3001 : Number(process.env.PORT);
server.listen(port, process.env.HOST || "127.0.0.1", () => {
  const address = server.address();
  console.log(
    `Leafbound listening on port ${typeof address === "object" ? address?.port : port}`,
  );
});
