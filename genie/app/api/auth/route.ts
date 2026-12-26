import { cookies } from "next/headers";

const backend = () => process.env.MCP_URL!.replace(/\/mcp\/?$/, "/api");

async function saveToken(token: string) {
  (await cookies()).set("token", token, {
    httpOnly: true, // page scripts cannot read it
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

// Who is logged in?
export async function GET() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return Response.json({ user: null });
  const res = await fetch(`${backend()}/profile`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return Response.json({ user: res.ok ? await res.json() : null });
}

// Login, sign up or demo user
export async function POST(req: Request) {
  const { action, email, password, diet, city, allergens } = await req.json();
  const profile = { diet, city, allergens };
  const [path, body] =
    action === "login" ? ["/auth/login", { email, password }]
    : action === "signup" ? ["/auth/signup", { email, password, ...profile }]
    : ["/eval/token", profile];

  const res = await fetch(backend() + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    const error = typeof data.error === "string" ? data.error
      : "Enter a valid email and a password of at least 8 characters";
    return Response.json({ error }, { status: res.ok ? 500 : res.status });
  }
  await saveToken(data.token);
  return Response.json({ ok: true });
}

export async function DELETE() {
  (await cookies()).delete("token");
  return Response.json({ ok: true });
}
