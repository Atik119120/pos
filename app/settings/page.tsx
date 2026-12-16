"use client";

import React, { useState } from "react";
import { RotateCcw, Printer, Usb, Wifi, Bluetooth, CheckCircle2, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";
import { StaffRole } from "@/lib/types";
import {
  buildEscPosTestBytes,
  printViaLanBridge,
  printViaWebSerial,
  printViaWebUsb,
} from "@/lib/printer";

export default function SettingsPage() {
  const {
    state,
    updateSettings,
    saveVat,
    toggleVat,
    savePaymentType,
    togglePaymentType,
    saveStaff,
    toggleStaff,
    resetDemoData,
  } = useRestro();

  const { settings } = state;
  const sym = settings.currencySymbol;
  const [tab, setTab] = useState<"general" | "printer" | "memo" | "vat_payment" | "staff" | "audit">("general");
  const [printerTestStatus, setPrinterTestStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testingPrint, setTestingPrint] = useState(false);

  const handleTestPrinter = async () => {
    setTestingPrint(true);
    setPrinterTestStatus(null);
    const bytes = buildEscPosTestBytes(settings);
    let res: { ok: boolean; message: string };
    if (settings.printerConnection === "usb") {
      res = await printViaWebUsb(bytes);
    } else if (settings.printerConnection === "serial") {
      res = await printViaWebSerial(bytes, settings.printerBaudRate);
    } else if (settings.printerConnection === "lan") {
      res = await printViaLanBridge(bytes, settings.printerLanIp, settings.printerLanPort);
    } else {
      window.print();
      res = { ok: true, message: "Browser print dialog triggered." };
    }
    setPrinterTestStatus({ ok: res.ok, msg: res.message });
    setTestingPrint(false);
  };

  const [vatName, setVatName] = useState("");
  const [vatPct, setVatPct] = useState("5");
  const [payName, setPayName] = useState("");

  const [stName, setStName] = useState("");
  const [stEmail, setStEmail] = useState("");
  const [stPhone, setStPhone] = useState("");
  const [stPin, setStPin] = useState("");
  const [stRole, setStRole] = useState<StaffRole>("Cashier");

  const latestOrder = state.orders[0];

  return (
    <AppShell searchPlaceholder="General, Thermal Memo, VAT, Payment Types & Staff">
      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {(
              [
                { id: "general", label: "General & POS Flags" },
                { id: "printer", label: "POS Printer Setup" },
                { id: "memo", label: "Thermal Memo & Preview" },
                { id: "vat_payment", label: "VAT & Payment Types" },
                { id: "staff", label: "Staff & Roles" },
                { id: "audit", label: "Audit Log" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  tab === t.id ? "bg-[var(--pos-primary)] text-white" : "text-[var(--text-secondary)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>

        {/* General & POS Behavior */}
        {tab === "general" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <h2 className="text-sm font-bold">General Settings</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                    Restaurant Name
                  </label>
                  <input
                    type="text"
                    value={settings.restaurantName}
                    onChange={(e) => updateSettings({ restaurantName: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                    Currency Symbol
                  </label>
                  <input
                    type="text"
                    value={settings.currencySymbol}
                    onChange={(e) => updateSettings({ currencySymbol: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
              </div>
              <div className="text-xs">
                <label className="mb-1 block font-medium text-[var(--text-secondary)]">Address</label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => updateSettings({ address: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                />
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-[var(--text-secondary)]">Phone</label>
                  <input
                    type="text"
                    value={settings.phone}
                    onChange={(e) => updateSettings({ phone: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                    Default VAT %
                  </label>
                  <input
                    type="number"
                    value={settings.defaultVatPercent}
                    onChange={(e) => updateSettings({ defaultVatPercent: Number(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                    Delivery Charge
                  </label>
                  <input
                    type="number"
                    value={settings.deliveryCharge}
                    onChange={(e) => updateSettings({ deliveryCharge: Number(e.target.value) })}
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
              </div>
              <div className="text-xs">
                <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                  Invoice Footer Text
                </label>
                <input
                  type="text"
                  value={settings.invoiceFooter}
                  onChange={(e) => updateSettings({ invoiceFooter: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-sm font-bold">POS & Table Workflow Flags</h2>
              {[
                {
                  key: "waiterSimplePos" as const,
                  title: "Waiter Simple POS (mobile)",
                  desc: "Waiters get a simplified POS: no category filters, full-width search, auto token instead of tables.",
                },
                {
                  key: "tableManagement" as const,
                  title: "Table Management",
                  desc: "Show Table selector on Dine In orders and track Occupied / Available table states.",
                },
                {
                  key: "dineInRequiresTable" as const,
                  title: "Dine In must have a table",
                  desc: "If unticked, selecting a table on Dine In is optional.",
                },
              ].map((flag) => (
                <label key={flag.key} className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings[flag.key]}
                    onChange={(e) => updateSettings({ [flag.key]: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-[var(--pos-primary)]"
                  />
                  <div>
                    <div className="text-xs font-semibold">{flag.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{flag.desc}</div>
                  </div>
                </label>
              ))}

              <div className="pt-2 space-y-1.5 text-xs">
                <div className="font-semibold">Table QR opens</div>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={settings.tableQrMode === "customer_menu"}
                      onChange={() => updateSettings({ tableQrMode: "customer_menu" })}
                      className="accent-[var(--pos-primary)]"
                    />
                    Customer menu (guests order)
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={settings.tableQrMode === "staff_pos"}
                      onChange={() => updateSettings({ tableQrMode: "staff_pos" })}
                      className="accent-[var(--pos-primary)]"
                    />
                    Staff POS
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* POS Printer Connectivity Setup */}
        {tab === "printer" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
              <h2 className="text-sm font-bold">Thermal Printer Connection Mode</h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    { id: "lan", label: "LAN / Wi-Fi IP", icon: Wifi },
                    { id: "usb", label: "USB (WebUSB)", icon: Usb },
                    { id: "serial", label: "Bluetooth / Serial", icon: Bluetooth },
                    { id: "browser", label: "Browser Dialog", icon: Printer },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = settings.printerConnection === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => updateSettings({ printerConnection: mode.id })}
                      className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 font-semibold transition-colors ${
                        active
                          ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                          : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {settings.printerConnection === "lan" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium">Counter Printer LAN IP</label>
                    <input
                      type="text"
                      value={settings.printerLanIp}
                      onChange={(e) => updateSettings({ printerLanIp: e.target.value })}
                      placeholder="192.168.1.200"
                      className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">TCP Port</label>
                    <input
                      type="number"
                      value={settings.printerLanPort}
                      onChange={(e) => updateSettings({ printerLanPort: Number(e.target.value) })}
                      className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-medium">Kitchen KOT Printer IP (Optional)</label>
                    <input
                      type="text"
                      value={settings.kitchenPrinterIp}
                      onChange={(e) => updateSettings({ kitchenPrinterIp: e.target.value })}
                      placeholder="e.g. 192.168.1.201 (leave empty to print KOT on counter printer)"
                      className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                    />
                  </div>
                </div>
              )}

              {settings.printerConnection === "serial" && (
                <div>
                  <label className="mb-1 block font-medium">Serial / Bluetooth Baud Rate</label>
                  <Select
                    ariaLabel="Baud Rate"
                    value={String(settings.printerBaudRate)}
                    onChange={(v) => updateSettings({ printerBaudRate: Number(v) })}
                    options={[
                      { value: "9600", label: "9600 bps (Standard Thermal)" },
                      { value: "19200", label: "19200 bps" },
                      { value: "38400", label: "38400 bps" },
                      { value: "115200", label: "115200 bps (High Speed)" },
                    ]}
                  />
                </div>
              )}

              <div className="space-y-2.5 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoPrintOnSave}
                    onChange={(e) => updateSettings({ autoPrintOnSave: e.target.checked })}
                    className="h-4 w-4 accent-[var(--pos-primary)]"
                  />
                  <span>Auto-send ESC/POS print when order is placed</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.openCashDrawer}
                    onChange={(e) => updateSettings({ openCashDrawer: e.target.checked })}
                    className="h-4 w-4 accent-[var(--pos-primary)]"
                  />
                  <span>Trigger RJ11 Cash Drawer kick pulse after printing</span>
                </label>
              </div>

              {printerTestStatus && (
                <div
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium ${
                    printerTestStatus.ok
                      ? "bg-emerald-500/12 text-[#16A34A]"
                      : "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                  }`}
                >
                  {printerTestStatus.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{printerTestStatus.msg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={testingPrint}
                onClick={handleTestPrinter}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--pos-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--pos-primary-hover)] disabled:opacity-50"
              >
                <Printer className="h-4 w-4" />
                {testingPrint ? "Testing Connection..." : "Run Test Print (ESC/POS)"}
              </button>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs">
              <h2 className="text-sm font-bold">How Restaurant Printer Connectivity Works</h2>
              <div className="space-y-2.5 text-[var(--text-secondary)] leading-relaxed">
                <p>
                  <strong>1. LAN / Wi-Fi Printer (Recommended for Kitchen + Counter):</strong> Connect
                  any 80mm/56mm Ethernet or Wi-Fi thermal printer (Epson, Xprinter, Rongta) to the
                  same router, enter its static IP (port <code>9100</code>), and AstroPOS dispatches
                  raw ESC/POS bytes directly via <code>/api/print</code> without any popup dialog.
                </p>
                <p>
                  <strong>2. Direct USB (WebUSB):</strong> Plug a USB thermal printer into your PC or
                  Android tablet (OTG) using Chrome/Edge and pair once — instant 1-click printing &
                  auto-cut.
                </p>
                <p>
                  <strong>3. Bluetooth / Serial:</strong> Pair your Bluetooth thermal printer in OS
                  settings (COM/Serial port) and select it via Web Serial at <code>9600</code> baud.
                </p>
                <p>
                  <strong>4. Browser Print Fallback:</strong> Works anywhere with AirPrint / Windows
                  spooler using our 80mm/56mm print stylesheet.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Thermal Memo Settings & Live Preview */}
        {tab === "memo" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
              <h2 className="text-sm font-bold">Thermal Receipt & KOT Settings</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium">Paper Size</label>
                  <Select
                    ariaLabel="Paper Size"
                    value={settings.memoPaperSize}
                    onChange={(v) => updateSettings({ memoPaperSize: v as "80mm" | "56mm" })}
                    options={[
                      { value: "80mm", label: "80mm Thermal" },
                      { value: "56mm", label: "56mm Compact" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Extra Header Line</label>
                  <input
                    type="text"
                    value={settings.extraHeaderLine}
                    onChange={(e) => updateSettings({ extraHeaderLine: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium">Powered By Label</label>
                  <input
                    type="text"
                    value={settings.poweredByText}
                    onChange={(e) => updateSettings({ poweredByText: e.target.value })}
                    placeholder="Powered by"
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                {[
                  { key: "showLogoOnMemo" as const, label: "Show logo on memo" },
                  { key: "bwThermalMode" as const, label: "Black & white thermal logo" },
                  { key: "showCustomerOnMemo" as const, label: "Show Customer" },
                  { key: "showOrderTypeOnMemo" as const, label: "Show Order type / table" },
                  { key: "showServedByOnMemo" as const, label: "Show Served by" },
                  { key: "showUnitPriceOnMemo" as const, label: "Unit price column" },
                  { key: "showMemoPopupOnSave" as const, label: "Show memo pop-up on save" },
                  { key: "printKotWithInvoice" as const, label: "Print KOT token with invoice" },
                  { key: "showPoweredByOnMemo" as const, label: "Show Powered by AstroPOS" },
                ].map((c) => (
                  <label key={c.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings[c.key]}
                      onChange={(e) => updateSettings({ [c.key]: e.target.checked })}
                      className="h-4 w-4 accent-[var(--pos-primary)]"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Live Preview */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6">
              <div className="mb-3 text-xs font-semibold text-[var(--text-muted)]">
                Live Preview (Latest Order)
              </div>
              <div
                className={`mx-auto ${
                  settings.memoPaperSize === "56mm" ? "max-w-[240px]" : "max-w-[320px]"
                } rounded-lg border border-slate-200 bg-white p-4 text-slate-900 text-xs`}
              >
                <div className="text-center border-b border-dashed border-slate-300 pb-2">
                  {settings.showLogoOnMemo && settings.logoUrl && (
                    <img
                      src={settings.logoUrl}
                      alt={settings.restaurantName}
                      className={`mx-auto mb-1 h-14 w-auto object-contain ${
                        settings.bwThermalMode ? "grayscale contrast-125" : ""
                      }`}
                    />
                  )}
                  <div className="text-sm font-bold">{settings.restaurantName}</div>
                  {settings.extraHeaderLine && (
                    <div className="text-[10px] text-slate-500">{settings.extraHeaderLine}</div>
                  )}
                  <div className="text-[11px]">{settings.address}</div>
                  <div className="text-[11px]">{settings.phone}</div>
                </div>
                {latestOrder && (
                  <div className="py-2 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span>Invoice</span>
                      <span className="font-semibold">{latestOrder.invoiceNo}</span>
                    </div>
                    {settings.showCustomerOnMemo && (
                      <div className="flex justify-between">
                        <span>Customer</span>
                        <span>{latestOrder.customerName}</span>
                      </div>
                    )}
                    {settings.showOrderTypeOnMemo && (
                      <div className="flex justify-between">
                        <span>Type</span>
                        <span>{latestOrder.type}</span>
                      </div>
                    )}
                    <div className="border-t border-dashed border-slate-300 my-1.5 pt-1.5 flex justify-between font-bold text-xs">
                      <span>TOTAL</span>
                      <span>{formatCurrency(latestOrder.total, sym)}</span>
                    </div>
                  </div>
                )}
                <div className="border-t border-dashed border-slate-300 pt-2 text-center text-[11px] text-slate-600">
                  {settings.invoiceFooter}
                </div>
                {settings.showPoweredByOnMemo && (
                  <div className="mt-2 flex items-center justify-center gap-1.5 border-t border-dotted border-slate-300 pt-2 text-[10px] text-slate-500">
                    <span>{settings.poweredByText || "Powered by"}</span>
                    <img
                      src={settings.bwThermalMode ? "/astropixel-logo-mono.png" : "/astropixel-logo-dark.png"}
                      alt="astropixel"
                      className="h-3.5 w-auto object-contain"
                    />
                    <span className="font-semibold text-slate-700">· AstroPOS</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VAT & Payment Types */}
        {tab === "vat_payment" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-sm font-bold">VAT Rates</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!vatName.trim()) return;
                  saveVat(vatName.trim(), Number(vatPct) || 0);
                  setVatName("");
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={vatName}
                  onChange={(e) => setVatName(e.target.value)}
                  placeholder="Name (e.g. Standard 5%)"
                  className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
                />
                <input
                  type="number"
                  value={vatPct}
                  onChange={(e) => setVatPct(e.target.value)}
                  className="h-9 w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
                />
                <button type="submit" className="h-9 rounded-lg bg-[var(--pos-primary)] px-3.5 text-xs font-semibold text-white">
                  Add
                </button>
              </form>
              <div className="space-y-2 text-xs">
                {state.vats.map((v) => (
                  <div key={v.id} className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2">
                    <span className="font-semibold">
                      {v.name} ({v.percent}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleVat(v.id)}
                      className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 font-semibold"
                    >
                      {v.active ? "Active" : "Inactive"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-sm font-bold">Payment Types</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!payName.trim()) return;
                  savePaymentType(payName.trim());
                  setPayName("");
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={payName}
                  onChange={(e) => setPayName(e.target.value)}
                  placeholder="New payment type (e.g. Nagad)"
                  className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
                />
                <button type="submit" className="h-9 rounded-lg bg-[var(--pos-primary)] px-3.5 text-xs font-semibold text-white">
                  Add
                </button>
              </form>
              <div className="space-y-2 text-xs">
                {state.paymentTypes.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2">
                    <span className="font-semibold">{p.name}</span>
                    <button
                      type="button"
                      onClick={() => togglePaymentType(p.id)}
                      className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 font-semibold"
                    >
                      {p.active ? "Active" : "Disabled"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Staff */}
        {tab === "staff" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!stName.trim() || !stEmail.trim() || !stPin.trim()) return;
                saveStaff({
                  name: stName.trim(),
                  email: stEmail.trim().toLowerCase(),
                  phone: stPhone.trim(),
                  pin: stPin.trim(),
                  role: stRole,
                  active: true,
                });
                setStName("");
                setStEmail("");
                setStPhone("");
                setStPin("");
              }}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold">Add Staff Member</h2>
              <input
                type="text"
                required
                value={stName}
                onChange={(e) => setStName(e.target.value)}
                placeholder="Full Name"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              />
              <input
                type="email"
                required
                value={stEmail}
                onChange={(e) => setStEmail(e.target.value)}
                placeholder="Login Email Address"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="password"
                  required
                  value={stPin}
                  onChange={(e) => setStPin(e.target.value)}
                  placeholder="Password"
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                />
                <input
                  type="tel"
                  value={stPhone}
                  onChange={(e) => setStPhone(e.target.value)}
                  placeholder="Mobile (optional)"
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                />
              </div>
              <Select
                ariaLabel="Staff Role"
                value={stRole}
                onChange={(v) => setStRole(v as StaffRole)}
                options={[
                  { value: "Cashier", label: "Cashier" },
                  { value: "Waiter", label: "Waiter" },
                  { value: "Chef", label: "Chef" },
                  { value: "Manager", label: "Manager" },
                  { value: "Admin", label: "Admin" },
                ]}
              />
              <button type="submit" className="h-10 w-full rounded-lg bg-[var(--pos-primary)] font-semibold text-white">
                Add Staff
              </button>
            </form>

            <div className="lg:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {state.staff.map((st) => (
                <div
                  key={st.id}
                  className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{st.name}</span>
                      <span className="rounded-full bg-[var(--pos-primary-soft)] px-2.5 py-0.5 font-semibold text-[var(--pos-primary)]">
                        {st.role}
                      </span>
                    </div>
                    <div className="mt-1 text-[var(--text-muted)]">{st.email}</div>
                    <div className="text-[var(--text-muted)]">{st.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStaff(st.id)}
                    className="h-8 rounded-lg border border-[var(--border-subtle)] font-semibold"
                  >
                    {st.active ? "Active (Deactivate)" : "Inactive (Activate)"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Audit Log */}
        {tab === "audit" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {state.auditLogs.map((al) => (
                  <tr key={al.id}>
                    <td className="px-4 py-3">{al.createdAt.replace("T", " ")}</td>
                    <td className="px-4 py-3 font-semibold">{al.actor}</td>
                    <td className="px-4 py-3">{al.action}</td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{al.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
