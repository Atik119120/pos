"use client";

import React, { useState } from "react";
import { Download, Printer, Lock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";

export default function ReportsPage() {
  const { state, closeAndReopenShift } = useRestro();
  const sym = state.settings.currencySymbol;
  const [tab, setTab] = useState<"cash" | "sales" | "purchase" | "dues" | "kot" | "vat" | "inventory">("cash");
  const [countedCash, setCountedCash] = useState("");

  const activeShift = state.shifts.find((s) => s.status === "Open");
  const cashIn = state.transactions
    .filter((t) => t.direction === "IN" && t.paymentMethod === "Cash")
    .reduce((s, t) => s + t.amount, 0);
  const cashOut = state.transactions
    .filter((t) => t.direction === "OUT" && t.paymentMethod === "Cash")
    .reduce((s, t) => s + t.amount, 0);

  const exportCsv = () => {
    const lines = [
      ["Invoice", "Date", "Customer", "Type", "Subtotal", "Discount", "VAT", "Total", "Paid", "Due"],
      ...state.orders.map((o) => [
        o.invoiceNo,
        o.createdAt,
        o.customerName,
        o.type,
        String(o.subtotal),
        String(o.discount),
        String(o.vatAmount),
        String(o.total),
        String(o.paidAmount),
        String(o.dueAmount),
      ]),
    ];
    const blob = new Blob([lines.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `restro-${tab}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell searchPlaceholder="Sales, Cash, Inventory, KOT & VAT Reports">
      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-[var(--text-primary)]">Reports</h1>
            <Select
              ariaLabel="Report Type"
              className="w-56"
              value={tab}
              onChange={(v) =>
                setTab(
                  v as "cash" | "sales" | "purchase" | "dues" | "kot" | "vat" | "inventory"
                )
              }
              options={[
                { value: "cash", label: "Cash & Shift Report" },
                { value: "sales", label: "Sales Report" },
                { value: "purchase", label: "Purchase Report" },
                { value: "dues", label: "Customer Due Report" },
                { value: "kot", label: "KOT Report" },
                { value: "vat", label: "VAT Report" },
                { value: "inventory", label: "Stock Summary Report" },
              ]}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Cash Report & Blind Shift Closing */}
        {tab === "cash" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Opening Float</div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {formatCurrency(activeShift?.openingCash ?? 0, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Cash Sales / In</div>
                <div className="mt-1 text-xl font-bold text-[#22C55E] tabular-nums">
                  {formatCurrency(cashIn, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Cash Out (Expenses)</div>
                <div className="mt-1 text-xl font-bold text-[var(--accent-danger)] tabular-nums">
                  {formatCurrency(cashOut, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] p-4">
                <div className="text-xs font-semibold text-[var(--pos-primary)]">
                  Expected Hand Cash
                </div>
                <div className="mt-1 text-xl font-bold text-[var(--pos-primary)] tabular-nums">
                  {formatCurrency(activeShift?.expectedCash ?? 0, sym)}
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!countedCash) return;
                closeAndReopenShift(Number(countedCash));
                setCountedCash("");
              }}
              className="flex flex-wrap items-end gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
            >
              <div className="flex-1 min-w-[200px]">
                <label className="mb-1 block text-xs font-semibold">
                  Blind Cash Drawer Count (Close Current Shift & Start Next)
                </label>
                <input
                  type="number"
                  required
                  value={countedCash}
                  onChange={(e) => setCountedCash(e.target.value)}
                  placeholder="Enter physical counted cash..."
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--pos-primary)] px-4 text-xs font-semibold text-white"
              >
                <Lock className="h-3.5 w-3.5" />
                Close Shift
              </button>
            </form>

            {state.shifts.filter((s) => s.status === "Closed").length > 0 && (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Closed At</th>
                      <th className="px-4 py-3 font-semibold text-right">Expected</th>
                      <th className="px-4 py-3 font-semibold text-right">Counted</th>
                      <th className="px-4 py-3 font-semibold text-right">Variance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {state.shifts
                      .filter((s) => s.status === "Closed")
                      .map((s) => (
                        <tr key={s.id}>
                          <td className="px-4 py-3">{s.closedAt?.replace("T", " ")}</td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatCurrency(s.expectedCash, sym)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatCurrency(s.countedCash ?? 0, sym)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-bold tabular-nums ${
                              (s.variance ?? 0) < 0 ? "text-[var(--accent-danger)]" : "text-[#22C55E]"
                            }`}
                          >
                            {formatCurrency(s.variance ?? 0, sym)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Sales */}
        {tab === "sales" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold text-right">Subtotal</th>
                  <th className="px-4 py-3 font-semibold text-right">Discount</th>
                  <th className="px-4 py-3 font-semibold text-right">VAT</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.orders
                  .filter((o) => o.status !== "cancelled")
                  .map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-semibold">{o.invoiceNo}</td>
                      <td className="px-4 py-3">{o.customerName}</td>
                      <td className="px-4 py-3">{o.type}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(o.subtotal, sym)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(o.discount, sym)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(o.vatAmount, sym)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatCurrency(o.total, sym)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "purchase" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Paid</th>
                  <th className="px-4 py-3 font-semibold text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold">{p.invoiceNo}</td>
                    <td className="px-4 py-3">{p.date}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(p.total, sym)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(p.paid, sym)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(p.due, sym)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "dues" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold text-right">Current Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.parties
                  .filter((p) => p.type === "Customer")
                  .map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-semibold">{c.name}</td>
                      <td className="px-4 py-3">{c.phone}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--accent-danger)]">
                        {formatCurrency(c.currentDue, sym)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "kot" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">KOT #</th>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Kitchen</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Items</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.kots.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-semibold">{k.kotNo}</td>
                    <td className="px-4 py-3">{k.invoiceNo}</td>
                    <td className="px-4 py-3">
                      {state.kitchens.find((ks) => ks.id === k.kitchenId)?.name ?? "Kitchen"}
                    </td>
                    <td className="px-4 py-3">{k.status}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{k.items.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "vat" && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2 text-xs">
            <div className="text-sm font-bold">VAT Collected Summary</div>
            <div className="text-[var(--text-muted)]">
              Active Default Rate: <strong>{state.settings.defaultVatPercent}%</strong>
            </div>
            <div className="text-lg font-bold tabular-nums">
              {formatCurrency(
                state.orders.reduce((s, o) => s + o.vatAmount, 0),
                sym
              )}
            </div>
          </div>
        )}

        {tab === "inventory" && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs">
            <div className="text-sm font-bold">
              Stock Summary (Opening + Purchased - Issued - Wastage = Closing)
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-[var(--bg-canvas)] p-3">
                <div className="text-[var(--text-muted)]">Purchased</div>
                <div className="mt-1 font-bold tabular-nums">
                  {formatCurrency(
                    state.stockMovements
                      .filter((m) => m.type === "PURCHASE")
                      .reduce((s, m) => s + m.totalCost, 0),
                    sym
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-canvas)] p-3">
                <div className="text-[var(--text-muted)]">Issued / Sold</div>
                <div className="mt-1 font-bold tabular-nums">
                  {formatCurrency(
                    state.stockMovements
                      .filter((m) => m.type === "ISSUE" || m.type === "SALE_DEDUCT")
                      .reduce((s, m) => s + m.totalCost, 0),
                    sym
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-canvas)] p-3">
                <div className="text-[var(--text-muted)]">Wastage</div>
                <div className="mt-1 font-bold text-[var(--accent-danger)] tabular-nums">
                  {formatCurrency(
                    state.stockMovements
                      .filter((m) => m.type === "WASTE")
                      .reduce((s, m) => s + m.totalCost, 0),
                    sym
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-canvas)] p-3">
                <div className="text-[var(--text-muted)]">Closing Value</div>
                <div className="mt-1 font-bold text-[#22C55E] tabular-nums">
                  {formatCurrency(
                    Math.round(
                      state.rawMaterials.reduce((s, m) => s + m.stockQty * m.unitCost, 0)
                    ),
                    sym
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
