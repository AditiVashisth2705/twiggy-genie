

// The browser asks here, so the token stays on the server
export async function GET() {
  const url = process.env.MCP_URL!.replace(/\/mcp\/?$/, "/api/cart");
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.MCP_TOKEN}` },
    cache: "no-store",
  });
  return Response.json(await res.json(), { status: res.status });
}
