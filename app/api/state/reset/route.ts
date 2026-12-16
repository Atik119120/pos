import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getUserById,
  resetPosState,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sqlite";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionToken(token);
  const user = parsed ? getUserById(parsed.uid) : null;
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  const reset = resetPosState();
  return NextResponse.json({
    ok: true,
    state: {
      ...reset,
      loggedIn: true,
      activeStaffId: user.id,
    },
  });
}
