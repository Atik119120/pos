import { NextRequest, NextResponse } from "next/server";
import net from "node:net";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      ip?: string;
      port?: number;
      payloadBase64?: string;
    };

    const ip = (body.ip ?? "").trim();
    const port = Number(body.port ?? 9100);
    const payloadBase64 = body.payloadBase64 ?? "";

    if (!ip || !/^(?:\d{1,3}\.){3}\d{1,3}$|^[a-zA-Z0-9.-]+$/.test(ip)) {
      return NextResponse.json(
        { ok: false, error: "Valid printer IP or hostname is required." },
        { status: 400 }
      );
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return NextResponse.json({ ok: false, error: "Invalid TCP port." }, { status: 400 });
    }
    if (!payloadBase64) {
      return NextResponse.json({ ok: false, error: "Empty print payload." }, { status: 400 });
    }

    const buffer = Buffer.from(payloadBase64, "base64");

    await new Promise<void>((resolve, reject) => {
      const socket = new net.Socket();
      let settled = false;

      socket.setTimeout(3500);
      socket.connect(port, ip, () => {
        socket.write(buffer, (err) => {
          if (err && !settled) {
            settled = true;
            socket.destroy();
            reject(err);
            return;
          }
          socket.end();
        });
      });

      socket.on("close", () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      });
      socket.on("timeout", () => {
        if (!settled) {
          settled = true;
          socket.destroy();
          reject(new Error(`Printer at ${ip}:${port} timed out.`));
        }
      });
      socket.on("error", (err) => {
        if (!settled) {
          settled = true;
          socket.destroy();
          reject(err);
        }
      });
    });

    return NextResponse.json({
      ok: true,
      message: `Dispatched ${buffer.length} ESC/POS bytes to ${ip}:${port}`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? `Printer unreachable: ${err.message}`
            : "Failed to connect to LAN printer.",
      },
      { status: 502 }
    );
  }
}
