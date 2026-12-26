import { cookies } from "next/headers";

// The browser asks here, so the token stays on the server
export async function GET() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return Response.json({ error: "Please log in" }, { status: 401 });
  const url = process.env.MCP_URL!.replace(/\/mcp\/?$/, "/api/cart");
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return Response.json(await res.json(), { status: res.status });
}
