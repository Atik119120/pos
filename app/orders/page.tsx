"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Printer,
  XCircle,
  Plus,
  Banknote,
  QrCode,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ThermalReceiptModal } from "@/components/ThermalReceiptModal";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";
import { Order } from "@/lib/types";

function OrdersContent() {
  const searchParams = useSearchParams();
  const qrOnlyTab = searchParams.get("tab") === "qr";
  const { state, acceptQrOrder, rejectQrOrder, collectOrderPayment, voidOrder } = useRestro();
  const sym = state.settings.currencySymbol;

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [voidTarget, setVoidTarget] = useState<Order | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const qrPending = state.orders.filter((o) => o.status === "qr_pending");

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (typeFilter !== "All" && o.type !== typeFilter) return false;
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.invoiceNo.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.tableName ?? "").toLowerCase().includes(q)
      );
    });
  }, [state.orders, search, typeFilter, statusFilter]);

  const totals = useMemo(
    () =>
      filteredOrders.reduce(
        (acc, o) => {
          if (o.status !== "cancelled") {
            acc.total += o.total;
            acc.paid += o.paidAmount;
            acc.due += o.dueAmount;
          }
          return acc;
        },
        { total: 0, paid: 0, due: 0 }
      ),
    [filteredOrders]
  );

  return (
    <AppShell
      searchQuery={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search invoice, customer, or table..."
    >
      <div className="p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Orders & QR Queue</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Accept table QR orders into Kitchen KOT, print memos, or collect balances.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--pos-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            New Order (POS)
          </Link>
        </div>

        {/* Incoming QR Orders Queue */}
        {qrPending.length > 0 && (
          <section className="rounded-lg border border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--pos-primary)]">
              <QrCode className="h-4 w-4" />
              Incoming Table QR Orders ({qrPending.length})
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {qrPending.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{ord.invoiceNo}</span>
                      <span className="rounded-full bg-[var(--pos-primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--pos-primary)]">
                        {ord.tableName ?? ord.type}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      {ord.customerName} · {formatCurrency(ord.total, sym)}
                    </div>
                    <ul className="mt-2 space-y-1 text-xs">
                      {ord.items.map((it) => (
                        <li key={it.lineId} className="text-[var(--text-secondary)]">
                          <strong className="tabular-nums">{it.qty}x</strong> {it.name}
                          {it.modifiers.length > 0 && (
                            <span className="text-[var(--text-muted)]">
                              {" "}
                              ({it.modifiers.map((m) => m.name).join(", ")})
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => acceptQrOrder(ord.id)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#22C55E] text-xs font-semibold text-white hover:bg-[#16A34A]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept & Send KOT
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectQrOrder(ord.id)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)]"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Filters */}
        {!qrOnlyTab && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <Select
            size="sm"
            className="w-36"
            ariaLabel="Order Type Filter"
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: "All", label: "All Types" },
              { value: "Dine In", label: "Dine In" },
              { value: "Takeaway", label: "Takeaway" },
              { value: "Delivery", label: "Delivery" },
            ]}
          />

          <Select
            size="sm"
            className="w-40"
            ariaLabel="Order Status Filter"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "All", label: "All Statuses" },
              { value: "qr_pending", label: "QR Pending" },
              { value: "pending", label: "Pending" },
              { value: "preparing", label: "Preparing" },
              { value: "ready", label: "Ready" },
              { value: "served", label: "Served" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
            ]}
          />

          <div className="ml-auto flex items-center gap-4 text-xs">
            <span>
              Orders: <strong className="tabular-nums">{filteredOrders.length}</strong>
            </span>
            <span>
              Total: <strong className="tabular-nums">{formatCurrency(totals.total, sym)}</strong>
            </span>
            <span className="text-[#22C55E]">
              Paid: <strong className="tabular-nums">{formatCurrency(totals.paid, sym)}</strong>
            </span>
            {totals.due > 0 && (
              <span className="text-[var(--accent-danger)]">
                Due: <strong className="tabular-nums">{formatCurrency(totals.due, sym)}</strong>
              </span>
            )}
          </div>
        </div>
        )}

        {qrOnlyTab && qrPending.length === 0 && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
            No pending Table QR orders right now.
          </div>
        )}

        {/* Orders Table */}
        {!qrOnlyTab && (
        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Invoice</th>
                <th className="px-4 py-3 font-semibold">Customer / Table</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-4 py-3 font-semibold text-right">Paid</th>
                <th className="px-4 py-3 font-semibold text-right">Due</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-[var(--bg-hover)]">
                  <td className="px-4 py-3 font-semibold tabular-nums">
                    {ord.invoiceNo}
                    <div className="text-[11px] font-normal text-[var(--text-muted)]">
                      {new Date(ord.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{ord.customerName}</div>
                    {ord.tableName && (
                      <div className="text-[11px] text-[var(--text-muted)]">{ord.tableName}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">{ord.type}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        ord.status === "cancelled"
                          ? "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                          : ord.status === "completed" || ord.status === "ready"
                          ? "bg-emerald-500/12 text-[#16A34A]"
                          : "bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                      }`}
                    >
                      {ord.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(ord.total, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#22C55E]">
                    {formatCurrency(ord.paidAmount, sym)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[var(--accent-danger)]">
                    {ord.dueAmount > 0 ? formatCurrency(ord.dueAmount, sym) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Memo
                      </button>
                      {(ord.dueAmount > 0 || (ord.isOpenBill && ord.paidAmount < ord.total)) &&
                        ord.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() =>
                            collectOrderPayment(
                              ord.id,
                              "Cash",
                              Math.max(0, ord.total - ord.paidAmount)
                            )
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 text-xs font-semibold text-white"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          Collect
                        </button>
                      )}
                      {ord.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() => {
                            setVoidTarget(ord);
                            setVoidReason("");
                          }}
                          className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] px-2 text-xs text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)]"
                        >
                          Void
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[var(--text-muted)]">
                    No orders match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Void Order Audit Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-base font-bold">Void {voidTarget.invoiceNo}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Enter a reason for the audit log. Any paid amount will be logged as a refund.
            </p>
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Reason (e.g. Customer changed mind)"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="h-9 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!voidReason.trim()}
                onClick={() => {
                  voidOrder(voidTarget.id, voidReason);
                  setVoidTarget(null);
                }}
                className="h-9 rounded-lg bg-[var(--accent-danger)] px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                Confirm Void
              </button>
            </div>
          </div>
        </div>
      )}

      <ThermalReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    </AppShell>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[var(--text-muted)]">Loading...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
