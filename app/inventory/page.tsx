"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";

type InvTab = "materials" | "purchases" | "issues" | "suppliers";

function InventoryContent() {
  const searchParams = useSearchParams();
  const { state, saveRawMaterial, recordPurchase, recordStockIssue } = useRestro();
  const sym = state.settings.currencySymbol;
  const tab = (searchParams.get("tab") as InvTab | null) ?? "materials";

  const [matOpen, setMatOpen] = useState(false);
  const [matName, setMatName] = useState("");
  const [matGroup, setMatGroup] = useState("Grocery");
  const [matUnit, setMatUnit] = useState<"kg" | "L" | "pcs" | "g">("kg");
  const [matQty, setMatQty] = useState("10");
  const [matMin, setMatMin] = useState("3");
  const [matCost, setMatCost] = useState("150");

  const [issueOpen, setIssueOpen] = useState<"ISSUE" | "WASTE" | null>(null);
  const [issMatId, setIssMatId] = useState(state.rawMaterials[0]?.id ?? "");
  const [issQty, setIssQty] = useState("1");
  const [issKitchenId, setIssKitchenId] = useState(state.kitchens[0]?.id ?? "");
  const [issNote, setIssNote] = useState("");
  const [issueErr, setIssueErr] = useState<string | null>(null);

  const [purOpen, setPurOpen] = useState(false);
  const [purSupId, setPurSupId] = useState(
    state.parties.find((p) => p.type === "Supplier")?.id ?? ""
  );
  const [purMatId, setPurMatId] = useState(state.rawMaterials[0]?.id ?? "");
  const [purQty, setPurQty] = useState("5");
  const [purCost, setPurCost] = useState("300");
  const [purPaid, setPurPaid] = useState("1500");

  const summary = useMemo(() => {
    const active = state.rawMaterials.filter((m) => m.active);
    const lowItems = active.filter((m) => m.stockQty <= m.minStock);
    const stockValue = active.reduce((s, m) => s + m.stockQty * m.unitCost, 0);
    return { activeCount: active.length, lowItems, stockValue };
  }, [state.rawMaterials]);

  const materialFlow = useMemo(() => {
    const map = new Map<string, { purchased: number; used: number }>();
    for (const sm of state.stockMovements) {
      const curr = map.get(sm.materialId) ?? { purchased: 0, used: 0 };
      if (sm.type === "PURCHASE") {
        curr.purchased += sm.qty;
      } else if (sm.type === "ISSUE" || sm.type === "WASTE" || sm.type === "SALE_DEDUCT") {
        curr.used += sm.qty;
      }
      map.set(sm.materialId, curr);
    }
    return map;
  }, [state.stockMovements]);

  const suppliers = state.parties.filter((p) => p.type === "Supplier");
  const selectedPurMat = state.rawMaterials.find((m) => m.id === purMatId);
  const selectedIssMat = state.rawMaterials.find((m) => m.id === issMatId);

  const openQuickPurchase = (materialId: string) => {
    const mat = state.rawMaterials.find((m) => m.id === materialId);
    setPurMatId(materialId);
    if (mat) {
      setPurCost(String(mat.unitCost));
      setPurPaid(String(Math.round(mat.unitCost * 5)));
    }
    setPurQty("5");
    setPurOpen(true);
  };

  const openQuickIssue = (materialId: string) => {
    setIssMatId(materialId);
    setIssQty("1");
    setIssueErr(null);
    setIssueOpen("ISSUE");
  };

  return (
    <AppShell searchPlaceholder="Raw Materials, Purchases & Issues">
      <div className="p-4 sm:p-6 space-y-5">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Active Raw Materials</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{summary.activeCount}</div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Running Low / Out Alert</div>
            <div
              className={`mt-1 text-2xl font-bold tabular-nums ${
                summary.lowItems.length > 0 ? "text-[var(--accent-danger)]" : "text-[#16A34A]"
              }`}
            >
              {summary.lowItems.length}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Current Stock Value</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {formatCurrency(Math.round(summary.stockValue), sym)}
            </div>
          </div>
        </div>

        {/* Plain-Language Stock Flow Explanation + Low Stock Alert */}
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="flex flex-1 items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pos-primary)]" />
            <div>
              <div className="font-bold text-[var(--text-primary)]">
                স্টক কীভাবে হিসাব ও আপডেট হয়:
              </div>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                <strong className="text-[#16A34A]">Purchase (+)</strong> করলে র ম্যাটেরিয়ালস স্টকে যোগ হয়।{" "}
                <strong className="text-[var(--pos-primary)]">Issue to Kitchen (-)</strong>,{" "}
                <strong className="text-[var(--accent-danger)]">Wastage (-)</strong> এবং মেনু আইটেমের{" "}
                <strong>POS সেলস রেসিপি (-)</strong> থেকে অটোমেটিক স্টক কমে এবং নির্ধারিত সীমার নিচে নামলে{" "}
                <strong>Low Stock</strong> অ্যালার্ট দেখায়।
              </p>
            </div>
          </div>

          {summary.lowItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-[var(--accent-danger-soft)] px-4 py-3 text-xs lg:max-w-md">
              <div className="flex items-center gap-2 text-[var(--accent-danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <div>
                  <span className="font-bold">ফুরিয়ে আসছে:</span>{" "}
                  {summary.lowItems.map((m) => `${m.name} (${m.stockQty}${m.unit})`).join(", ")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => openQuickPurchase(summary.lowItems[0].id)}
                className="shrink-0 rounded-md bg-[var(--accent-danger)] px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                + Restock
              </button>
            </div>
          )}
        </div>

        {/* Header & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold">
            {tab === "materials" && "Raw Materials Stock"}
            {tab === "purchases" && "Supplier Purchases (+)"}
            {tab === "issues" && "Kitchen Issues, Wastage & Sales Usage (-)"}
            {tab === "suppliers" && "Suppliers Directory"}
          </h1>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPurOpen(true)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[#16A34A] hover:bg-emerald-50"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Purchase (+)
            </button>
            <button
              type="button"
              onClick={() => {
                setIssueErr(null);
                setIssueOpen("ISSUE");
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
            >
              <ArrowDownRight className="h-3.5 w-3.5" />
              Issue to Kitchen (-)
            </button>
            <button
              type="button"
              onClick={() => {
                setIssueErr(null);
                setIssueOpen("WASTE");
              }}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)]"
            >
              + Wastage (-)
            </button>
            <button
              type="button"
              onClick={() => setMatOpen(true)}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-[var(--pos-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              Add Material
            </button>
          </div>
        </div>

        {tab === "materials" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Material</th>
                  <th className="px-4 py-3 font-semibold text-right">Purchased (+)</th>
                  <th className="px-4 py-3 font-semibold text-right">Used / Sold (-)</th>
                  <th className="px-4 py-3 font-semibold">Current Stock & Level</th>
                  <th className="px-4 py-3 font-semibold text-right">Value</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.rawMaterials.map((m) => {
                  const flow = materialFlow.get(m.id) ?? { purchased: 0, used: 0 };
                  const isLow = m.stockQty <= m.minStock;
                  const isWarn = !isLow && m.stockQty <= m.minStock * 1.6;
                  const targetScale = Math.max(m.minStock * 3, m.stockQty, 1);
                  const pct = Math.min(100, Math.max(4, Math.round((m.stockQty / targetScale) * 100)));

                  return (
                    <tr key={m.id} className="hover:bg-[var(--bg-hover)]">
                      <td className="px-4 py-3">
                        <div className="font-semibold">{m.name}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {m.group} · Min alert: {m.minStock} {m.unit}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#16A34A] tabular-nums">
                        +{Number(flow.purchased.toFixed(2))} {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[var(--accent-danger)] tabular-nums">
                        -{Number(flow.used.toFixed(2))} {m.unit}
                      </td>
                      <td className="px-4 py-3 min-w-[180px]">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold tabular-nums">
                            {m.stockQty} {m.unit}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isLow
                                ? "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                                : isWarn
                                ? "bg-amber-500/15 text-amber-700"
                                : "bg-emerald-500/12 text-[#16A34A]"
                            }`}
                          >
                            {isLow ? "Low Stock" : isWarn ? "Running Low" : "Healthy"}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className={`h-full rounded-full ${
                              isLow
                                ? "bg-[var(--accent-danger)]"
                                : isWarn
                                ? "bg-amber-500"
                                : "bg-[#16A34A]"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatCurrency(Math.round(m.stockQty * m.unitCost), sym)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openQuickPurchase(m.id)}
                            className="rounded border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-semibold text-[#16A34A] hover:bg-emerald-50"
                          >
                            + Buy
                          </button>
                          <button
                            type="button"
                            onClick={() => openQuickIssue(m.id)}
                            className="rounded border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                          >
                            - Issue
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "purchases" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Supplier</th>
                  <th className="px-4 py-3 font-semibold">Items Purchased</th>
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
                    <td className="px-4 py-3">
                      {state.parties.find((s) => s.id === p.supplierId)?.name ?? "Supplier"}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {p.items
                        .map((it) => {
                          const mat = state.rawMaterials.find((m) => m.id === it.materialId);
                          return `${mat?.name ?? it.materialId} (${it.qty}${mat?.unit ?? ""})`;
                        })
                        .join(", ")}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(p.total, sym)}
                    </td>
                    <td className="px-4 py-3 text-right text-[#16A34A] tabular-nums">
                      {formatCurrency(p.paid, sym)}
                    </td>
                    <td className="px-4 py-3 text-right text-[var(--accent-danger)] tabular-nums">
                      {p.due > 0 ? formatCurrency(p.due, sym) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "issues" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Material</th>
                  <th className="px-4 py-3 font-semibold">Movement</th>
                  <th className="px-4 py-3 font-semibold text-right">Qty Change</th>
                  <th className="px-4 py-3 font-semibold text-right">Cost</th>
                  <th className="px-4 py-3 font-semibold">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.stockMovements.map((sm) => {
                  const mat = state.rawMaterials.find((m) => m.id === sm.materialId);
                  const isIn = sm.type === "PURCHASE";
                  return (
                    <tr key={sm.id}>
                      <td className="px-4 py-3">{sm.createdAt.replace("T", " ")}</td>
                      <td className="px-4 py-3 font-semibold">{mat?.name ?? sm.materialId}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isIn
                              ? "bg-emerald-500/12 text-[#16A34A]"
                              : "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                          }`}
                        >
                          {sm.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          isIn ? "text-[#16A34A]" : "text-[var(--accent-danger)]"
                        }`}
                      >
                        {isIn ? "+" : "-"}
                        {sm.qty} {mat?.unit ?? ""}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatCurrency(sm.totalCost, sym)}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{sm.note ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "suppliers" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{sup.name}</span>
                  <span className="text-xs font-bold text-[var(--accent-danger)] tabular-nums">
                    Due: {formatCurrency(sup.currentDue, sym)}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-muted)]">{sup.phone}</div>
                {sup.address && <div className="text-xs text-[var(--text-muted)]">{sup.address}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Material Modal */}
      {matOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!matName.trim()) return;
              saveRawMaterial({
                name: matName.trim(),
                group: matGroup,
                unit: matUnit,
                stockQty: Number(matQty) || 0,
                minStock: Number(matMin) || 0,
                unitCost: Number(matCost) || 0,
                active: true,
              });
              setMatName("");
              setMatOpen(false);
            }}
            className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Add Raw Material</h2>
              <button type="button" onClick={() => setMatOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={matName}
              onChange={(e) => setMatName(e.target.value)}
              placeholder="Material Name"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={matGroup}
                onChange={(e) => setMatGroup(e.target.value)}
                placeholder="Group"
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <Select
                ariaLabel="Unit"
                value={matUnit}
                onChange={(v) => setMatUnit(v as "kg" | "L" | "pcs" | "g")}
                options={[
                  { value: "kg", label: "kg" },
                  { value: "L", label: "L" },
                  { value: "pcs", label: "pcs" },
                  { value: "g", label: "g" },
                ]}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Opening Qty</label>
                <input
                  type="number"
                  value={matQty}
                  onChange={(e) => setMatQty(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Min Alert</label>
                <input
                  type="number"
                  value={matMin}
                  onChange={(e) => setMatMin(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Unit Cost</label>
                <input
                  type="number"
                  value={matCost}
                  onChange={(e) => setMatCost(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                />
              </div>
            </div>
            <button type="submit" className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white">
              Save Material
            </button>
          </form>
        </div>
      )}

      {/* Issue / Waste Modal */}
      {issueOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = recordStockIssue({
                materialId: issMatId,
                type: issueOpen,
                qty: Number(issQty) || 0,
                kitchenId: issKitchenId,
                note: issNote.trim() || undefined,
              });
              if (!res.ok) {
                setIssueErr(res.error ?? "Unable to record stock movement.");
                return;
              }
              setIssNote("");
              setIssueOpen(null);
            }}
            className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {issueOpen === "ISSUE" ? "Issue to Kitchen (-)" : "Record Wastage (-)"}
              </h2>
              <button type="button" onClick={() => setIssueOpen(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <Select
              ariaLabel="Material"
              value={issMatId}
              onChange={setIssMatId}
              options={state.rawMaterials.map((m) => ({
                value: m.id,
                label: m.name,
                sublabel: `${m.stockQty} ${m.unit}`,
              }))}
            />
            {selectedIssMat && (
              <div className="flex justify-between rounded-md bg-[var(--bg-canvas)] px-3 py-2 text-[11px]">
                <span className="text-[var(--text-muted)]">
                  Current: <strong>{selectedIssMat.stockQty} {selectedIssMat.unit}</strong>
                </span>
                <span className="font-bold text-[var(--accent-danger)]">
                  After: {Math.max(0, Number((selectedIssMat.stockQty - (Number(issQty) || 0)).toFixed(2)))} {selectedIssMat.unit}
                </span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.1"
                value={issQty}
                onChange={(e) => setIssQty(e.target.value)}
                placeholder="Qty"
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <Select
                ariaLabel="Kitchen"
                value={issKitchenId}
                onChange={setIssKitchenId}
                options={state.kitchens.map((k) => ({ value: k.id, label: k.name }))}
              />
            </div>
            <input
              type="text"
              value={issNote}
              onChange={(e) => setIssNote(e.target.value)}
              placeholder="Note"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            {issueErr && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--accent-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{issueErr}</span>
              </div>
            )}
            <button type="submit" className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white">
              Save Record
            </button>
          </form>
        </div>
      )}

      {/* Purchase Modal */}
      {purOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              recordPurchase({
                supplierId: purSupId,
                invoiceNo: "",
                items: [
                  {
                    materialId: purMatId,
                    qty: Number(purQty) || 1,
                    unitCost: Number(purCost) || 100,
                  },
                ],
                paid: Number(purPaid) || 0,
              });
              setPurOpen(false);
            }}
            className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Record Supplier Purchase (+)</h2>
              <button type="button" onClick={() => setPurOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <Select
              ariaLabel="Supplier"
              value={purSupId}
              onChange={setPurSupId}
              options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Select
              ariaLabel="Material"
              value={purMatId}
              onChange={setPurMatId}
              options={state.rawMaterials.map((m) => ({
                value: m.id,
                label: m.name,
                sublabel: `${m.stockQty} ${m.unit}`,
              }))}
            />
            {selectedPurMat && (
              <div className="flex justify-between rounded-md bg-[var(--bg-canvas)] px-3 py-2 text-[11px]">
                <span className="text-[var(--text-muted)]">
                  Current: <strong>{selectedPurMat.stockQty} {selectedPurMat.unit}</strong>
                </span>
                <span className="font-bold text-[#16A34A]">
                  After: {Number((selectedPurMat.stockQty + (Number(purQty) || 0)).toFixed(2))} {selectedPurMat.unit}
                </span>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Qty</label>
                <input
                  type="number"
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Unit Cost</label>
                <input
                  type="number"
                  value={purCost}
                  onChange={(e) => setPurCost(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Paid ({sym})</label>
                <input
                  type="number"
                  value={purPaid}
                  onChange={(e) => setPurPaid(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                />
              </div>
            </div>
            <button type="submit" className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white">
              Save Purchase & Add Stock
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[var(--text-muted)]">Loading...</div>}>
      <InventoryContent />
    </Suspense>
  );
}
