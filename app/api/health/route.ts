import { connection, NextResponse } from "next/server";
import { getDbInfo } from "@/lib/sqlite";

export async function GET() {
  await connection();
  try {
    const info = getDbInfo();
    return NextResponse.json({
      ok: true,
      database: "sqlite",
      ...info,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "SQLite error" },
      { status: 500 }
    );
  }
}
