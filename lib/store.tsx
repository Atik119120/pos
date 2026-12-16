"use client";

import React, { createContext, useContext, useEffect, useCallback, useState, useSyncExternalStore } from "react";
import { initialSeedState } from "./seed";
import {
  Coupon,
  FinanceEntry,
  KotStatus,
  KotTicket,
  Locale,
  MenuItem,
  ModifierGroup,
  Order,
  OrderItem,
  OrderItemModifier,
  OrderType,
  Party,
  PosSettings,
  PurchaseRecord,
  RawMaterial,
  Reservation,
  RestaurantTable,
  RestroState,
  StaffMember,
} from "./types";

const STORAGE_KEY = "restro_pos_state_v6";

export interface PlaceOrderInput {
  idempotencyKey: string;
  type: OrderType;
  source: "POS" | "QR";
  tableId?: string;
  customerId?: string;
  customerName?: string;
  items: {
    item: MenuItem;
    qty: number;
    variationName?: string;
    unitPrice: number;
    modifiers: OrderItemModifier[];
    note?: string;
  }[];
  couponCode?: string;
  discountOverride?: number;
  paymentMethod: string; // Cash | Card | bKash | Due | OpenBill | Pay at Counter
  paidAmount: number;
  tenderedAmount?: number;
}

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface RestroContextValue {
  state: RestroState;
  hydrated: boolean;
  authReady: boolean;
  activeStaff: StaffMember;
  setLocale: (locale: Locale) => void;
  toggleSidebar: () => void;
  setActiveStaff: (staffId: string) => void;
  loginWithEmail: (email: string, password: string) => Promise<ActionResult<StaffMember>>;
  logout: () => Promise<void>;
  resetDemoData: () => Promise<void>;

  // Orders & POS
  placeOrder: (input: PlaceOrderInput) => ActionResult<Order>;
  appendOrderItems: (
    orderId: string,
    items: PlaceOrderInput["items"]
  ) => ActionResult<Order>;
  acceptQrOrder: (orderId: string) => ActionResult<Order>;
  rejectQrOrder: (orderId: string, reason?: string) => void;
  collectOrderPayment: (
    orderId: string,
    method: string,
    amount: number,
    tenderedAmount?: number
  ) => ActionResult<Order>;
  markOrderPrinted: (orderId: string, kind: "bill" | "receipt") => ActionResult<Order>;
  voidOrder: (orderId: string, reason: string) => ActionResult;
  releaseTable: (tableId: string) => void;

  // Kitchen (KOT)
  updateKotItemStatus: (kotId: string, lineId: string, status: KotStatus) => void;
  updateKotStatus: (kotId: string, status: KotStatus) => void;

  // Tables & Reservations
  saveTable: (table: Omit<RestaurantTable, "id" | "status"> & { id?: string }) => void;
  deleteTable: (id: string) => void;
  saveReservation: (res: Omit<Reservation, "id"> & { id?: string }) => void;
  updateReservationStatus: (id: string, status: Reservation["status"]) => void;

  // Catalog
  saveMenuItem: (item: Omit<MenuItem, "id" | "serial"> & { id?: string; serial?: number }) => void;
  toggleMenuItemStock: (id: string) => void;
  deleteMenuItem: (id: string) => void;
  saveMenuGroup: (name: string, id?: string) => void;
  toggleMenuGroup: (id: string) => void;
  saveCategory: (name: string, menuId: string, id?: string) => void;
  toggleCategory: (id: string) => void;
  saveModifierGroup: (
    group: Omit<ModifierGroup, "id"> & { id?: string },
    productIds?: string[]
  ) => void;
  deleteModifierGroup: (id: string) => void;
  saveKitchenStation: (name: string, id?: string) => void;
  toggleKitchenStation: (id: string) => void;
  deleteKitchenStation: (id: string) => void;

  // Inventory & Purchases
  saveRawMaterial: (mat: Omit<RawMaterial, "id"> & { id?: string }) => void;
  recordPurchase: (input: {
    supplierId: string;
    invoiceNo: string;
    items: { materialId: string; qty: number; unitCost: number }[];
    paid: number;
  }) => ActionResult<PurchaseRecord>;
  recordStockIssue: (input: {
    materialId: string;
    type: "ISSUE" | "WASTE";
    qty: number;
    kitchenId?: string;
    note?: string;
  }) => ActionResult;

  // Parties, Finance, Coupons & Shifts
  saveParty: (party: Omit<Party, "id"> & { id?: string }) => void;
  collectCustomerDue: (orderId: string, amount: number, method: string) => ActionResult;
  addFinanceEntry: (entry: Omit<FinanceEntry, "id">) => void;
  addFinanceCategory: (kind: "Income" | "Expense", name: string) => void;
  saveCoupon: (coupon: Omit<Coupon, "id"> & { id?: string }) => void;
  toggleCoupon: (id: string) => void;
  closeAndReopenShift: (countedCash: number) => void;

  // Setup & Settings
  updateSettings: (patch: Partial<PosSettings>) => void;
  saveVat: (name: string, percent: number) => void;
  toggleVat: (id: string) => void;
  savePaymentType: (name: string) => void;
  togglePaymentType: (id: string) => void;
  saveStaff: (member: Omit<StaffMember, "id"> & { id?: string }) => void;
  toggleStaff: (id: string) => void;
}

const RestroContext = createContext<RestroContextValue | null>(null);

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString().slice(0, 19);
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

let memoryState: RestroState | null = null;
let syncChain: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function enqueueServerSync(next: RestroState) {
  if (typeof window === "undefined") return;
  syncChain = syncChain
    .then(async () => {
      await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: next }),
        keepalive: true,
      });
    })
    .catch(() => {
      // ignore transient offline errors; next mutation or reload recovers
    });
}

