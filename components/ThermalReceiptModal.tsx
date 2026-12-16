"use client";

import React, { useState } from "react";
import { Printer, X, CheckCircle2, Usb, Wifi } from "lucide-react";
import { Order } from "@/lib/types";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";
import { dispatchOrderPrint } from "@/lib/printer";

export function ThermalReceiptPaper({ order }: { order: Order }) {
  const { state } = useRestro();
  const { settings } = state;
  const sym = settings.currencySymbol;
  const paperWidth = settings.memoPaperSize === "56mm" ? "max-w-[260px]" : "max-w-[340px]";
  const isUnpaidGuestBill = order.paidAmount === 0 && (order.isOpenBill || order.dueAmount === 0);

  return (
    <div
      id="thermal-receipt-print"
      className={`mx-auto ${paperWidth} rounded-lg border border-slate-200 bg-white p-3.5 text-slate-900 text-xs leading-snug`}
    >
      {/* Header */}
      <div className="text-center border-b border-dashed border-slate-300 pb-2">
        {settings.showLogoOnMemo && settings.logoUrl && (
          <img
            src={settings.logoUrl}
            alt={settings.restaurantName}
            className={`mx-auto mb-1 h-11 w-auto object-contain ${
              settings.bwThermalMode ? "grayscale contrast-125" : ""
            }`}
          />
        )}
        <div className="text-sm font-bold tracking-tight">{settings.restaurantName}</div>
        {settings.extraHeaderLine && (
          <div className="text-[10px] text-slate-600">{settings.extraHeaderLine}</div>
        )}
        <div className="text-[10px] text-slate-700">{settings.address}</div>
        <div className="text-[10px] text-slate-700">{settings.phone}</div>
        <div className="mt-1.5">
          <span
            className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
              isUnpaidGuestBill
                ? "border border-amber-500 text-amber-700 bg-amber-50"
                : order.dueAmount > 0
                ? "border border-red-400 text-red-700 bg-red-50"
                : "border border-emerald-500 text-emerald-700 bg-emerald-50"
            }`}
          >
            {isUnpaidGuestBill
              ? "Guest Bill · Unpaid"
              : order.dueAmount > 0
              ? "Partial / Due"
              : "Paid Receipt"}
          </span>
        </div>
      </div>

      {/* Meta */}
      <div className="space-y-0.5 border-b border-dashed border-slate-300 py-2 text-[11px]">
        <div className="flex justify-between">
          <span className="text-slate-600">Invoice</span>
          <span className="font-semibold tabular-nums">{order.invoiceNo}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Date</span>
          <span className="tabular-nums">
            {new Date(order.createdAt).toLocaleString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
        {settings.showCustomerOnMemo && (
          <div className="flex justify-between">
            <span className="text-slate-600">Customer</span>
            <span className="font-medium">{order.customerName}</span>
          </div>
        )}
        {settings.showOrderTypeOnMemo && (
          <div className="flex justify-between">
            <span className="text-slate-600">Type</span>
            <span className="font-medium">
              {order.type}
              {order.tableName ? ` (${order.tableName})` : ""}
            </span>
          </div>
        )}
        {settings.showServedByOnMemo && (
          <div className="flex justify-between">
            <span className="text-slate-600">Cashier</span>
            <span>{order.createdBy}</span>
          </div>
        )}
      </div>

      {/* Line Items */}
      <div className="border-b border-dashed border-slate-300 py-2">
        <div className="mb-1.5 flex justify-between text-[10px] font-semibold text-slate-500">
          <span className="flex-1">Item</span>
          <span className="w-8 text-center">Qty</span>
          {settings.showUnitPriceOnMemo && <span className="w-12 text-right">Price</span>}
          <span className="w-14 text-right">Total</span>
        </div>
        <div className="space-y-1.5">
          {order.items.map((item) => {
            const modSum = item.modifiers.reduce((s, m) => s + m.price, 0);
            const lineTotal = (item.unitPrice + modSum) * item.qty;
            return (
              <div key={item.lineId}>
                <div className="flex items-start justify-between text-[11px]">
                  <span className="flex-1 pr-2 font-medium">
                    {item.name}
                    {item.variationName ? ` (${item.variationName})` : ""}
                  </span>
                  <span className="w-8 text-center tabular-nums">{item.qty}</span>
                  {settings.showUnitPriceOnMemo && (
                    <span className="w-12 text-right tabular-nums">
                      {item.unitPrice + modSum}
                    </span>
                  )}
                  <span className="w-14 text-right font-semibold tabular-nums">
                    {lineTotal}
                  </span>
                </div>
                {(item.modifiers.length > 0 || item.note) && (
                  <div className="text-[10px] text-slate-500">
                    {[...item.modifiers.map((m) => `+ ${m.name}`), item.note]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Totals */}
      <div className="space-y-1 py-2 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatCurrency(order.subtotal, sym)}</span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between text-slate-700">
            <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}</span>
            <span className="tabular-nums">-{formatCurrency(order.discount, sym)}</span>
          </div>
        )}
        {order.vatAmount > 0 && (
          <div className="flex justify-between">
            <span>VAT ({order.vatRate}%)</span>
            <span className="tabular-nums">{formatCurrency(order.vatAmount, sym)}</span>
          </div>
        )}
        {order.deliveryCharge > 0 && (
          <div className="flex justify-between">
            <span>Delivery</span>
            <span className="tabular-nums">{formatCurrency(order.deliveryCharge, sym)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold">
          <span>TOTAL</span>
          <span className="tabular-nums">{formatCurrency(order.total, sym)}</span>
        </div>
        {order.payments.map((p) => (
          <div key={p.id} className="flex justify-between text-slate-700">
            <span>Paid ({p.method})</span>
            <span className="tabular-nums">{formatCurrency(p.amount, sym)}</span>
          </div>
        ))}
        {(order.tenderedAmount ?? 0) > order.paidAmount && (
          <>
            <div className="flex justify-between text-slate-700">
              <span>Cash Received</span>
              <span className="tabular-nums">
                {formatCurrency(order.tenderedAmount ?? 0, sym)}
              </span>
            </div>
            <div className="flex justify-between font-semibold text-emerald-700">
              <span>Change Returned</span>
              <span className="tabular-nums">
                {formatCurrency(order.changeAmount ?? 0, sym)}
              </span>
            </div>
          </>
        )}
        {isUnpaidGuestBill ? (
          <div className="flex justify-between font-semibold text-amber-700">
            <span>Amount Payable</span>
            <span className="tabular-nums">{formatCurrency(order.total, sym)}</span>
          </div>
        ) : (
          order.dueAmount > 0 && (
            <div className="flex justify-between font-semibold text-red-600">
              <span>Due Balance</span>
              <span className="tabular-nums">{formatCurrency(order.dueAmount, sym)}</span>
            </div>
          )
        )}
      </div>

      {settings.invoiceFooter && (
        <div className="border-t border-dashed border-slate-300 pt-2.5 text-center text-[11px] text-slate-600">
          {settings.invoiceFooter}
        </div>
      )}

      {settings.showPoweredByOnMemo && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5 pt-2 border-t border-dotted border-slate-300 text-[10px] text-slate-500">
          <span>{settings.poweredByText || "Powered by"}</span>
          <img
            src={settings.bwThermalMode ? "/astropixel-logo-mono.png" : "/astropixel-logo-dark.png"}
            alt="astropixel"
            className="h-3.5 w-auto object-contain"
          />
          <span className="font-semibold text-slate-700">· AstroPOS</span>
        </div>
      )}

      {settings.printKotWithInvoice && (
        <div className="mt-4 border-t-2 border-dashed border-slate-400 pt-3">
          <div className="text-center text-xs font-bold">KITCHEN TOKEN (KOT)</div>
          <div className="mt-1 flex justify-between text-[11px] font-semibold">
            <span>{order.invoiceNo}</span>
            <span>
              {order.type}
              {order.tableName ? ` · ${order.tableName}` : ""}
            </span>
          </div>
          <div className="mt-1.5 space-y-1">
            {order.items.map((it) => (
              <div key={it.lineId} className="text-[11px]">
                <span className="font-bold tabular-nums">{it.qty}x</span> {it.name}
                {it.modifiers.length > 0 && (
                  <span className="block pl-4 text-[10px] text-slate-600">
                    {it.modifiers.map((m) => m.name).join(", ")}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface ThermalReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

export function ThermalReceiptModal({ order, onClose }: ThermalReceiptModalProps) {
  const { state, markOrderPrinted } = useRestro();
  const [printStatus, setPrintStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [printing, setPrinting] = useState(false);

  if (!order) return null;

  const liveOrder = state.orders.find((o) => o.id === order.id) ?? order;
  const isUnpaidBill = liveOrder.paidAmount === 0 && Boolean(liveOrder.isOpenBill);
  const alreadyPrinted = isUnpaidBill
    ? Boolean(liveOrder.billPrintedAt)
    : Boolean(liveOrder.receiptPrintedAt);
  const { settings } = state;

  const handleHardwarePrint = async () => {
    if (alreadyPrinted) {
      setPrintStatus({ ok: false, msg: "Already printed once. Reprint is locked." });
      return;
    }
    setPrinting(true);
    setPrintStatus(null);
    const result = await dispatchOrderPrint(liveOrder, settings);
    if (result.ok) {
      markOrderPrinted(liveOrder.id, isUnpaidBill ? "bill" : "receipt");
    }
    setPrintStatus({ ok: result.ok, msg: result.message });
    setPrinting(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Invoice and KOT Preview"
    >
      <div className="w-full max-w-md rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-[#16a34a]" />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Order Saved · {order.invoiceNo}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[68vh] overflow-y-auto bg-[var(--bg-canvas)] p-5">
          <ThermalReceiptPaper order={liveOrder} />
        </div>

        {printStatus && (
          <div
            className={`mx-5 mt-3 rounded-lg px-3 py-2 text-xs font-medium ${
              printStatus.ok
                ? "bg-emerald-500/12 text-[#16A34A]"
                : "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
            }`}
          >
            {printStatus.msg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-[var(--border-subtle)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            Done
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={printing || alreadyPrinted}
              onClick={handleHardwarePrint}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--pos-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)] disabled:opacity-50"
            >
              {settings.printerConnection === "lan" ? (
                <Wifi className="h-4 w-4" />
              ) : settings.printerConnection === "usb" ? (
                <Usb className="h-4 w-4" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
              {alreadyPrinted
                ? "Printed Once ✓"
                : printing
                ? "Sending..."
                : settings.printerConnection === "browser"
                ? "Print Memo (1x)"
                : `Direct Print (${settings.printerConnection.toUpperCase()})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
