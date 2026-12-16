import { NextResponse } from "next/server";
import {
  createSessionToken,
  getPosState,
  savePosState,
  SESSION_COOKIE_NAME,
  verifyUserLogin,
} from "@/lib/sqlite";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const res = verifyUserLogin(body.email ?? "", body.password ?? "");
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: 401 });
    }

    const current = getPosState();
    savePosState({ ...current, activeStaffId: res.user.id });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https://");
    const token = createSessionToken(res.user.id);
    const response = NextResponse.json({ ok: true, user: res.user });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      secure: isHttps,
    });
    return response;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid login request." }, { status: 400 });
  }
}
