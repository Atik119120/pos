import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUserById, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/sqlite";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionToken(token);
  if (!parsed) {
    return NextResponse.json({ loggedIn: false, user: null });
  }
  const user = getUserById(parsed.uid);
  if (!user) {
    return NextResponse.json({ loggedIn: false, user: null });
  }
  return NextResponse.json({ loggedIn: true, user });
}
