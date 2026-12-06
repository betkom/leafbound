import { readFile } from "node:fs/promises";
import path from "node:path";

const clientRoot = path.resolve("dist/client");
const mediaTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};

export async function serveStaticFile(url: URL): Promise<Response | null> {
  const requestedPath = path.resolve(
    clientRoot,
    "." + decodeURIComponent(url.pathname),
  );
  // Resolve the actual document before choosing its media type.
  const file =
    requestedPath === clientRoot
      ? path.join(clientRoot, "index.html")
      : requestedPath;
  if (!file.startsWith(clientRoot + path.sep) && file !== clientRoot)
    return null;

  try {
    const bytes = await readFile(file);
    return new Response(bytes, {
      headers: {
        "Content-Type":
          mediaTypes[path.extname(file)] || "application/octet-stream",
        "Cache-Control": file.includes("/assets/")
          ? "public,max-age=31536000,immutable"
          : "no-cache",
      },
    });
  } catch {
    return new Response(await readFile(path.join(clientRoot, "index.html")), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  }
}
