import { Order, PosSettings } from "./types";

const ESC = 0x1b;
const GS = 0x1d;

function encodeAscii(text: string): number[] {
  // Replace currency symbol ৳ with Tk for standard 8-bit ESC/POS thermal codepages
  const normalized = text.replace(/৳/g, "Tk ");
  const bytes: number[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    bytes.push(code < 128 ? code : 0x3f);
  }
  return bytes;
}

function padRow(left: string, right: string, width: number): string {
  const l = left.slice(0, Math.max(0, width - right.length - 1));
  const spaces = Math.max(1, width - l.length - right.length);
  return `${l}${" ".repeat(spaces)}${right}`;
}

export function buildEscPosReceiptBytes(order: Order, settings: PosSettings): Uint8Array {
  const cols = settings.memoPaperSize === "56mm" ? 32 : 48;
  const divider = "-".repeat(cols);
  const out: number[] = [];

  const pushLine = (txt = "") => {
    out.push(...encodeAscii(txt), 0x0a);
  };
  const setAlign = (mode: 0 | 1 | 2) => out.push(ESC, 0x61, mode);
  const setBold = (on: boolean) => out.push(ESC, 0x45, on ? 1 : 0);

  // Init printer
  out.push(ESC, 0x40);

  // Header
  setAlign(1);
  setBold(true);
  pushLine(settings.restaurantName);
  setBold(false);
  if (settings.extraHeaderLine) pushLine(settings.extraHeaderLine);
  if (settings.address) pushLine(settings.address);
  if (settings.phone) pushLine(settings.phone);
  if (order.isOpenBill && order.paidAmount === 0) {
    setBold(true);
    pushLine("*** GUEST BILL (UNPAID) ***");
    setBold(false);
  }
  pushLine(divider);

  // Meta
  setAlign(0);
  pushLine(padRow("Invoice", order.invoiceNo, cols));
  pushLine(
    padRow(
      "Date",
      new Date(order.createdAt).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
      cols
    )
  );
  if (settings.showCustomerOnMemo) pushLine(padRow("Customer", order.customerName, cols));
  if (settings.showOrderTypeOnMemo) {
    pushLine(
      padRow("Type", `${order.type}${order.tableName ? ` (${order.tableName})` : ""}`, cols)
    );
  }
  pushLine(divider);

  // Items
  setBold(true);
  pushLine(padRow("Item x Qty", "Total", cols));
  setBold(false);
  for (const item of order.items) {
    const modSum = item.modifiers.reduce((s, m) => s + m.price, 0);
    const lineTotal = (item.unitPrice + modSum) * item.qty;
    pushLine(padRow(`${item.qty}x ${item.name}`, `Tk ${lineTotal}`, cols));
    if (item.modifiers.length > 0 || item.note) {
      pushLine(
        `  ${[...item.modifiers.map((m) => `+${m.name}`), item.note].filter(Boolean).join(", ")}`
      );
    }
  }
  pushLine(divider);

  // Totals
  pushLine(padRow("Subtotal", `Tk ${order.subtotal}`, cols));
  if (order.discount > 0) pushLine(padRow("Discount", `-Tk ${order.discount}`, cols));
  if (order.vatAmount > 0) pushLine(padRow(`VAT (${order.vatRate}%)`, `Tk ${order.vatAmount}`, cols));
  if (order.deliveryCharge > 0) pushLine(padRow("Delivery", `Tk ${order.deliveryCharge}`, cols));
  setBold(true);
  pushLine(padRow("TOTAL", `Tk ${order.total}`, cols));
  setBold(false);

  for (const p of order.payments) {
    pushLine(padRow(`Paid (${p.method})`, `Tk ${p.amount}`, cols));
  }
  if ((order.tenderedAmount ?? 0) > order.paidAmount) {
    pushLine(padRow("Cash Received", `Tk ${order.tenderedAmount}`, cols));
    pushLine(padRow("Change Returned", `Tk ${order.changeAmount ?? 0}`, cols));
  }
  if (order.isOpenBill && order.paidAmount === 0) {
    pushLine(padRow("BILL STATUS", "UNPAID GUEST CHECK", cols));
  } else if (order.dueAmount > 0) {
    pushLine(padRow("DUE", `Tk ${order.dueAmount}`, cols));
  }

  pushLine(divider);
  setAlign(1);
  if (settings.invoiceFooter) pushLine(settings.invoiceFooter);
  if (settings.showPoweredByOnMemo) {
    pushLine(`${settings.poweredByText || "Powered by"} astropixel - AstroPOS`);
  }

  // Feed & Partial Cut
  out.push(0x0a, 0x0a, 0x0a);
  out.push(GS, 0x56, 0x41, 0x10);

  // Cash drawer pulse if enabled
  if (settings.openCashDrawer) {
    out.push(ESC, 0x70, 0x00, 0x19, 0xfa);
  }

  // Separate KOT page if enabled
  if (settings.printKotWithInvoice) {
    out.push(ESC, 0x40);
    setAlign(1);
    setBold(true);
    pushLine("KITCHEN TOKEN (KOT)");
    setBold(false);
    pushLine(`${order.invoiceNo} | ${order.type}${order.tableName ? ` - ${order.tableName}` : ""}`);
    pushLine(divider);
    setAlign(0);
    for (const item of order.items) {
      setBold(true);
      pushLine(`${item.qty}x ${item.name}`);
      setBold(false);
      if (item.modifiers.length > 0 || item.note) {
        pushLine(
          `   ${[...item.modifiers.map((m) => m.name), item.note].filter(Boolean).join(", ")}`
        );
      }
    }
    out.push(0x0a, 0x0a, 0x0a);
    out.push(GS, 0x56, 0x41, 0x10);
  }

  return new Uint8Array(out);
}

