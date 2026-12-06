import type { ServerResponse } from "node:http";

export async function writeHttpResponse(
  outgoingResponse: ServerResponse,
  response: Response,
) {
  const headers: Record<string, string | string[]> = Object.fromEntries(
    response.headers,
  );
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers["set-cookie"] = cookies;
  outgoingResponse.writeHead(response.status, headers);
  outgoingResponse.end(Buffer.from(await response.arrayBuffer()));
}
