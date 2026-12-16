"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, QrCode, Trash2, Users, X, Calendar, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { Reservation } from "@/lib/types";

function TablesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab: "tables" | "reservations" =
    searchParams.get("tab") === "reservations" ? "reservations" : "tables";
  const setActiveTab = (t: "tables" | "reservations") => {
    router.replace(t === "reservations" ? "/tables?tab=reservations" : "/tables");
  };

  const {
    state,
    saveTable,
    deleteTable,
    releaseTable,
    saveReservation,
    updateReservationStatus,
  } = useRestro();

  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [tblName, setTblName] = useState("");
  const [tblZone, setTblZone] = useState("Outdoor");
  const [tblCap, setTblCap] = useState(4);
  const [qrOpen, setQrOpen] = useState(false);

  const [resModalOpen, setResModalOpen] = useState(false);
  const [resName, setResName] = useState("");
  const [resPhone, setResPhone] = useState("");
  const [resSize, setResSize] = useState(4);
  const [resTableId, setResTableId] = useState("");
  const [resDateTime, setResDateTime] = useState("2026-12-14T20:00");
  const [resNote, setResNote] = useState("");

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tblName.trim()) return;
    saveTable({ name: tblName.trim(), zone: tblZone.trim() || "Main", capacity: tblCap });
    setTblName("");
    setTableModalOpen(false);
  };

  const handleAddReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName.trim() || !resPhone.trim()) return;
    saveReservation({
      customerName: resName.trim(),
      phone: resPhone.trim(),
      partySize: resSize,
      tableId: resTableId || undefined,
      dateTime: resDateTime,
      status: "Confirmed",
      note: resNote.trim() || undefined,
    });
    setResName("");
    setResPhone("");
    setResNote("");
    setResModalOpen(false);
  };

  return (
    <AppShell searchPlaceholder="Tables & Reservations">
      <div className="p-3.5 sm:p-6 space-y-5">
        {/* Single-line compact toolbar on mobile & desktop */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("tables")}
              className={`rounded-lg px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold ${
                activeTab === "tables"
                  ? "bg-[var(--pos-primary)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Tables ({state.tables.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("reservations")}
              className={`rounded-lg px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold ${
                activeTab === "reservations"
                  ? "bg-[var(--pos-primary)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Reservations ({state.reservations.length})
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {activeTab === "tables" ? (
              <>
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  title="QR Codes"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 sm:px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                >
                  <QrCode className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">QR Codes</span>
                  <span className="sm:hidden">QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTableModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-[var(--pos-primary)] px-2.5 sm:px-3.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Add Table</span>
                  <span className="sm:hidden">Add</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setResModalOpen(true)}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-[var(--pos-primary)] px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">New Reservation</span>
                <span className="sm:hidden">New</span>
              </button>
            )}
          </div>
        </div>

        {activeTab === "tables" && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {state.tables.map((tbl) => {
              const running = state.orders.find((o) => o.id === tbl.currentOrderId);
              const occupied = tbl.status === "Occupied";
              return (
                <div
                  key={tbl.id}
                  className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold">{tbl.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          occupied
                            ? "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                            : "bg-emerald-500/12 text-[#16A34A]"
                        }`}
                      >
                        {tbl.status}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{tbl.zone}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="h-3.5 w-3.5" />
                        Capacity {tbl.capacity}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-[var(--text-secondary)]">
                      {running
                        ? `Running: ${running.invoiceNo} (${running.status.replace("_", " ")})`
                        : "No running order"}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {occupied ? (
                      <button
                        type="button"
                        onClick={() => releaseTable(tbl.id)}
                        className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        Mark Available
                      </button>
                    ) : (
                      <Link
                        href="/"
                        className="flex h-9 flex-1 items-center justify-center rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
                      >
                        New Order
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteTable(tbl.id)}
                      aria-label={`Delete ${tbl.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "reservations" && (
          <div className="space-y-3">
            {state.reservations.map((res) => {
              const tableName = state.tables.find((t) => t.id === res.tableId)?.name ?? "Any Table";
              return (
                <div
                  key={res.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{res.customerName}</span>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        {res.phone}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {res.dateTime.replace("T", " ")}
                      </span>
                      <span>· {res.partySize} guests</span>
                      <span>· {tableName}</span>
                    </div>
                    {res.note && (
                      <div className="text-xs text-[var(--text-muted)]">Note: {res.note}</div>
                    )}
                  </div>

                  <Select
                    size="sm"
                    align="right"
                    className="w-36"
                    ariaLabel="Reservation status"
                    value={res.status}
                    onChange={(val) =>
                      updateReservationStatus(res.id, val as Reservation["status"])
                    }
                    options={[
                      { value: "Pending", label: "Pending" },
                      { value: "Confirmed", label: "Confirmed" },
                      { value: "Seated", label: "Seated" },
                      { value: "Cancelled", label: "Cancelled" },
                    ]}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Table Modal */}
      {tableModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddTable}
            className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Add Table</h2>
              <button type="button" onClick={() => setTableModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={tblName}
              onChange={(e) => setTblName(e.target.value)}
              placeholder="Table Name (e.g. Outdoor 10)"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={tblZone}
                onChange={(e) => setTblZone(e.target.value)}
                placeholder="Zone (Outdoor / Indoor)"
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <input
                type="number"
                min={1}
                value={tblCap}
                onChange={(e) => setTblCap(Number(e.target.value))}
                placeholder="Capacity"
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
            </div>
            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white"
            >
              Save Table
            </button>
          </form>
        </div>
      )}

      {/* QR Sheet Modal */}
      {qrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Table QR Links</h2>
              <button type="button" onClick={() => setQrOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Mode:{" "}
              <strong>
                {state.settings.tableQrMode === "customer_menu" ? "Customer QR Menu" : "Staff POS"}
              </strong>
            </p>
            <div className="grid max-h-[55vh] grid-cols-2 gap-3 overflow-y-auto">
              {state.tables.map((t) => (
                <Link
                  key={t.id}
                  href="/qr-menu"
                  className="flex flex-col items-center rounded-lg border border-[var(--border-subtle)] p-3 text-center hover:border-[var(--pos-primary)]"
                >
                  <div className="mb-2 flex h-16 w-16 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                    <QrCode className="h-10 w-10" />
                  </div>
                  <div className="text-xs font-bold">{t.name}</div>
                  <div className="text-[11px] text-[var(--pos-primary)]">Open Guest Menu →</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Reservation Modal */}
      {resModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddReservation}
            className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">New Reservation</h2>
              <button type="button" onClick={() => setResModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Customer Name"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <input
              type="tel"
              required
              value={resPhone}
              onChange={(e) => setResPhone(e.target.value)}
              placeholder="Phone Number"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={resSize}
                onChange={(e) => setResSize(Number(e.target.value))}
                className="h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
              />
              <Select
                ariaLabel="Assign Table"
                value={resTableId}
                onChange={setResTableId}
                options={[
                  { value: "", label: "Any Table" },
                  ...state.tables.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            </div>
            <input
              type="datetime-local"
              value={resDateTime}
              onChange={(e) => setResDateTime(e.target.value)}
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <input
              type="text"
              value={resNote}
              onChange={(e) => setResNote(e.target.value)}
              placeholder="Note (optional)"
              className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--pos-primary)] text-xs font-semibold text-white"
            >
              <CheckCircle2 className="h-4 w-4" />
              Save Reservation
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function TablesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[var(--text-muted)]">Loading...</div>}>
      <TablesContent />
    </Suspense>
  );
}