export function buildEscPosTestBytes(settings: PosSettings): Uint8Array {
  const out: number[] = [];
  out.push(ESC, 0x40, ESC, 0x61, 1, ESC, 0x45, 1);
  out.push(...encodeAscii(`${settings.restaurantName} - Printer Test`), 0x0a);
  out.push(ESC, 0x45, 0);
  out.push(...encodeAscii(`Paper: ${settings.memoPaperSize} | Mode: ${settings.printerConnection}`), 0x0a);
  out.push(...encodeAscii("Powered by astropixel - AstroPOS"), 0x0a, 0x0a, 0x0a);
  out.push(GS, 0x56, 0x41, 0x10);
  return new Uint8Array(out);
}

interface UsbDeviceLike {
  opened: boolean;
  open: () => Promise<void>;
  selectConfiguration: (n: number) => Promise<void>;
  claimInterface: (n: number) => Promise<void>;
  transferOut: (endpointNumber: number, data: BufferSource) => Promise<unknown>;
  configuration?: {
    interfaces: {
      interfaceNumber: number;
      alternate: { endpoints: { direction: string; endpointNumber: number }[] };
    }[];
  };
}

let cachedUsbDevice: UsbDeviceLike | null = null;

export async function printViaWebUsb(bytes: Uint8Array): Promise<{ ok: boolean; message: string }> {
  const nav = navigator as Navigator & {
    usb?: {
      requestDevice: (opts: { filters: { classCode?: number }[] }) => Promise<UsbDeviceLike>;
    };
  };
  if (!nav.usb) {
    return {
      ok: false,
      message: "WebUSB is not supported in this browser. Use Chrome/Edge or LAN IP printing.",
    };
  }
  try {
    const dev =
      cachedUsbDevice ??
      (await nav.usb.requestDevice({
        filters: [{ classCode: 7 }, {}],
      }));
    cachedUsbDevice = dev;
    if (!dev.opened) await dev.open();
    if (!dev.configuration) await dev.selectConfiguration(1);
    const iface = dev.configuration?.interfaces[0];
    if (!iface) throw new Error("No USB printer interface found.");
    await dev.claimInterface(iface.interfaceNumber);
    const outEp = iface.alternate.endpoints.find((e) => e.direction === "out");
    if (!outEp) throw new Error("No USB OUT endpoint found on printer.");
    await dev.transferOut(outEp.endpointNumber, new Uint8Array(bytes));
    return { ok: true, message: "Printed via USB thermal printer." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "USB print failed." };
  }
}

export async function printViaWebSerial(
  bytes: Uint8Array,
  baudRate = 9600
): Promise<{ ok: boolean; message: string }> {
  const nav = navigator as Navigator & {
    serial?: {
      requestPort: () => Promise<{
        open: (opts: { baudRate: number }) => Promise<void>;
        writable: WritableStream<Uint8Array> | null;
        close: () => Promise<void>;
      }>;
    };
  };
  if (!nav.serial) {
    return {
      ok: false,
      message: "Web Serial is not supported in this browser. Use Chrome/Edge or LAN IP printing.",
    };
  }
  try {
    const port = await nav.serial.requestPort();
    await port.open({ baudRate });
    if (!port.writable) throw new Error("Serial port is not writable.");
    const writer = port.writable.getWriter();
    await writer.write(bytes);
    writer.releaseLock();
    await port.close();
    return { ok: true, message: "Printed via Bluetooth / Serial port." };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Serial print failed." };
  }
}

export async function printViaLanBridge(
  bytes: Uint8Array,
  ip: string,
  port: number
): Promise<{ ok: boolean; message: string }> {
  try {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const payloadBase64 = btoa(binary);
    const res = await fetch("/api/print", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, port, payloadBase64 }),
    });
    const data = (await res.json()) as { ok: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, message: data.error ?? "LAN printer connection failed." };
    }
    return { ok: true, message: data.message ?? `Sent to ${ip}:${port}` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "LAN print request failed." };
  }
}

export async function dispatchOrderPrint(
  order: Order,
  settings: PosSettings
): Promise<{ ok: boolean; message: string }> {
  const bytes = buildEscPosReceiptBytes(order, settings);
  if (settings.printerConnection === "usb") {
    return printViaWebUsb(bytes);
  }
  if (settings.printerConnection === "serial") {
    return printViaWebSerial(bytes, settings.printerBaudRate);
  }
  if (settings.printerConnection === "lan") {
    return printViaLanBridge(bytes, settings.printerLanIp, settings.printerLanPort);
  }
  window.print();
  return { ok: true, message: "Opened browser print dialog." };
}