function replaceLocalState(next: RestroState) {
  memoryState = { ...next, theme: "light" };
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
    }
  } catch {
    // ignore quota errors
  }
  listeners.forEach((l) => l());
}

function readPersistedState(): RestroState {
  if (memoryState) return memoryState;
  if (typeof window === "undefined") return initialSeedState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RestroState;
      if (parsed && parsed.items && parsed.settings) {
        parsed.theme = "light";
        // Require verified server SQLite session cookie before treating session as logged in
        parsed.loggedIn = false;
        memoryState = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  memoryState = initialSeedState;
  return initialSeedState;
}

function subscribeStore(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getServerSnapshot(): RestroState {
  return initialSeedState;
}

function setState(
  updater: RestroState | ((prev: RestroState) => RestroState),
  options?: { skipSync?: boolean }
) {
  const prev = readPersistedState();
  const next = typeof updater === "function" ? updater(prev) : updater;
  memoryState = next;
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore quota errors
  }
  const hasNewQrOrder =
    !next.loggedIn && next.orders.length > prev.orders.length && next.orders[0]?.source === "QR";
  if (!options?.skipSync && (next.loggedIn || hasNewQrOrder)) {
    enqueueServerSync(next);
  }
  listeners.forEach((l) => l());
}

export function RestroProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribeStore, readPersistedState, getServerSnapshot);
  const hydrated = typeof window !== "undefined";
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        const data = (await res.json()) as {
          ok?: boolean;
          loggedIn?: boolean;
          state?: RestroState;
        };
        if (!active) return;
        if (res.ok && data?.ok && data.state) {
          replaceLocalState({
            ...data.state,
            loggedIn: Boolean(data.loggedIn),
          });
        }
      } catch {
        // Keep seed fallback if offline
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeStaff =
    state.staff.find((s) => s.id === state.activeStaffId) ??
    state.staff[0] ??
    initialSeedState.staff[0];

  const setLocale = useCallback((locale: Locale) => {
    setState((prev) => ({ ...prev, locale }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setState((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }));
  }, []);

  const setActiveStaff = useCallback((staffId: string) => {
    setState((prev) => ({ ...prev, activeStaffId: staffId, loggedIn: true }));
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<ActionResult<StaffMember>> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        return { ok: false, error: "Enter a valid email address." };
      }
      if (!password.trim()) {
        return { ok: false, error: "Enter your password." };
      }
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          user?: StaffMember;
        };
        if (!res.ok || !data.ok || !data.user) {
          return { ok: false, error: data.error ?? "Invalid email or password." };
        }
        const stateRes = await fetch("/api/state", { cache: "no-store" });
        const stateJson = (await stateRes.json()) as {
          ok?: boolean;
          state?: RestroState;
        };
        if (stateRes.ok && stateJson?.ok && stateJson.state) {
          replaceLocalState({
            ...stateJson.state,
            loggedIn: true,
            activeStaffId: data.user.id,
          });
        } else {
          replaceLocalState({
            ...readPersistedState(),
            loggedIn: true,
            activeStaffId: data.user.id,
          });
        }
        return { ok: true, data: data.user };
      } catch {
        return { ok: false, error: "Unable to connect to the server." };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setState((prev) => ({ ...prev, loggedIn: false }), { skipSync: true });
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore offline error
    }
  }, []);

  const resetDemoData = useCallback(async () => {
    try {
      const res = await fetch("/api/state/reset", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; state?: RestroState };
      if (res.ok && data.ok && data.state) {
        replaceLocalState(data.state);
        return;
      }
    } catch {
      // fallback to local seed if offline
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    replaceLocalState({ ...initialSeedState, loggedIn: readPersistedState().loggedIn });
  }, []);

  const placeOrder = useCallback(
    (input: PlaceOrderInput): ActionResult<Order> => {
      if (input.items.length === 0) {
        return { ok: false, error: "Add at least one item to place an order." };
      }

      const existing = state.orders.find((o) => o.idempotencyKey === input.idempotencyKey);
      if (existing) {
        return { ok: true, data: existing };
      }

      if (
        input.type === "Dine In" &&
        state.settings.tableManagement &&
        state.settings.dineInRequiresTable &&
        !input.tableId
      ) {
        return { ok: false, error: "Please select a table for Dine In orders." };
      }

      const subtotal = input.items.reduce((sum, entry) => {
        const modSum = entry.modifiers.reduce((ms, m) => ms + m.price, 0);
        return sum + (entry.unitPrice + modSum) * entry.qty;
      }, 0);

      let discount = input.discountOverride ?? 0;
      let appliedCoupon: string | undefined;
      if (input.couponCode) {
        const cp = state.coupons.find(
          (c) => c.active && c.code.toUpperCase() === input.couponCode!.trim().toUpperCase()
        );
        if (cp && subtotal >= cp.minOrder) {
          discount =
            cp.type === "percent" ? Math.round((subtotal * cp.value) / 100) : cp.value;
          appliedCoupon = cp.code;
        }
      }
      discount = Math.min(discount, subtotal);

      const vatRate = state.settings.defaultVatPercent;
      const taxable = Math.max(0, subtotal - discount);
      const vatAmount = Math.round((taxable * vatRate) / 100);
      const deliveryCharge = input.type === "Delivery" ? state.settings.deliveryCharge : 0;
      const total = taxable + vatAmount + deliveryCharge;

      const isOpenBill = input.paymentMethod === "OpenBill";
      const isPayLater = input.paymentMethod === "Due";
      const isQrPayAtCounter = input.source === "QR" && input.paymentMethod === "Pay at Counter";
      const paidAmount =
        isOpenBill || isPayLater || isQrPayAtCounter ? 0 : Math.min(total, input.paidAmount);
      const dueAmount =
        isOpenBill || isQrPayAtCounter ? 0 : Math.max(0, total - paidAmount);
      const tendered =
        paidAmount > 0
          ? Math.max(paidAmount, input.tenderedAmount ?? paidAmount)
          : undefined;
      const changeAmount =
        tendered !== undefined ? Math.max(0, tendered - paidAmount) : undefined;

      if (dueAmount > 0 && !input.customerId) {
        return {
          ok: false,
          error:
            "Credit/Due orders require selecting a registered customer with a phone number (Walk-in credit is blocked).",
        };
      }

      const nextInvNum = 2132 + state.orders.length;
      const invoiceNo = `INV-${String(nextInvNum).padStart(6, "0")}`;
      const orderId = uid("ord");
      const createdAt = nowIso();
      const table = state.tables.find((t) => t.id === input.tableId);
      const customer = state.parties.find((p) => p.id === input.customerId);

      const orderItems: OrderItem[] = input.items.map((entry) => ({
        lineId: uid("ln"),
        itemId: entry.item.id,
        name: entry.item.name,
        image: entry.item.image,
        kitchenId: entry.item.kitchenId,
        variationName: entry.variationName,
        unitPrice: entry.unitPrice,
        qty: entry.qty,
        modifiers: entry.modifiers,
        note: entry.note,
        kotStatus: "pending",
      }));

      const newOrder: Order = {
        id: orderId,
        invoiceNo,
        idempotencyKey: input.idempotencyKey,
        type: input.type,
        source: input.source,
        tableId: table?.id,
        tableName: table?.name,
        customerId: customer?.id,
        customerName:
          customer?.name ?? input.customerName ?? (table ? `Guest (${table.name})` : "Walk-in"),
        status: input.source === "QR" ? "qr_pending" : "pending",
        isOpenBill,
        items: orderItems,
        subtotal,
        discount,
        couponCode: appliedCoupon,
        vatRate,
        vatAmount,
        deliveryCharge,
        total,
        paidAmount,
        dueAmount,
        tenderedAmount: tendered,
        changeAmount,
        payments:
          paidAmount > 0
            ? [
                {
                  id: uid("pay"),
                  method: input.paymentMethod,
                  amount: paidAmount,
                  tenderedAmount: tendered,
                  changeAmount,
                  paidAt: createdAt,
                },
              ]
            : [],
        createdBy: input.source === "QR" ? "QR Menu" : activeStaff.name,
        createdAt,
      };

      // Group items by kitchen station for KOT dispatch (immediate for POS, deferred until accept for QR)
      const newKots: KotTicket[] = [];
      if (input.source === "POS") {
        const byKitchen = new Map<string, OrderItem[]>();
        for (const oi of orderItems) {
          const list = byKitchen.get(oi.kitchenId) ?? [];
          list.push(oi);
          byKitchen.set(oi.kitchenId, list);
        }
        let kotSeq = 2592 + state.kots.length;
        byKitchen.forEach((kItems, kitchenId) => {
          newKots.push({
            id: uid("kot"),
            kotNo: `KOT-${String(kotSeq++).padStart(6, "0")}`,
            orderId,
            invoiceNo,
            orderType: input.type,
            tableName: table?.name,
            kitchenId,
            status: "pending",
            items: kItems.map((ki) => ({
              lineId: ki.lineId,
              name: ki.name,
              qty: ki.qty,
              variationName: ki.variationName,
              modifiers: ki.modifiers.map((m) => m.name),
              note: ki.note,
              status: "pending",
            })),
            createdAt,
          });
        });
      }

      setState((prev) => {
        // Deduct recipe raw materials if configured
        const updatedMaterials = [...prev.rawMaterials];
        const newMovements = [...prev.stockMovements];

        if (input.source === "POS") {
          for (const entry of input.items) {
            if (!entry.item.recipe) continue;
            for (const r of entry.item.recipe) {
              const idx = updatedMaterials.findIndex((m) => m.id === r.materialId);
              if (idx >= 0) {
                const deduct = Number((r.qty * entry.qty).toFixed(3));
                updatedMaterials[idx] = {
                  ...updatedMaterials[idx],
                  stockQty: Math.max(0, Number((updatedMaterials[idx].stockQty - deduct).toFixed(3))),
                };
                newMovements.unshift({
                  id: uid("sm"),
                  materialId: r.materialId,
                  type: "SALE_DEDUCT",
                  qty: deduct,
                  unitCost: updatedMaterials[idx].unitCost,
                  totalCost: Math.round(deduct * updatedMaterials[idx].unitCost),
                  kitchenId: entry.item.kitchenId,
                  note: `${invoiceNo} (${entry.item.name})`,
                  createdAt,
                });
              }
            }
          }
        }

        const updatedTables = prev.tables.map((t) =>
          t.id === table?.id ? { ...t, status: "Occupied" as const, currentOrderId: orderId } : t
        );

        const updatedParties = prev.parties.map((p) =>
          p.id === customer?.id && dueAmount > 0
            ? { ...p, currentDue: p.currentDue + dueAmount }
            : p
        );

        const newTransactions =
          paidAmount > 0
            ? [
                {
                  id: uid("tx"),
                  date: createdAt,
                  direction: "IN" as const,
                  source: "Sale" as const,
                  amount: paidAmount,
                  paymentMethod: input.paymentMethod,
                  note: `Sale ${invoiceNo}`,
                },
                ...prev.transactions,
              ]
            : prev.transactions;

        const updatedShifts = prev.shifts.map((s) =>
          s.status === "Open" && input.paymentMethod === "Cash" && paidAmount > 0
            ? { ...s, expectedCash: s.expectedCash + paidAmount }
            : s
        );

        return {
          ...prev,
          orders: [newOrder, ...prev.orders],
          kots: [...newKots, ...prev.kots],
          tables: updatedTables,
          parties: updatedParties,
          rawMaterials: updatedMaterials,
          stockMovements: newMovements,
          transactions: newTransactions,
          shifts: updatedShifts,
          auditLogs: [
            {
              id: uid("al"),
              actor: newOrder.createdBy,
              action: "ORDER_CREATED",
              detail: `${invoiceNo} (${input.type}) — ${prev.settings.currencySymbol}${total}`,
              createdAt,
            },
            ...prev.auditLogs,
          ],
        };
      });

      return { ok: true, data: newOrder };
    },
    [state.orders, state.settings, state.coupons, state.tables, state.parties, state.kots.length, activeStaff.name]
  );

  const appendOrderItems = useCallback(
    (orderId: string, extraItems: PlaceOrderInput["items"]): ActionResult<Order> => {
      if (extraItems.length === 0) {
        return { ok: false, error: "Select at least one dish to add." };
      }
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: "Running order not found." };
      if (target.status === "cancelled") {
        return { ok: false, error: "Cannot add items to a cancelled order." };
      }

      const createdAt = nowIso();
      const addedLines: OrderItem[] = extraItems.map((entry) => ({
        lineId: uid("ln"),
        itemId: entry.item.id,
        name: entry.item.name,
        image: entry.item.image,
        kitchenId: entry.item.kitchenId,
        variationName: entry.variationName,
        unitPrice: entry.unitPrice,
        qty: entry.qty,
        modifiers: entry.modifiers,
        note: entry.note,
        kotStatus: "pending",
      }));

      const mergedItems = [...target.items, ...addedLines];
      const newSubtotal = mergedItems.reduce((sum, line) => {
        const modSum = line.modifiers.reduce((ms, m) => ms + m.price, 0);
        return sum + (line.unitPrice + modSum) * line.qty;
      }, 0);
      const taxable = Math.max(0, newSubtotal - target.discount);
      const newVat = Math.round((taxable * target.vatRate) / 100);
      const newTotal = taxable + newVat + target.deliveryCharge;
      const remainingUnpaid = Math.max(0, newTotal - target.paidAmount);

      const updatedOrder: Order = {
        ...target,
        isOpenBill: target.isOpenBill || remainingUnpaid > 0,
        billPrintedAt: undefined,
        items: mergedItems,
        subtotal: newSubtotal,
        vatAmount: newVat,
        total: newTotal,
        dueAmount: target.isOpenBill ? 0 : remainingUnpaid,
      };

      const byKitchen = new Map<string, OrderItem[]>();
      for (const oi of addedLines) {
        const list = byKitchen.get(oi.kitchenId) ?? [];
        list.push(oi);
        byKitchen.set(oi.kitchenId, list);
      }
      let kotSeq = 2592 + state.kots.length;
      const extraKots: KotTicket[] = [];
      byKitchen.forEach((kItems, kitchenId) => {
        extraKots.push({
          id: uid("kot"),
          kotNo: `KOT-${String(kotSeq++).padStart(6, "0")}`,
          orderId: target.id,
          invoiceNo: target.invoiceNo,
          orderType: target.type,
          tableName: target.tableName,
          kitchenId,
          status: "pending",
          items: kItems.map((ki) => ({
            lineId: ki.lineId,
            name: ki.name,
            qty: ki.qty,
            variationName: ki.variationName,
            modifiers: ki.modifiers.map((m) => m.name),
            note: ki.note,
            status: "pending",
          })),
          createdAt,
        });
      });

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
        kots: [...extraKots, ...prev.kots],
      }));

      return { ok: true, data: updatedOrder };
    },
    [state.orders, state.kots.length]
  );

  const acceptQrOrder = useCallback(
    (orderId: string): ActionResult<Order> => {
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: "Order not found" };
      if (target.status !== "qr_pending") return { ok: true, data: target };

      const byKitchen = new Map<string, OrderItem[]>();
      for (const oi of target.items) {
        const list = byKitchen.get(oi.kitchenId) ?? [];
        list.push(oi);
        byKitchen.set(oi.kitchenId, list);
      }

      const createdAt = nowIso();
      let kotSeq = 2592 + state.kots.length;
      const newKots: KotTicket[] = [];
      byKitchen.forEach((kItems, kitchenId) => {
        newKots.push({
          id: uid("kot"),
          kotNo: `KOT-${String(kotSeq++).padStart(6, "0")}`,
          orderId: target.id,
          invoiceNo: target.invoiceNo,
          orderType: target.type,
          tableName: target.tableName,
          kitchenId,
          status: "pending",
          items: kItems.map((ki) => ({
            lineId: ki.lineId,
            name: ki.name,
            qty: ki.qty,
            variationName: ki.variationName,
            modifiers: ki.modifiers.map((m) => m.name),
            note: ki.note,
            status: "pending",
          })),
          createdAt,
        });
      });

      const updated: Order = { ...target, status: "pending" };

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updated : o)),
        kots: [...newKots, ...prev.kots],
        auditLogs: [
          {
            id: uid("al"),
            actor: activeStaff.name,
            action: "QR_ORDER_ACCEPTED",
            detail: `Accepted ${target.invoiceNo} into Kitchen KOT`,
            createdAt,
          },
          ...prev.auditLogs,
        ],
      }));

      return { ok: true, data: updated };
    },
    [state.orders, state.kots.length, activeStaff.name]
  );

  const rejectQrOrder = useCallback(
    (orderId: string, reason = "Rejected by staff") => {
      setState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId ? { ...o, status: "cancelled", voidReason: reason } : o
          ),
          tables: prev.tables.map((t) =>
            t.id === target?.tableId && t.currentOrderId === orderId
              ? { ...t, status: "Available", currentOrderId: undefined }
              : t
          ),
        };
      });
    },
    []
  );

  const collectOrderPayment = useCallback(
    (
      orderId: string,
      method: string,
      amount: number,
      tenderedAmount?: number
    ): ActionResult<Order> => {
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: "Order not found" };
      if (amount <= 0) return { ok: false, error: "Payment amount must be positive" };

      const remaining = Math.max(0, target.total - target.paidAmount);
      const applied = Math.min(amount, remaining);
      if (applied <= 0) return { ok: false, error: "This bill is already paid in full." };

      const tendered = Math.max(applied, tenderedAmount ?? amount);
      const change = Math.max(0, tendered - applied);
      const newPaid = target.paidAmount + applied;
      const newDue = Math.max(0, target.total - newPaid);
      const paidAt = nowIso();
      const settled = newPaid >= target.total;

      const updated: Order = {
        ...target,
        isOpenBill: settled ? false : target.isOpenBill,
        paidAmount: newPaid,
        dueAmount: newDue,
        tenderedAmount: tendered,
        changeAmount: change,
        status: settled && (target.status === "served" || target.isOpenBill) ? "completed" : target.status,
        payments: [
          ...target.payments,
          {
            id: uid("pay"),
            method,
            amount: applied,
            tenderedAmount: tendered,
            changeAmount: change,
            paidAt,
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updated : o)),
        tables:
          settled && target.tableId
            ? prev.tables.map((t) =>
                t.id === target.tableId && t.currentOrderId === orderId
                  ? { ...t, status: "Available", currentOrderId: undefined }
                  : t
              )
            : prev.tables,
        parties: prev.parties.map((p) =>
          p.id === target.customerId
            ? { ...p, currentDue: Math.max(0, p.currentDue - applied) }
            : p
        ),
        transactions: [
          {
            id: uid("tx"),
            date: paidAt,
            direction: "IN",
            source: target.dueAmount > 0 ? "Due Collection" : "Sale",
            amount: applied,
            paymentMethod: method,
            note: `Payment ${target.invoiceNo}`,
          },
          ...prev.transactions,
        ],
        shifts: prev.shifts.map((s) =>
          s.status === "Open" && method === "Cash"
            ? { ...s, expectedCash: s.expectedCash + applied }
            : s
        ),
      }));

      return { ok: true, data: updated };
    },
    [state.orders]
  );

  const markOrderPrinted = useCallback(
    (orderId: string, kind: "bill" | "receipt"): ActionResult<Order> => {
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: "Order not found." };
      if (kind === "bill" && target.billPrintedAt) {
        return { ok: false, error: "Bill already printed once." };
      }
      if (kind === "receipt" && target.receiptPrintedAt) {
        return { ok: false, error: "Receipt already printed once." };
      }
      const printedAt = nowIso();
      const updated: Order =
        kind === "bill"
          ? { ...target, billPrintedAt: printedAt }
          : { ...target, receiptPrintedAt: printedAt };

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updated : o)),
        auditLogs: [
          {
            id: uid("al"),
            actor: activeStaff.name,
            action: kind === "bill" ? "BILL_PRINTED" : "RECEIPT_PRINTED",
            detail: `${target.invoiceNo} printed once (${kind})`,
            createdAt: printedAt,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: updated };
    },
    [state.orders, activeStaff.name]
  );

  const voidOrder = useCallback(
    (orderId: string, reason: string): ActionResult => {
      if (!reason.trim()) return { ok: false, error: "Void reason is required for audit trail." };
      setState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        if (!target) return prev;
        const createdAt = nowIso();
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId ? { ...o, status: "cancelled", voidReason: reason } : o
          ),
          kots: prev.kots.filter((k) => k.orderId !== orderId),
          tables: prev.tables.map((t) =>
            t.currentOrderId === orderId
              ? { ...t, status: "Available", currentOrderId: undefined }
              : t
          ),
          transactions:
            target.paidAmount > 0
              ? [
                  {
                    id: uid("tx"),
                    date: createdAt,
                    direction: "OUT",
                    source: "Refund",
                    amount: target.paidAmount,
                    paymentMethod: target.payments[0]?.method ?? "Cash",
                    note: `Void ${target.invoiceNo}: ${reason}`,
                  },
                  ...prev.transactions,
                ]
              : prev.transactions,
          auditLogs: [
            {
              id: uid("al"),
              actor: activeStaff.name,
              action: "ORDER_VOIDED",
              detail: `${target.invoiceNo} — ${reason}`,
              createdAt,
            },
            ...prev.auditLogs,
          ],
        };
      });
      return { ok: true };
    },
    [activeStaff.name]
  );

  const releaseTable = useCallback((tableId: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === tableId ? { ...t, status: "Available", currentOrderId: undefined } : t
      ),
    }));
  }, []);

  const syncOrderStatusFromKots = (kots: KotTicket[], orders: Order[], orderId: string): Order[] => {
    const orderKots = kots.filter((k) => k.orderId === orderId);
    if (orderKots.length === 0) return orders;
    const allServed = orderKots.every((k) => k.status === "served");
    const allReady = orderKots.every((k) => k.status === "ready" || k.status === "served");
    const anyPreparing = orderKots.some((k) => k.status === "preparing");

    return orders.map((o) => {
      if (o.id !== orderId || o.status === "cancelled") return o;
      if (allServed) return { ...o, status: o.dueAmount === 0 && o.paidAmount >= o.total ? "completed" : "served" };
      if (allReady) return { ...o, status: "ready" };
      if (anyPreparing) return { ...o, status: "preparing" };
      return o;
    });
  };

  const updateKotItemStatus = useCallback((kotId: string, lineId: string, status: KotStatus) => {
    setState((prev) => {
      let affectedOrderId = "";
      const nextKots = prev.kots.map((k) => {
        if (k.id !== kotId) return k;
        affectedOrderId = k.orderId;
        const nextItems = k.items.map((it) => (it.lineId === lineId ? { ...it, status } : it));
        let nextStatus: KotStatus = "pending";
        if (nextItems.every((i) => i.status === "served")) nextStatus = "served";
        else if (nextItems.every((i) => i.status === "ready" || i.status === "served"))
          nextStatus = "ready";
        else if (nextItems.some((i) => i.status === "preparing" || i.status === "ready"))
          nextStatus = "preparing";
        return { ...k, items: nextItems, status: nextStatus };
      });
      const nextOrders = affectedOrderId
        ? syncOrderStatusFromKots(nextKots, prev.orders, affectedOrderId)
        : prev.orders;
      return { ...prev, kots: nextKots, orders: nextOrders };
    });
  }, []);

  const updateKotStatus = useCallback((kotId: string, status: KotStatus) => {
    setState((prev) => {
      let affectedOrderId = "";
      const nextKots = prev.kots.map((k) => {
        if (k.id !== kotId) return k;
        affectedOrderId = k.orderId;
        return {
          ...k,
          status,
          items: k.items.map((it) => ({ ...it, status })),
        };
      });
      const nextOrders = affectedOrderId
        ? syncOrderStatusFromKots(nextKots, prev.orders, affectedOrderId)
        : prev.orders;
      return { ...prev, kots: nextKots, orders: nextOrders };
    });
  }, []);

  const saveTable = useCallback(
    (table: Omit<RestaurantTable, "id" | "status"> & { id?: string }) => {
      setState((prev) => {
        if (table.id) {
          return {
            ...prev,
            tables: prev.tables.map((t) =>
              t.id === table.id
                ? { ...t, name: table.name, zone: table.zone, capacity: table.capacity }
                : t
            ),
          };
        }
        return {
          ...prev,
          tables: [
            ...prev.tables,
            {
              id: uid("t"),
              name: table.name,
              zone: table.zone,
              capacity: table.capacity,
              status: "Available",
            },
          ],
        };
      });
    },
    []
  );

  const deleteTable = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.filter((t) => t.id !== id),
    }));
  }, []);

  const saveReservation = useCallback((res: Omit<Reservation, "id"> & { id?: string }) => {
    setState((prev) => {
      if (res.id) {
        return {
          ...prev,
          reservations: prev.reservations.map((r) => (r.id === res.id ? { ...r, ...res } : r)),
        };
      }
      return {
        ...prev,
        reservations: [{ ...res, id: uid("res") }, ...prev.reservations],
      };
    });
  }, []);

  const updateReservationStatus = useCallback((id: string, status: Reservation["status"]) => {
    setState((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) => (r.id === id ? { ...r, status } : r)),
    }));
  }, []);

  const saveMenuItem = useCallback(
    (item: Omit<MenuItem, "id" | "serial"> & { id?: string; serial?: number }) => {
      setState((prev) => {
        if (item.id) {
          return {
            ...prev,
            items: prev.items.map((it) => (it.id === item.id ? { ...it, ...item } : it)),
          };
        }
        const nextSerial = Math.max(0, ...prev.items.map((i) => i.serial)) + 1;
        return {
          ...prev,
          items: [...prev.items, { ...item, id: uid("item"), serial: item.serial ?? nextSerial }],
        };
      });
    },
    []
  );

  const toggleMenuItemStock = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, inStock: !it.inStock } : it)),
    }));
  }, []);

  const deleteMenuItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  }, []);

  const saveMenuGroup = useCallback((name: string, id?: string) => {
    setState((prev) => {
      if (id) {
        return {
          ...prev,
          menus: prev.menus.map((m) => (m.id === id ? { ...m, name } : m)),
        };
      }
      return {
        ...prev,
        menus: [...prev.menus, { id: uid("m"), name, active: true }],
      };
    });
  }, []);

  const toggleMenuGroup = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      menus: prev.menus.map((m) => (m.id === id ? { ...m, active: !m.active } : m)),
    }));
  }, []);

  const saveCategory = useCallback((name: string, menuId: string, id?: string) => {
    setState((prev) => {
      if (id) {
        return {
          ...prev,
          categories: prev.categories.map((c) => (c.id === id ? { ...c, name, menuId } : c)),
        };
      }
      return {
        ...prev,
        categories: [
          ...prev.categories,
          { id: uid("c"), name, menuId, icon: "utensils", active: true },
        ],
      };
    });
  }, []);

  const toggleCategory = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    }));
  }, []);

  const saveModifierGroup = useCallback(
    (group: Omit<ModifierGroup, "id"> & { id?: string }, productIds?: string[]) => {
      setState((prev) => {
        const targetId = group.id ?? uid("mg");
        const nextGroups = group.id
          ? prev.modifierGroups.map((g) => (g.id === group.id ? { ...g, ...group } : g))
          : [...prev.modifierGroups, { ...group, id: targetId }];

        const nextItems = productIds
          ? prev.items.map((it) => {
              const shouldHave = productIds.includes(it.id);
              const currentlyHas = it.modifierGroupIds.includes(targetId);
              if (shouldHave && !currentlyHas) {
                return { ...it, modifierGroupIds: [...it.modifierGroupIds, targetId] };
              }
              if (!shouldHave && currentlyHas) {
                return {
                  ...it,
                  modifierGroupIds: it.modifierGroupIds.filter((gid) => gid !== targetId),
                };
              }
              return it;
            })
          : prev.items;

        return {
          ...prev,
          modifierGroups: nextGroups,
          items: nextItems,
        };
      });
    },
    []
  );

  const deleteModifierGroup = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      modifierGroups: prev.modifierGroups.filter((g) => g.id !== id),
      items: prev.items.map((it) => ({
        ...it,
        modifierGroupIds: it.modifierGroupIds.filter((gid) => gid !== id),
      })),
    }));
  }, []);

  const saveKitchenStation = useCallback((name: string, id?: string) => {
    setState((prev) => {
      if (id) {
        return {
          ...prev,
          kitchens: prev.kitchens.map((k) => (k.id === id ? { ...k, name } : k)),
        };
      }
      return {
        ...prev,
        kitchens: [...prev.kitchens, { id: uid("k"), name, active: true }],
      };
    });
  }, []);

  const toggleKitchenStation = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      kitchens: prev.kitchens.map((k) => (k.id === id ? { ...k, active: !k.active } : k)),
    }));
  }, []);

  const deleteKitchenStation = useCallback((id: string) => {
    setState((prev) => {
      if (prev.kitchens.length <= 1) return prev;
      const fallbackId = prev.kitchens.find((k) => k.id !== id)?.id;
      return {
        ...prev,
        kitchens: prev.kitchens.filter((k) => k.id !== id),
        items: fallbackId
          ? prev.items.map((it) => (it.kitchenId === id ? { ...it, kitchenId: fallbackId } : it))
          : prev.items,
      };
    });
  }, []);

  const saveRawMaterial = useCallback((mat: Omit<RawMaterial, "id"> & { id?: string }) => {
    setState((prev) => {
      if (mat.id) {
        return {
          ...prev,
          rawMaterials: prev.rawMaterials.map((m) => (m.id === mat.id ? { ...m, ...mat } : m)),
        };
      }
      return {
        ...prev,
        rawMaterials: [...prev.rawMaterials, { ...mat, id: uid("rm") }],
      };
    });
  }, []);

  const recordPurchase = useCallback(
    (input: {
      supplierId: string;
      invoiceNo: string;
      items: { materialId: string; qty: number; unitCost: number }[];
      paid: number;
    }): ActionResult<PurchaseRecord> => {
      if (input.items.length === 0) return { ok: false, error: "Add at least one material" };
      const total = input.items.reduce((s, it) => s + it.qty * it.unitCost, 0);
      const due = Math.max(0, total - input.paid);
      const pur: PurchaseRecord = {
        id: uid("pur"),
        supplierId: input.supplierId,
        invoiceNo: input.invoiceNo || `PUR-${1002 + state.purchases.length}`,
        date: todayStr(),
        items: input.items,
        total,
        paid: input.paid,
        due,
      };
      const createdAt = nowIso();
      setState((prev) => {
        const updatedMats = prev.rawMaterials.map((m) => {
          const line = input.items.find((i) => i.materialId === m.id);
          if (!line) return m;
          return {
            ...m,
            stockQty: Number((m.stockQty + line.qty).toFixed(3)),
            unitCost: line.unitCost,
          };
        });
        const newMovements = input.items.map((it) => ({
          id: uid("sm"),
          materialId: it.materialId,
          type: "PURCHASE" as const,
          qty: it.qty,
          unitCost: it.unitCost,
          totalCost: Math.round(it.qty * it.unitCost),
          note: pur.invoiceNo,
          createdAt,
        }));
        return {
          ...prev,
          purchases: [pur, ...prev.purchases],
          rawMaterials: updatedMats,
          stockMovements: [...newMovements, ...prev.stockMovements],
          parties: prev.parties.map((p) =>
            p.id === input.supplierId ? { ...p, currentDue: p.currentDue + due } : p
          ),
          transactions:
            input.paid > 0
              ? [
                  {
                    id: uid("tx"),
                    date: createdAt,
                    direction: "OUT",
                    source: "Purchase",
                    amount: input.paid,
                    paymentMethod: "Cash",
                    note: `Purchase ${pur.invoiceNo}`,
                  },
                  ...prev.transactions,
                ]
              : prev.transactions,
        };
      });
      return { ok: true, data: pur };
    },
    [state.purchases.length]
  );

  const recordStockIssue = useCallback(
    (input: {
      materialId: string;
      type: "ISSUE" | "WASTE";
      qty: number;
      kitchenId?: string;
      note?: string;
    }): ActionResult => {
      if (input.qty <= 0) return { ok: false, error: "Quantity must be greater than zero." };
      const mat = state.rawMaterials.find((m) => m.id === input.materialId);
      if (!mat) return { ok: false, error: "Material not found." };
      if (input.qty > mat.stockQty) {
        return { ok: false, error: `Insufficient stock (${mat.stockQty} ${mat.unit} available).` };
      }
      const createdAt = nowIso();
      setState((prev) => ({
        ...prev,
        rawMaterials: prev.rawMaterials.map((m) =>
          m.id === input.materialId
            ? { ...m, stockQty: Number((m.stockQty - input.qty).toFixed(3)) }
            : m
        ),
        stockMovements: [
          {
            id: uid("sm"),
            materialId: input.materialId,
            type: input.type,
            qty: input.qty,
            unitCost: mat.unitCost,
            totalCost: Math.round(input.qty * mat.unitCost),
            kitchenId: input.kitchenId,
            note: input.note,
            createdAt,
          },
          ...prev.stockMovements,
        ],
      }));
      return { ok: true };
    },
    [state.rawMaterials]
  );

  const saveParty = useCallback((party: Omit<Party, "id"> & { id?: string }) => {
    setState((prev) => {
      if (party.id) {
        return {
          ...prev,
          parties: prev.parties.map((p) => (p.id === party.id ? { ...p, ...party } : p)),
        };
      }
      return {
        ...prev,
        parties: [...prev.parties, { ...party, id: uid("p") }],
      };
    });
  }, []);

  const collectCustomerDue = useCallback(
    (orderId: string, amount: number, method: string): ActionResult => {
      const res = collectOrderPayment(orderId, method, amount);
      return { ok: res.ok, error: res.error };
    },
    [collectOrderPayment]
  );

  const addFinanceEntry = useCallback((entry: Omit<FinanceEntry, "id">) => {
    const id = uid("fe");
    setState((prev) => ({
      ...prev,
      financeEntries: [{ ...entry, id }, ...prev.financeEntries],
      transactions: [
        {
          id: uid("tx"),
          date: `${entry.date}T12:00:00`,
          direction: entry.kind === "Income" ? "IN" : "OUT",
          source: entry.kind,
          amount: entry.amount,
          paymentMethod: entry.paymentType,
          note: `${entry.category}${entry.note ? `: ${entry.note}` : ""}`,
        },
        ...prev.transactions,
      ],
      shifts: prev.shifts.map((s) =>
        s.status === "Open" && entry.paymentType === "Cash"
          ? {
              ...s,
              expectedCash:
                s.expectedCash + (entry.kind === "Income" ? entry.amount : -entry.amount),
            }
          : s
      ),
    }));
  }, []);

  const addFinanceCategory = useCallback((kind: "Income" | "Expense", name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => {
      if (kind === "Income") {
        if (prev.incomeCategories.includes(trimmed)) return prev;
        return { ...prev, incomeCategories: [...prev.incomeCategories, trimmed] };
      }
      if (prev.expenseCategories.includes(trimmed)) return prev;
      return { ...prev, expenseCategories: [...prev.expenseCategories, trimmed] };
    });
  }, []);

  const saveCoupon = useCallback((coupon: Omit<Coupon, "id"> & { id?: string }) => {
    setState((prev) => {
      if (coupon.id) {
        return {
          ...prev,
          coupons: prev.coupons.map((c) => (c.id === coupon.id ? { ...c, ...coupon } : c)),
        };
      }
      return {
        ...prev,
        coupons: [...prev.coupons, { ...coupon, id: uid("cp") }],
      };
    });
  }, []);

  const toggleCoupon = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    }));
  }, []);

  const closeAndReopenShift = useCallback(
    (countedCash: number) => {
      const ts = nowIso();
      setState((prev) => {
        const closedShifts = prev.shifts.map((s) =>
          s.status === "Open"
            ? {
                ...s,
                countedCash,
                variance: countedCash - s.expectedCash,
                closedAt: ts,
                status: "Closed" as const,
              }
            : s
        );
        const newShift = {
          id: uid("sh"),
          openedBy: activeStaff.name,
          openedAt: ts,
          openingCash: countedCash,
          expectedCash: countedCash,
          status: "Open" as const,
        };
        return {
          ...prev,
          shifts: [newShift, ...closedShifts],
          auditLogs: [
            {
              id: uid("al"),
              actor: activeStaff.name,
              action: "SHIFT_CLOSED",
              detail: `Blind cash count ${prev.settings.currencySymbol}${countedCash}`,
              createdAt: ts,
            },
            ...prev.auditLogs,
          ],
        };
      });
    },
    [activeStaff.name]
  );

  const updateSettings = useCallback((patch: Partial<PosSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const saveVat = useCallback((name: string, percent: number) => {
    setState((prev) => ({
      ...prev,
      vats: [...prev.vats, { id: uid("vat"), name, percent, active: true }],
    }));
  }, []);

  const toggleVat = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      vats: prev.vats.map((v) => (v.id === id ? { ...v, active: !v.active } : v)),
    }));
  }, []);

  const savePaymentType = useCallback((name: string) => {
    setState((prev) => ({
      ...prev,
      paymentTypes: [...prev.paymentTypes, { id: uid("pm"), name, active: true }],
    }));
  }, []);

  const togglePaymentType = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      paymentTypes: prev.paymentTypes.map((p) => (p.id === id ? { ...p, active: !p.active } : p)),
    }));
  }, []);

  const saveStaff = useCallback((member: Omit<StaffMember, "id"> & { id?: string }) => {
    setState((prev) => {
      if (member.id) {
        return {
          ...prev,
          staff: prev.staff.map((s) => (s.id === member.id ? { ...s, ...member } : s)),
        };
      }
      return {
        ...prev,
        staff: [...prev.staff, { ...member, id: uid("st") }],
      };
    });
  }, []);

  const toggleStaff = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
    }));
  }, []);

  return (
    <RestroContext.Provider
      value={{
        state,
        hydrated,
        authReady,
        activeStaff,
        setLocale,
        toggleSidebar,
        setActiveStaff,
        loginWithEmail,
        logout,
        resetDemoData,
        placeOrder,
        appendOrderItems,
        acceptQrOrder,
        rejectQrOrder,
        collectOrderPayment,
        markOrderPrinted,
        voidOrder,
        releaseTable,
        updateKotItemStatus,
        updateKotStatus,
        saveTable,
        deleteTable,
        saveReservation,
        updateReservationStatus,
        saveMenuItem,
        toggleMenuItemStock,
        deleteMenuItem,
        saveMenuGroup,
        toggleMenuGroup,
        saveCategory,
        toggleCategory,
        saveModifierGroup,
        deleteModifierGroup,
        saveKitchenStation,
        toggleKitchenStation,
        deleteKitchenStation,
        saveRawMaterial,
        recordPurchase,
        recordStockIssue,
        saveParty,
        collectCustomerDue,
        addFinanceEntry,
        addFinanceCategory,
        saveCoupon,
        toggleCoupon,
        closeAndReopenShift,
        updateSettings,
        saveVat,
        toggleVat,
        savePaymentType,
        togglePaymentType,
        saveStaff,
        toggleStaff,
      }}
    >
      {children}
    </RestroContext.Provider>
  );
}

export function useRestro(): RestroContextValue {
  const ctx = useContext(RestroContext);
  if (!ctx) throw new Error("useRestro must be used inside RestroProvider");
  return ctx;
}
