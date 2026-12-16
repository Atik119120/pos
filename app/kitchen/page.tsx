"use client";

import React, { useMemo, useState } from "react";
import { Volume2, VolumeX, CheckCircle2, Flame, Clock, Utensils } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { KotStatus } from "@/lib/types";

export default function KitchenPage() {
  const { state, updateKotItemStatus, updateKotStatus } = useRestro();
  const [kitchenFilter, setKitchenFilter] = useState<string>("all");
  const [statusTab, setStatusTab] = useState<KotStatus>("pending");
  const [soundOn, setSoundOn] = useState(true);

  const counts = useMemo(() => {
    const base = { pending: 0, preparing: 0, ready: 0, served: 0 };
    for (const k of state.kots) {
      if (kitchenFilter !== "all" && k.kitchenId !== kitchenFilter) continue;
      base[k.status]++;
    }
    return base;
  }, [state.kots, kitchenFilter]);

  const visibleKots = useMemo(
    () =>
      state.kots
        .filter(
          (k) =>
            (kitchenFilter === "all" || k.kitchenId === kitchenFilter) &&
            k.status === statusTab
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [state.kots, kitchenFilter, statusTab]
  );

  const nextActionLabel: Record<KotStatus, { label: string; next: KotStatus } | null> = {
    pending: { label: "Start Cooking", next: "preparing" },
    preparing: { label: "Mark Ready", next: "ready" },
    ready: { label: "Serve All", next: "served" },
    served: null,
  };

  return (
    <AppShell searchPlaceholder="Kitchen tickets update live...">
      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Kitchen Display (KOT)</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Oldest first. Start, mark Ready, or Serve individual items or full KOT tickets.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Select
              size="sm"
              className="w-40"
              ariaLabel="Filter Kitchen Station"
              value={kitchenFilter}
              onChange={setKitchenFilter}
              options={[
                { value: "all", label: "All Kitchens" },
                ...state.kitchens.map((k) => ({ value: k.id, label: k.name })),
              ]}
            />

            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                soundOn
                  ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
              }`}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundOn ? "Sound On" : "Muted"}
            </button>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="grid grid-cols-4 gap-2.5">
          {(
            [
              { id: "pending", label: "Pending", icon: Clock },
              { id: "preparing", label: "Preparing", icon: Flame },
              { id: "ready", label: "Ready", icon: CheckCircle2 },
              { id: "served", label: "Served", icon: Utensils },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = statusTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusTab(t.id)}
                className={`flex flex-col items-center justify-center rounded-lg border p-3 transition-colors ${
                  active
                    ? "border-[var(--pos-primary)] bg-[var(--pos-primary)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </div>
                <span className="mt-1 text-xl font-bold tabular-nums">{counts[t.id]}</span>
              </button>
            );
          })}
        </div>

        {/* KOT Cards */}
        {visibleKots.length === 0 ? (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center text-sm text-[var(--text-muted)]">
            No KOT tickets in <strong>{statusTab}</strong> status.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleKots.map((kot) => {
              const station = state.kitchens.find((k) => k.id === kot.kitchenId)?.name ?? "Kitchen";
              const bulk = nextActionLabel[kot.status];
              return (
                <div
                  key={kot.id}
                  className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-3">
                      <div>
                        <div className="text-sm font-bold">
                          {kot.kotNo} · {station}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {kot.invoiceNo} — {kot.orderType}
                          {kot.tableName ? ` (${kot.tableName})` : ""} ·{" "}
                          {new Date(kot.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                      <span className="rounded-full bg-[var(--pos-primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pos-primary)] tabular-nums">
                        {kot.items.length} items
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      {kot.items.map((item) => {
                        const itemAction = nextActionLabel[item.status];
                        return (
                          <div
                            key={item.lineId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold">
                                <span className="text-[var(--pos-primary)] tabular-nums">
                                  {item.qty} ×
                                </span>{" "}
                                {item.name}
                              </div>
                              {(item.variationName || item.modifiers.length > 0 || item.note) && (
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {[item.variationName, ...item.modifiers, item.note]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </div>
                              )}
                            </div>

                            {itemAction ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateKotItemStatus(kot.id, item.lineId, itemAction.next)
                                }
                                className="shrink-0 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--pos-primary)] hover:text-[var(--pos-primary)]"
                              >
                                {itemAction.next === "preparing"
                                  ? "Start"
                                  : itemAction.next === "ready"
                                  ? "Ready"
                                  : "Serve"}
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#22C55E]">
                                Served
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {bulk && (
                    <button
                      type="button"
                      onClick={() => updateKotStatus(kot.id, bulk.next)}
                      className={`h-10 w-full rounded-lg text-xs font-semibold text-white transition-colors ${
                        bulk.next === "served"
                          ? "bg-[#22C55E] hover:bg-[#16A34A]"
                          : "bg-[var(--pos-primary)] hover:bg-[var(--pos-primary-hover)]"
                      }`}
                    >
                      {bulk.label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
