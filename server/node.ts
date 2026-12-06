import { createServer } from "node:http";
import { readHttpRequest } from "./http/request";
import { writeHttpResponse } from "./http/response";
import { serveStaticFile } from "./http/static-files";
import { handleApi, secureResponse } from "./router";

const server = createServer(async (incomingRequest, outgoingResponse) => {
  try {
    const origin =
      process.env.APP_ORIGIN ||
      `http://${incomingRequest.headers.host || "localhost"}`;
    const url = new URL(incomingRequest.url || "/", origin);
    const request = await readHttpRequest(incomingRequest, url, () => {
      outgoingResponse.writeHead(413);
      outgoingResponse.end("Request too large");
    });
    if (!request) return;

    const response = url.pathname.startsWith("/api/")
      ? await handleApi(request)
      : await serveStaticFile(url);
    if (!response) {
      outgoingResponse.writeHead(404);
      outgoingResponse.end();
      return;
    }
    await writeHttpResponse(outgoingResponse, secureResponse(response));
  } catch {
    outgoingResponse.writeHead(500, { "Content-Type": "application/json" });
    outgoingResponse.end(
      JSON.stringify({ error: "The request could not be completed." }),
    );
  }
});
const port = process.env.PORT === undefined ? 3001 : Number(process.env.PORT);
server.listen(port, process.env.HOST || "127.0.0.1", () => {
  const address = server.address();
  console.log(
    `Leafbound listening on port ${typeof address === "object" ? address?.port : port}`,
  );
});
