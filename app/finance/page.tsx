"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Banknote, Plus, Printer, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";

type FinTab =
  | "dues"
  | "customers"
  | "income_expense"
  | "monthly"
  | "transactions"
  | "coupons";

function FinanceContent() {
  const searchParams = useSearchParams();
  const {
    state,
    saveParty,
    collectCustomerDue,
    addFinanceEntry,
    saveCoupon,
    toggleCoupon,
  } = useRestro();
  const sym = state.settings.currencySymbol;

  const tab = (searchParams.get("tab") as FinTab | null) ?? "dues";

  // Add Customer
  const [custOpen, setCustOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cAddr, setCAddr] = useState("");

  // Add Income / Expense
  const [feKind, setFeKind] = useState<"Expense" | "Income">("Expense");
  const [feCat, setFeCat] = useState(state.expenseCategories[0] ?? "Rent");
  const [feAmt, setFeAmt] = useState("");
  const [fePay, setFePay] = useState("Cash");
  const [feNote, setFeNote] = useState("");

  // Add Coupon
  const [cpCode, setCpCode] = useState("");
  const [cpVal, setCpVal] = useState("10");
  const [cpMin, setCpMin] = useState("300");

  // Monthly Report Month Filter
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    state.orders.forEach((o) => months.add(o.createdAt.slice(0, 7)));
    state.financeEntries.forEach((f) => months.add(f.date.slice(0, 7)));
    state.purchases.forEach((p) => months.add(p.date.slice(0, 7)));
    return Array.from(months).sort().reverse();
  }, [state.orders, state.financeEntries, state.purchases]);

  const [selectedMonth, setSelectedMonth] = useState<string>(
    availableMonths[0] ?? new Date().toISOString().slice(0, 7)
  );

  const monthlyBreakdown = useMemo(() => {
    const matchMonth = (d: string) => selectedMonth === "ALL" || d.startsWith(selectedMonth);

    const posOrders = state.orders.filter(
      (o) => o.status !== "cancelled" && matchMonth(o.createdAt)
    );
    const posSalesTotal = posOrders.reduce((s, o) => s + o.paidAmount, 0);

    const otherIncomes = state.financeEntries.filter(
      (f) => f.kind === "Income" && matchMonth(f.date)
    );
    const otherIncomeTotal = otherIncomes.reduce((s, f) => s + f.amount, 0);

    const expenses = state.financeEntries.filter(
      (f) => f.kind === "Expense" && matchMonth(f.date)
    );
    const purchases = state.purchases.filter((p) => matchMonth(p.date));
    const purchaseTotal = purchases.reduce((s, p) => s + p.total, 0);

    const expenseByCategoryMap = new Map<string, number>();
    for (const ex of expenses) {
      expenseByCategoryMap.set(
        ex.category,
        (expenseByCategoryMap.get(ex.category) ?? 0) + ex.amount
      );
    }
    if (purchaseTotal > 0) {
      expenseByCategoryMap.set(
        "Raw Material Purchases",
        (expenseByCategoryMap.get("Raw Material Purchases") ?? 0) + purchaseTotal
      );
    }

    const expenseByCategory = Array.from(expenseByCategoryMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const incomeBySourceMap = new Map<string, number>();
    if (posSalesTotal > 0) {
      incomeBySourceMap.set("POS Food Sales", posSalesTotal);
    }
    for (const inc of otherIncomes) {
      incomeBySourceMap.set(
        inc.category,
        (incomeBySourceMap.get(inc.category) ?? 0) + inc.amount
      );
    }
    const incomeBySource = Array.from(incomeBySourceMap.entries())
      .map(([source, amount]) => ({ source, amount }))
      .sort((a, b) => b.amount - a.amount);

    const totalIncome = posSalesTotal + otherIncomeTotal;
    const totalExpense = expenseByCategory.reduce((s, e) => s + e.amount, 0);

    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      expenseByCategory,
      incomeBySource,
    };
  }, [state.orders, state.financeEntries, state.purchases, selectedMonth]);

  const dueOrders = useMemo(
    () => state.orders.filter((o) => o.dueAmount > 0 && o.status !== "cancelled"),
    [state.orders]
  );
  const totalDues = dueOrders.reduce((s, o) => s + o.dueAmount, 0);
  const customers = state.parties.filter((p) => p.type === "Customer");

  const moneyIn = state.transactions
    .filter((t) => t.direction === "IN")
    .reduce((s, t) => s + t.amount, 0);
  const moneyOut = state.transactions
    .filter((t) => t.direction === "OUT")
    .reduce((s, t) => s + t.amount, 0);

  const pageTitles: Record<FinTab, { title: string; subtitle: string }> = {
    dues: {
      title: `Due List (${formatCurrency(totalDues, sym)})`,
      subtitle: "Outstanding registered customer balances",
    },
    customers: {
      title: `Customers (${customers.length})`,
      subtitle: "Registered guest directory and due balances",
    },
    income_expense: {
      title: "Cash & Expense",
      subtitle: "Record non-POS incomes and operating expenses",
    },
    monthly: {
      title: "Monthly Income & Expense Report",
      subtitle: "See total monthly income and category-wise expense breakdown",
    },
    transactions: {
      title: "Transactions Ledger",
      subtitle: "Unified Money In and Money Out log",
    },
    coupons: {
      title: "Coupons",
      subtitle: "Promo codes and minimum order discounts",
    },
  };

  return (
    <AppShell searchPlaceholder="Customers, Dues, Incomes & Expenses">
      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{pageTitles[tab].title}</h1>
            <p className="text-xs text-[var(--text-muted)]">{pageTitles[tab].subtitle}</p>
          </div>

          {tab === "customers" && (
            <button
              type="button"
              onClick={() => setCustOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--pos-primary)] px-3.5 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Add Customer
            </button>
          )}

          {tab === "monthly" && (
            <div className="flex items-center gap-2">
              <Select
                ariaLabel="Select Month"
                className="w-40"
                value={selectedMonth}
                onChange={setSelectedMonth}
                options={[
                  ...availableMonths.map((m) => ({ value: m, label: m })),
                  { value: "ALL", label: "All Months" },
                ]}
              />
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          )}
        </div>

        {/* Due List */}
        {tab === "dues" && (
          <div className="space-y-3">
            {dueOrders.length === 0 ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
                Zero outstanding customer dues.
              </div>
            ) : (
              dueOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div>
                    <div className="text-sm font-bold">{ord.invoiceNo}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {ord.customerName} · {ord.createdAt.slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-[var(--accent-danger)] tabular-nums">
                      {formatCurrency(ord.dueAmount, sym)}
                    </span>
                    <button
                      type="button"
                      onClick={() => collectCustomerDue(ord.id, ord.dueAmount, "Cash")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#22C55E] px-3.5 text-xs font-semibold text-white hover:bg-[#16A34A]"
                    >
                      <Banknote className="h-3.5 w-3.5" />
                      Collect Cash
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Customers */}
        {tab === "customers" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {customers.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{c.name}</span>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      c.currentDue > 0 ? "text-[var(--accent-danger)]" : "text-[#22C55E]"
                    }`}
                  >
                    Due: {formatCurrency(c.currentDue, sym)}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-muted)]">{c.phone}</div>
                {c.address && <div className="text-xs text-[var(--text-muted)]">{c.address}</div>}
              </div>
            ))}
          </div>
        )}

        {/* Income & Expense */}
        {tab === "income_expense" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!feAmt || Number(feAmt) <= 0) return;
                addFinanceEntry({
                  kind: feKind,
                  category: feCat,
                  amount: Number(feAmt),
                  paymentType: fePay,
                  date: new Date().toISOString().slice(0, 10),
                  note: feNote.trim() || undefined,
                });
                setFeAmt("");
                setFeNote("");
              }}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <h2 className="text-sm font-bold">Record Entry</h2>
              <div className="grid grid-cols-2 gap-2">
                {(["Expense", "Income"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setFeKind(k);
                      setFeCat(
                        k === "Expense"
                          ? state.expenseCategories[0] ?? "Rent"
                          : state.incomeCategories[0] ?? "Catering"
                      );
                    }}
                    className={`h-9 rounded-lg text-xs font-semibold ${
                      feKind === k
                        ? "bg-[var(--pos-primary)] text-white"
                        : "border border-[var(--border-subtle)]"
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <Select
                ariaLabel="Entry Category"
                value={feCat}
                onChange={setFeCat}
                options={(feKind === "Expense" ? state.expenseCategories : state.incomeCategories).map(
                  (cat) => ({ value: cat, label: cat })
                )}
              />
              <input
                type="number"
                required
                min={1}
                value={feAmt}
                onChange={(e) => setFeAmt(e.target.value)}
                placeholder={`Amount (${sym})`}
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <Select
                ariaLabel="Payment Type"
                value={fePay}
                onChange={setFePay}
                options={state.paymentTypes.map((p) => ({ value: p.name, label: p.name }))}
              />
              <input
                type="text"
                value={feNote}
                onChange={(e) => setFeNote(e.target.value)}
                placeholder="Note"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <button
                type="submit"
                className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white"
              >
                Save {feKind}
              </button>
            </form>

            <div className="lg:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Kind</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {state.financeEntries.map((fe) => (
                    <tr key={fe.id}>
                      <td className="px-4 py-3">{fe.date}</td>
                      <td className="px-4 py-3 font-semibold">{fe.kind}</td>
                      <td className="px-4 py-3">
                        {fe.category}
                        {fe.note && (
                          <div className="text-[11px] text-[var(--text-muted)]">{fe.note}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">{fe.paymentType}</td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums ${
                          fe.kind === "Income" ? "text-[#22C55E]" : "text-[var(--accent-danger)]"
                        }`}
                      >
                        {formatCurrency(fe.amount, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Monthly Income & Category-Wise Expense Report */}
        {tab === "monthly" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Total Income ({selectedMonth})</div>
                <div className="mt-1 text-2xl font-bold text-[#16A34A] tabular-nums">
                  {formatCurrency(monthlyBreakdown.totalIncome, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Total Expenses ({selectedMonth})</div>
                <div className="mt-1 text-2xl font-bold text-[var(--accent-danger)] tabular-nums">
                  {formatCurrency(monthlyBreakdown.totalExpense, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] p-4">
                <div className="text-xs font-semibold text-[var(--pos-primary)]">
                  Net Balance / Profit
                </div>
                <div
                  className={`mt-1 text-2xl font-bold tabular-nums ${
                    monthlyBreakdown.netProfit >= 0
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--accent-danger)]"
                  }`}
                >
                  {formatCurrency(monthlyBreakdown.netProfit, sym)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Category-wise Expense Breakdown */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">Expense Breakdown by Category (খাত অনুযায়ী ব্যয়)</h2>
                  <span className="text-xs font-bold text-[var(--accent-danger)] tabular-nums">
                    {formatCurrency(monthlyBreakdown.totalExpense, sym)}
                  </span>
                </div>

                {monthlyBreakdown.expenseByCategory.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No expenses recorded for this period.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {monthlyBreakdown.expenseByCategory.map((ex) => {
                      const share =
                        monthlyBreakdown.totalExpense > 0
                          ? Math.round((ex.amount / monthlyBreakdown.totalExpense) * 100)
                          : 0;
                      return (
                        <div key={ex.category} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {ex.category}
                            </span>
                            <span className="font-bold tabular-nums">
                              {formatCurrency(ex.amount, sym)}{" "}
                              <span className="font-normal text-[var(--text-muted)]">({share}%)</span>
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            <div
                              className="h-full rounded-full bg-[var(--pos-primary)]"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Income Sources Breakdown */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">Income Sources (আয়ের উৎস)</h2>
                  <span className="text-xs font-bold text-[#16A34A] tabular-nums">
                    {formatCurrency(monthlyBreakdown.totalIncome, sym)}
                  </span>
                </div>

                {monthlyBreakdown.incomeBySource.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No income recorded for this period.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {monthlyBreakdown.incomeBySource.map((inc) => {
                      const share =
                        monthlyBreakdown.totalIncome > 0
                          ? Math.round((inc.amount / monthlyBreakdown.totalIncome) * 100)
                          : 0;
                      return (
                        <div key={inc.source} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {inc.source}
                            </span>
                            <span className="font-bold text-[#16A34A] tabular-nums">
                              {formatCurrency(inc.amount, sym)}{" "}
                              <span className="font-normal text-[var(--text-muted)]">({share}%)</span>
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            <div
                              className="h-full rounded-full bg-[#16A34A]"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Transactions Ledger */}
        {tab === "transactions" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Money In</div>
                <div className="mt-1 text-xl font-bold text-[#22C55E] tabular-nums">
                  {formatCurrency(moneyIn, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Money Out</div>
                <div className="mt-1 text-xl font-bold text-[var(--accent-danger)] tabular-nums">
                  {formatCurrency(moneyOut, sym)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Net Balance</div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {formatCurrency(moneyIn - moneyOut, sym)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Direction</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Note</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {state.transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-3">{tx.date.replace("T", " ")}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            tx.direction === "IN"
                              ? "bg-emerald-500/12 text-[#16A34A]"
                              : "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                          }`}
                        >
                          {tx.direction}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">{tx.source}</td>
                      <td className="px-4 py-3">{tx.paymentMethod}</td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{tx.note}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatCurrency(tx.amount, sym)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Coupons */}
        {tab === "coupons" && (
          <div className="max-w-xl space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cpCode.trim()) return;
                saveCoupon({
                  code: cpCode.trim().toUpperCase(),
                  type: "percent",
                  value: Number(cpVal) || 10,
                  minOrder: Number(cpMin) || 0,
                  expiresAt: "2026-12-31",
                  active: true,
                });
                setCpCode("");
              }}
              className="grid grid-cols-5 gap-2"
            >
              <input
                type="text"
                value={cpCode}
                onChange={(e) => setCpCode(e.target.value)}
                placeholder="Code (SAVE15)"
                className="col-span-2 h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="number"
                value={cpVal}
                onChange={(e) => setCpVal(e.target.value)}
                placeholder="%"
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <input
                type="number"
                value={cpMin}
                onChange={(e) => setCpMin(e.target.value)}
                placeholder="Min"
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white"
              >
                Add
              </button>
            </form>
            <div className="space-y-2">
              {state.coupons.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-sm">{cp.code}</span>
                    <span className="ml-2 text-[var(--text-muted)]">
                      {cp.type === "percent" ? `${cp.value}% off` : `${formatCurrency(cp.value, sym)} off`} · Min{" "}
                      {formatCurrency(cp.minOrder, sym)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCoupon(cp.id)}
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1 font-semibold"
                  >
                    {cp.active ? "Active" : "Disabled"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      {custOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cName.trim() || !cPhone.trim()) return;
              saveParty({
                type: "Customer",
                name: cName.trim(),
                phone: cPhone.trim(),
                address: cAddr.trim() || undefined,
                openingDue: 0,
                currentDue: 0,
              });
              setCName("");
              setCPhone("");
              setCAddr("");
              setCustOpen(false);
            }}
            className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Add Customer</h2>
              <button type="button" onClick={() => setCustOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Customer Name"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <input
              type="tel"
              required
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="Phone Number *"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <input
              type="text"
              value={cAddr}
              onChange={(e) => setCAddr(e.target.value)}
              placeholder="Address (optional)"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <button type="submit" className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white">
              Save Customer
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function FinancePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[var(--text-muted)]">Loading...</div>}>
      <FinanceContent />
    </Suspense>
  );
}
