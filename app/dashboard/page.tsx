"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChefHat, ClipboardList, Download, TrendingUp, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";

export default function DashboardPage() {
  const { state } = useRestro();
  const sym = state.settings.currencySymbol;
  const [range, setRange] = useState<"Today" | "7 Days" | "This Month">("Today");

  const stats = useMemo(() => {
    const validOrders = state.orders.filter((o) => o.status !== "cancelled");
    const totalSales = validOrders.reduce((s, o) => s + o.total, 0);
    const totalExpense = state.financeEntries
      .filter((f) => f.kind === "Expense")
      .reduce((s, f) => s + f.amount, 0);
    const otherIncome = state.financeEntries
      .filter((f) => f.kind === "Income")
      .reduce((s, f) => s + f.amount, 0);
    const avgOrder = validOrders.length > 0 ? totalSales / validOrders.length : 0;
    const netProfit = totalSales + otherIncome - totalExpense;

    const byType = {
      "Dine In": validOrders.filter((o) => o.type === "Dine In").length,
      Takeaway: validOrders.filter((o) => o.type === "Takeaway").length,
      Delivery: validOrders.filter((o) => o.type === "Delivery").length,
    };

    const moneyIn = state.transactions
      .filter((t) => t.direction === "IN")
      .reduce((s, t) => s + t.amount, 0);
    const moneyOut = state.transactions
      .filter((t) => t.direction === "OUT")
      .reduce((s, t) => s + t.amount, 0);

    return {
      ordersCount: validOrders.length,
      totalSales,
      totalExpense,
      netProfit,
      avgOrder,
      byType,
      moneyIn,
      moneyOut,
    };
  }, [state.orders, state.financeEntries, state.transactions]);

  const exportCsv = () => {
    const rows = [
      ["Invoice", "Type", "Customer", "Status", "Total", "Paid", "Due"],
      ...state.orders.map((o) => [
        o.invoiceNo,
        o.type,
        o.customerName,
        o.status,
        String(o.total),
        String(o.paidAmount),
        String(o.dueAmount),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "carl-sales-summary.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeKots = state.kots.filter((k) => k.status !== "served");

  return (
    <AppShell searchPlaceholder="Dashboard & Business Overview">
      <div className="p-4 sm:p-6 space-y-6">
        {/* Filter & Export Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {(["Today", "7 Days", "This Month"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  range === r
                    ? "bg-[var(--pos-primary)] text-white"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold tabular-nums">
              Menu · {state.items.length}
            </span>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Total Orders", value: String(stats.ordersCount), tone: "text-[var(--pos-primary)]" },
            { label: "Gross Sales", value: formatCurrency(stats.totalSales, sym), tone: "text-[var(--text-primary)]" },
            { label: "Expenses", value: formatCurrency(stats.totalExpense, sym), tone: "text-[var(--accent-danger)]" },
            { label: "Net Profit", value: formatCurrency(stats.netProfit, sym), tone: "text-[#22C55E]" },
            { label: "Avg Order Value", value: formatCurrency(Math.round(stats.avgOrder), sym), tone: "text-[var(--text-primary)]" },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
            >
              <div className="text-xs font-medium text-[var(--text-muted)]">{k.label}</div>
              <div className={`mt-2 text-2xl font-bold tabular-nums ${k.tone}`}>{k.value}</div>
            </div>
          ))}
        </div>

        {/* Money In/Out Bar + Order Types */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--pos-primary)]" />
                <h2 className="text-sm font-bold">Money In & Money Out ({range})</h2>
              </div>
              <Link href="/reports" className="text-xs font-semibold text-[var(--pos-primary)] hover:underline">
                Full Reports →
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-[var(--qr-primary-soft)] p-3">
                <div className="text-[var(--text-muted)]">Money In</div>
                <div className="mt-1 text-base font-bold text-[#22C55E] tabular-nums">
                  {formatCurrency(stats.moneyIn, sym)}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--accent-danger-soft)] p-3">
                <div className="text-[var(--text-muted)]">Money Out</div>
                <div className="mt-1 text-base font-bold text-[var(--accent-danger)] tabular-nums">
                  {formatCurrency(stats.moneyOut, sym)}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--pos-primary-soft)] p-3">
                <div className="text-[var(--text-muted)]">Net Cash</div>
                <div className="mt-1 text-base font-bold text-[var(--pos-primary)] tabular-nums">
                  {formatCurrency(stats.moneyIn - stats.moneyOut, sym)}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold">Order Types</h2>
            <div className="space-y-2.5 text-xs">
              {(["Dine In", "Takeaway", "Delivery"] as const).map((tp) => {
                const count = stats.byType[tp];
                const pct = stats.ordersCount > 0 ? Math.round((count / stats.ordersCount) * 100) : 0;
                return (
                  <div key={tp} className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>{tp}</span>
                      <span className="tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--pos-primary)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Latest Orders & Kitchen Now */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ClipboardList className="h-4 w-4 text-[var(--pos-primary)]" />
                Latest Orders
              </div>
              <Link href="/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pos-primary)]">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {state.orders.slice(0, 5).map((o) => (
                <div key={o.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold">{o.invoiceNo}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {o.customerName} · {o.type}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold tabular-nums">{formatCurrency(o.total, sym)}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{o.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ChefHat className="h-4 w-4 text-[var(--pos-primary)]" />
                Kitchen Now ({activeKots.length} active)
              </div>
              <Link href="/kitchen" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pos-primary)]">
                Open board <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {activeKots.slice(0, 5).map((k) => (
                <div key={k.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold">{k.kotNo}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {k.invoiceNo} · {k.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}
                    </div>
                  </div>
                  <span className="rounded-full bg-[var(--pos-primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pos-primary)]">
                    {k.status}
                  </span>
                </div>
              ))}
              {activeKots.length === 0 && (
                <div className="py-6 text-center text-[var(--text-muted)]">
                  No pending kitchen tickets.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
