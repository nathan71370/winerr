import { revalidatePath } from "next/cache";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "@/mcp/server";
import { bearerToken, userOfToken } from "@/mcp/tokens";

// `/mcp` sits outside the SSO redirect (see the matcher in `src/proxy.ts`):
// an assistant has no browser session. The Bearer token says who is calling.
async function handle(request: Request): Promise<Response> {
  const userId = await userOfToken(bearerToken(request.headers.get("authorization")));
  if (!userId) {
    return Response.json({ error: "missing or invalid MCP token" }, { status: 401, headers: { "www-authenticate": 'Bearer realm="winerr"' } });
  }
  // Stateless: a fresh server and transport per request, answered as one JSON body.
  const server = createMcpServer(userId, () => {
    revalidatePath("/cellar");
    revalidatePath("/cave");
  });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    void server.close().catch(() => {});
  }
}

export { handle as GET, handle as POST, handle as DELETE };
