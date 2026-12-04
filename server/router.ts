import * as auth from "./routes/auth";
import * as google from "./routes/google-auth";
import * as profile from "./routes/profile";
import * as books from "./routes/books";
import * as catalog from "./routes/catalog";
import * as bookDetails from "./routes/book-details";
import * as offers from "./routes/offers";
import * as agent from "./routes/agent";
export async function handleApi(request: Request): Promise<Response> {
  try {
    const path = new URL(request.url).pathname;
    if (path === "/api/health")
      return Response.json({ status: "ok", app: "leafbound" });
    if (!["GET", "POST", "PUT"].includes(request.method))
      return Response.json({ error: "Method not allowed." }, { status: 405 });
    const routes: Record<
      string,
      Partial<Record<string, (request: Request) => Promise<Response>>>
    > = {
      "/api/auth": auth,
      "/api/auth/google": { POST: google.start },
      "/api/auth/google/callback": { GET: google.callback },
      "/api/logout": { POST: auth.logout },
      "/api/profile": profile,
      "/api/books": books,
      "/api/catalog": catalog,
      "/api/books/details": bookDetails,
      "/api/offers": offers,
      "/api/agent": agent,
    };
    const handler = routes[path]?.[request.method];
    if (!handler)
      return Response.json({ error: "Not found." }, { status: 404 });
    return await handler(request);
  } catch {
    return Response.json(
      { error: "The request could not be completed. Please try again." },
      { status: 500 },
    );
  }
}
export function secureResponse(response: Response) {
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (!response.headers.has("Referrer-Policy"))
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "DENY");
  // Open Library covers redirect through Archive.org and its image servers.
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https://covers.openlibrary.org https://archive.org https://*.archive.org data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  return response;
}
