import { NextResponse } from "next/server";
import { destroySession } from "@/lib/session";

function clearSessionResponse(res: NextResponse) {
  res.cookies.set("app_session", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return res;
}

export async function GET(request: Request) {
  await destroySession();
  const res = NextResponse.redirect(new URL("/login", request.url));
  return clearSessionResponse(res);
}

export async function POST() {
  await destroySession();
  const res = NextResponse.json({ success: true });
  return clearSessionResponse(res);
}