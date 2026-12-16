import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getDbInfo,
  getPosState,
  getUserById,
  savePosState,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/sqlite";
import { RestroState } from "@/lib/types";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionToken(token);
  const user = parsed ? getUserById(parsed.uid) : null;
  const state = getPosState();
  const info = getDbInfo();

  return NextResponse.json({
    ok: true,
    loggedIn: Boolean(user),
    dbPath: info.dbPath,
    state: {
      ...state,
      loggedIn: Boolean(user),
      activeStaffId: user?.id ?? state.activeStaffId,
    },
  });
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const parsed = verifySessionToken(token);
    const user = parsed ? getUserById(parsed.uid) : null;

    const body = (await req.json()) as { state?: RestroState; qrOrderOnly?: boolean };
    if (!body?.state || !Array.isArray(body.state.items) || !body.state.settings) {
      return NextResponse.json({ ok: false, error: "Invalid state payload." }, { status: 400 });
    }

    // Allow authenticated staff updates OR public QR self-order submissions (merging only new orders safely)
    if (!user) {
      const current = getPosState();
      const incomingIds = new Set(current.orders.map((o) => o.id));
      const newQrOrders = body.state.orders.filter(
        (o) => o.source === "QR" && !incomingIds.has(o.id)
      );
      if (newQrOrders.length === 0) {
        return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
      }
      const merged = savePosState({
        ...current,
        orders: [...newQrOrders, ...current.orders],
      });
      return NextResponse.json({ ok: true, state: { ...merged, loggedIn: false } });
    }

    const saved = savePosState(body.state);
    return NextResponse.json({
      ok: true,
      state: {
        ...saved,
        loggedIn: true,
        activeStaffId: user.id,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save state." },
      { status: 500 }
    );
  }
}
