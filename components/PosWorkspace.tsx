"use client";

import React, { useMemo, useState } from "react";
import {
  Utensils,
  Flame,
  Sparkles,
  Sandwich,
  Pizza,
  Soup,
  CupSoda,
  IceCream2,
  LayoutGrid,
  Minus,
  Plus,
  CreditCard,
  Clock,
  Banknote,
  Trash2,
  X,
  Tag,
  UserCheck,
  AlertCircle,
  ShoppingBag,
  Printer,
  ArrowLeft,
  CheckCircle2,
  Receipt,
} from "lucide-react";
import { useRestro } from "@/lib/store";
import { MenuItem, Order, OrderItemModifier, OrderType } from "@/lib/types";
import { formatCurrency, t } from "@/lib/i18n";
import { AppShell } from "./AppShell";
import { ThermalReceiptPaper } from "./ThermalReceiptModal";
import { Select } from "./ui/Select";
import { dispatchOrderPrint } from "@/lib/printer";

interface CartLine {
  lineKey: string;
  item: MenuItem;
  qty: number;
  variationName?: string;
  unitPrice: number;
  modifiers: OrderItemModifier[];
  note?: string;
}

const categoryIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  utensils: Utensils,
  flame: Flame,
  sparkles: Sparkles,
  sandwich: Sandwich,
  pizza: Pizza,
  soup: Soup,
  "cup-soda": CupSoda,
  "ice-cream": IceCream2,
};

export function PosWorkspace() {
  const {
    state,
    activeStaff,
    placeOrder,
    appendOrderItems,
    collectOrderPayment,
    markOrderPrinted,
  } = useRestro();
  const sym = state.settings.currencySymbol;

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [orderType, setOrderType] = useState<OrderType>("Dine In");
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [couponInput, setCouponInput] = useState<string>("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>("");
  const [paymentTab, setPaymentTab] = useState<"Cash" | "Digital" | "Due">("Cash");
  const [digitalMethod, setDigitalMethod] = useState<"Card" | "bKash">("Card");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [inlineReceiptOrderId, setInlineReceiptOrderId] = useState<string | null>(null);
  const [confirmedPaidOrder, setConfirmedPaidOrder] = useState<Order | null>(null);
  const [cashReceivedInput, setCashReceivedInput] = useState<string>("");
  const [printStatus, setPrintStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [printing, setPrinting] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [showAllMobileCats, setShowAllMobileCats] = useState(false);

  // Dish detail / modifier modal state
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);
  const [modalVariationIdx, setModalVariationIdx] = useState<number>(0);
  const [modalModifierIds, setModalModifierIds] = useState<string[]>([]);
  const [modalNote, setModalNote] = useState<string>("");
  const [modalQty, setModalQty] = useState<number>(1);

  const isWaiterMobile =
    state.settings.waiterSimplePos && activeStaff.role === "Waiter";

  const activeCategories = useMemo(
    () => state.categories.filter((c) => c.active),
    [state.categories]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.items.filter((it) => {
      if (!isWaiterMobile && selectedCategory !== "all" && it.categoryId !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        `#${it.serial}`.includes(q) ||
        String(it.serial) === q
      );
    });
  }, [state.items, selectedCategory, search, isWaiterMobile]);

  const getItemCartQty = (itemId: string) =>
    cart.filter((c) => c.item.id === itemId).reduce((s, c) => s + c.qty, 0);

  const quickIncrement = (item: MenuItem) => {
    if (!item.inStock) return;
    setErrorMsg(null);
    setConfirmedPaidOrder(null);
    setInlineReceiptOrderId(null);
    const defaultVar = item.variations[0];
    const lineKey = `${item.id}::${defaultVar?.name ?? "base"}::`;
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.lineKey === lineKey);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          lineKey,
          item,
          qty: 1,
          variationName: defaultVar?.name,
          unitPrice: defaultVar?.price ?? item.price,
          modifiers: [],
        },
      ];
    });
  };

  const quickDecrement = (itemId: string) => {
    setErrorMsg(null);
    setCart((prev) => {
      const idx = [...prev].reverse().findIndex((l) => l.item.id === itemId);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      const line = prev[realIdx];
      if (line.qty <= 1) return prev.filter((_, i) => i !== realIdx);
      return prev.map((l, i) => (i === realIdx ? { ...l, qty: l.qty - 1 } : l));
    });
  };

  const updateLineQty = (lineKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.lineKey === lineKey ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const openItemModal = (item: MenuItem) => {
    setModalItem(item);
    setModalVariationIdx(0);
    setModalModifierIds([]);
    setModalNote("");
    setModalQty(1);
  };

  const addModalToCart = () => {
    if (!modalItem) return;
    const chosenVar = modalItem.variations[modalVariationIdx];
    const allMods = state.modifierGroups.flatMap((g) => g.items);
    const chosenMods: OrderItemModifier[] = modalModifierIds
      .map((id) => allMods.find((m) => m.id === id))
      .filter((m): m is OrderItemModifier => Boolean(m));
    const modKey = [...modalModifierIds].sort().join(",");
    const lineKey = `${modalItem.id}::${chosenVar?.name ?? "base"}::${modKey}::${modalNote.trim()}`;

    setCart((prev) => {
      const idx = prev.findIndex((l) => l.lineKey === lineKey);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + modalQty } : l));
      }
      return [
        ...prev,
        {
          lineKey,
          item: modalItem,
          qty: modalQty,
          variationName: chosenVar?.name,
          unitPrice: chosenVar?.price ?? modalItem.price,
          modifiers: chosenMods,
          note: modalNote.trim() || undefined,
        },
      ];
    });
    setModalItem(null);
  };

  // Totals
  const subtotal = useMemo(
    () =>
      cart.reduce((sum, l) => {
        const modSum = l.modifiers.reduce((ms, m) => ms + m.price, 0);
        return sum + (l.unitPrice + modSum) * l.qty;
      }, 0),
    [cart]
  );

  const activeCoupon = useMemo(() => {
    if (!appliedCouponCode) return null;
    return (
      state.coupons.find(
        (c) => c.active && c.code.toUpperCase() === appliedCouponCode.toUpperCase()
      ) ?? null
    );
  }, [appliedCouponCode, state.coupons]);

  const discount = useMemo(() => {
    if (!activeCoupon || subtotal < activeCoupon.minOrder) return 0;
    return activeCoupon.type === "percent"
      ? Math.round((subtotal * activeCoupon.value) / 100)
      : Math.min(subtotal, activeCoupon.value);
  }, [activeCoupon, subtotal]);

  const taxable = Math.max(0, subtotal - discount);
  const vatAmount = Math.round((taxable * state.settings.defaultVatPercent) / 100);
  const deliveryCharge = orderType === "Delivery" && cart.length > 0 ? state.settings.deliveryCharge : 0;
  const totalPayment = taxable + vatAmount + deliveryCharge;

  const handleApplyCoupon = () => {
    setErrorMsg(null);
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode("");
      return;
    }
    const found = state.coupons.find((c) => c.active && c.code.toUpperCase() === code);
    if (!found) {
      setErrorMsg(`Coupon "${code}" is invalid or inactive.`);
      return;
    }
    if (subtotal < found.minOrder) {
      setErrorMsg(`Minimum order of ${formatCurrency(found.minOrder, sym)} required for ${code}.`);
      return;
    }
    setAppliedCouponCode(found.code);
  };

  const openBills = useMemo(
    () =>
      state.orders.filter(
        (o) =>
          o.status !== "cancelled" &&
          o.status !== "qr_pending" &&
          (o.isOpenBill || (o.paidAmount === 0 && o.dueAmount === 0))
      ),
    [state.orders]
  );

  const printedPendingBills = useMemo(
    () => openBills.filter((o) => Boolean(o.billPrintedAt)),
    [openBills]
  );

  const eatingOpenBills = useMemo(
    () => openBills.filter((o) => !o.billPrintedAt),
    [openBills]
  );

  const activeOpenOrder = useMemo(
    () => (activeOrderId ? state.orders.find((o) => o.id === activeOrderId) ?? null : null),
    [activeOrderId, state.orders]
  );

  const inlineReceiptOrder = useMemo(
    () =>
      inlineReceiptOrderId
        ? state.orders.find((o) => o.id === inlineReceiptOrderId) ?? null
        : null,
    [inlineReceiptOrderId, state.orders]
  );

  const handleSelectTable = (tableId: string) => {
    setSelectedTableId(tableId);
    setErrorMsg(null);
    const tbl = state.tables.find((t) => t.id === tableId);
    if (tbl?.currentOrderId) {
      const existingOpen = state.orders.find(
        (o) => o.id === tbl.currentOrderId && o.status !== "cancelled"
      );
      if (existingOpen && (existingOpen.isOpenBill || existingOpen.paidAmount < existingOpen.total)) {
        setActiveOrderId(existingOpen.id);
        setInlineReceiptOrderId(null);
        setCashReceivedInput("");
        setPrintStatus(null);
      }
    }
  };

  const targetDueTotal = activeOpenOrder
    ? Math.max(0, activeOpenOrder.total - activeOpenOrder.paidAmount)
    : totalPayment;
  const cashReceivedNum = Number(cashReceivedInput);
  const hasCashInput = cashReceivedInput.trim() !== "" && !Number.isNaN(cashReceivedNum);
  const changeAmount =
    hasCashInput && cashReceivedNum >= targetDueTotal ? cashReceivedNum - targetDueTotal : 0;
  const cashShortfall =
    hasCashInput && cashReceivedNum > 0 && cashReceivedNum < targetDueTotal
      ? targetDueTotal - cashReceivedNum
      : 0;

  const triggerAutoPrintIfEnabled = async (order: Order) => {
    if (!state.settings.autoPrintOnSave || state.settings.printerConnection === "browser") return;
    const isUnpaid = order.paidAmount === 0 && Boolean(order.isOpenBill);
    if ((isUnpaid && order.billPrintedAt) || (!isUnpaid && order.receiptPrintedAt)) return;
    const res = await dispatchOrderPrint(order, state.settings);
    if (res.ok) {
      markOrderPrinted(order.id, isUnpaid ? "bill" : "receipt");
      setPrintStatus({ ok: true, msg: `${res.message} (Printed 1x)` });
    }
  };

  const handleInlinePrint = async (order: Order) => {
    const isUnpaid = order.paidAmount === 0 && Boolean(order.isOpenBill);
    if ((isUnpaid && order.billPrintedAt) || (!isUnpaid && order.receiptPrintedAt)) {
      setPrintStatus({ ok: false, msg: "Already printed once. Reprint is locked." });
      return;
    }
    setPrinting(true);
    setPrintStatus(null);
    const res = await dispatchOrderPrint(order, state.settings);
    if (res.ok) {
      markOrderPrinted(order.id, isUnpaid ? "bill" : "receipt");
      setPrintStatus({
        ok: true,
        msg: isUnpaid
          ? "Bill printed once! Moved to Awaiting Payment."
          : "Receipt printed once!",
      });
    } else {
      setPrintStatus({ ok: false, msg: res.message });
    }
    setPrinting(false);
  };

  const handleSendOpenBill = async () => {
    setErrorMsg(null);
    setPrintStatus(null);
    const idempotencyKey = `pos-open-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const res = placeOrder({
      idempotencyKey,
      type: orderType,
      source: "POS",
      tableId:
        orderType === "Dine In" && state.settings.tableManagement
          ? selectedTableId || undefined
          : undefined,
      customerId: selectedCustomerId || undefined,
      items: cart.map((l) => ({
        item: l.item,
        qty: l.qty,
        variationName: l.variationName,
        unitPrice: l.unitPrice,
        modifiers: l.modifiers,
        note: l.note,
      })),
      couponCode: appliedCouponCode || undefined,
      paymentMethod: "OpenBill",
      paidAmount: 0,
    });

    if (!res.ok || !res.data) {
      setErrorMsg(res.error ?? "Unable to send order.");
      return;
    }

    setCart([]);
    setCouponInput("");
    setAppliedCouponCode("");
    setSelectedTableId("");
    setCashReceivedInput("");
    setActiveOrderId(res.data.id);
    setConfirmedPaidOrder(null);
    setInlineReceiptOrderId(null);
    await triggerAutoPrintIfEnabled(res.data);
  };

  const handlePlaceOrder = async () => {
    setErrorMsg(null);
    setPrintStatus(null);
    const method =
      paymentTab === "Cash" ? "Cash" : paymentTab === "Digital" ? digitalMethod : "Due";

    if (method === "Cash" && hasCashInput && cashReceivedNum < totalPayment) {
      setErrorMsg(
        `Cash received (${formatCurrency(cashReceivedNum, sym)}) is less than ${formatCurrency(totalPayment, sym)}.`
      );
      return;
    }

    const tendered = method === "Cash" && hasCashInput ? cashReceivedNum : totalPayment;
    const idempotencyKey = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const res = placeOrder({
      idempotencyKey,
      type: orderType,
      source: "POS",
      tableId:
        orderType === "Dine In" && state.settings.tableManagement
          ? selectedTableId || undefined
          : undefined,
      customerId: selectedCustomerId || undefined,
      items: cart.map((l) => ({
        item: l.item,
        qty: l.qty,
        variationName: l.variationName,
        unitPrice: l.unitPrice,
        modifiers: l.modifiers,
        note: l.note,
      })),
      couponCode: appliedCouponCode || undefined,
      paymentMethod: method,
      paidAmount: method === "Due" ? 0 : totalPayment,
      tenderedAmount: method === "Cash" ? tendered : undefined,
    });

    if (!res.ok || !res.data) {
      setErrorMsg(res.error ?? "Unable to place order.");
      return;
    }

    setCart([]);
    setCouponInput("");
    setAppliedCouponCode("");
    setSelectedTableId("");
    setCashReceivedInput("");
    setActiveOrderId(null);
    setConfirmedPaidOrder(null);
    setInlineReceiptOrderId(res.data.id);
    await triggerAutoPrintIfEnabled(res.data);
  };

  const handleAppendCartToOpenOrder = () => {
    if (!activeOpenOrder || cart.length === 0) return;
    setErrorMsg(null);
    const res = appendOrderItems(
      activeOpenOrder.id,
      cart.map((l) => ({
        item: l.item,
        qty: l.qty,
        variationName: l.variationName,
        unitPrice: l.unitPrice,
        modifiers: l.modifiers,
        note: l.note,
      }))
    );
    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to add dishes.");
      return;
    }
    setCart([]);
  };

  const handleSettleOpenBill = async () => {
    if (!activeOpenOrder) return;
    setErrorMsg(null);
    setPrintStatus(null);
    const remaining = Math.max(0, activeOpenOrder.total - activeOpenOrder.paidAmount);
    const method = paymentTab === "Digital" ? digitalMethod : "Cash";

    if (method === "Cash" && hasCashInput && cashReceivedNum < remaining) {
      setErrorMsg(
        `Cash received (${formatCurrency(cashReceivedNum, sym)}) is less than ${formatCurrency(remaining, sym)}.`
      );
      return;
    }

    const tendered = method === "Cash" && hasCashInput ? cashReceivedNum : remaining;
    const res = collectOrderPayment(activeOpenOrder.id, method, remaining, tendered);
    if (!res.ok || !res.data) {
      setErrorMsg(res.error ?? "Payment failed.");
      return;
    }

    setCashReceivedInput("");
    setActiveOrderId(null);
    if (activeOpenOrder.billPrintedAt) {
      // Guest already received the single printed bill; just confirm paid without printing a second receipt
      setInlineReceiptOrderId(null);
      setConfirmedPaidOrder(res.data);
    } else {
      setConfirmedPaidOrder(null);
      setInlineReceiptOrderId(res.data.id);
      await triggerAutoPrintIfEnabled(res.data);
    }
  };

  const customers = state.parties.filter((p) => p.type === "Customer");
  const activeCategoryName =
    selectedCategory === "all"
      ? t(state.locale, "allMenu")
      : activeCategories.find((c) => c.id === selectedCategory)?.name ?? "Menu";

  const cartItemCount = cart.reduce((s, l) => s + l.qty, 0);

  const invoicePanelContent = confirmedPaidOrder ? (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="flex flex-1 flex-col items-center justify-center text-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/12 text-[#16A34A]">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <div className="space-y-1">
          <div className="text-lg font-bold text-[var(--text-primary)]">Payment Confirmed!</div>
          <p className="text-xs text-[var(--text-muted)]">
            {confirmedPaidOrder.invoiceNo} · {confirmedPaidOrder.tableName || confirmedPaidOrder.customerName} is now settled.
          </p>
        </div>
        <div className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--text-muted)]">Bill Total</span>
            <span className="font-bold tabular-nums">{formatCurrency(confirmedPaidOrder.total, sym)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-muted)]">Paid Via</span>
            <span className="font-semibold">
              {confirmedPaidOrder.payments[confirmedPaidOrder.payments.length - 1]?.method ?? "Cash"}
            </span>
          </div>
          {(confirmedPaidOrder.tenderedAmount ?? 0) > confirmedPaidOrder.paidAmount && (
            <>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Cash Received</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(confirmedPaidOrder.tenderedAmount ?? 0, sym)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#16A34A]">
                <span>Change Returned</span>
                <span className="tabular-nums">
                  {formatCurrency(confirmedPaidOrder.changeAmount ?? 0, sym)}
                </span>
              </div>
            </>
          )}
          <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1.5 text-[11px] text-[var(--text-muted)]">
            <span>Bill Print</span>
            <span className="font-semibold text-[#16A34A]">Printed Once ✓ (No Reprint)</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          setConfirmedPaidOrder(null);
          setActiveOrderId(null);
          setInlineReceiptOrderId(null);
        }}
        className="h-11 w-full rounded-lg bg-[var(--pos-primary)] text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
      >
        Done · New Order
      </button>
    </div>
  ) : inlineReceiptOrder ? (
    <div className="flex h-full flex-col">
      {/* Inline Receipt Preview Header (No Popup Modal) */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          {inlineReceiptOrder.paidAmount === 0 && inlineReceiptOrder.isOpenBill ? (
            <Receipt className="h-4.5 w-4.5 shrink-0 text-amber-500" />
          ) : (
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#16a34a]" />
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[var(--text-primary)]">
              {inlineReceiptOrder.paidAmount === 0 && inlineReceiptOrder.isOpenBill
                ? `Guest Bill · ${inlineReceiptOrder.invoiceNo}`
                : `Receipt · ${inlineReceiptOrder.invoiceNo}`}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {inlineReceiptOrder.paidAmount === 0 && inlineReceiptOrder.isOpenBill
                ? "Unpaid check ready to print"
                : "Paid & settled"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setInlineReceiptOrderId(null);
            setPrintStatus(null);
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
      </div>

      {/* Scrollable Thermal Paper Preview inside Right Card */}
      <div className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] p-3.5">
        <ThermalReceiptPaper order={inlineReceiptOrder} />
      </div>

      {printStatus && (
        <div
          className={`mx-4 mt-2 rounded-lg px-3 py-2 text-xs font-medium ${
            printStatus.ok
              ? "bg-emerald-500/12 text-[#16A34A]"
              : "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
          }`}
        >
          {printStatus.msg}
        </div>
      )}

      {/* Direct Print (1x Only) & Next Action Bar */}
      <div className="border-t border-[var(--border-subtle)] p-4 space-y-2">
        {(() => {
          const isUnpaid =
            inlineReceiptOrder.paidAmount === 0 && Boolean(inlineReceiptOrder.isOpenBill);
          const alreadyPrinted = isUnpaid
            ? Boolean(inlineReceiptOrder.billPrintedAt)
            : Boolean(inlineReceiptOrder.receiptPrintedAt);
          return (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={printing || alreadyPrinted}
                onClick={() => handleInlinePrint(inlineReceiptOrder)}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--pos-primary)] px-3 text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Printer className="h-4 w-4" />
                {alreadyPrinted
                  ? isUnpaid
                    ? "Bill Printed ✓ (Locked)"
                    : "Receipt Printed ✓"
                  : printing
                  ? "Printing..."
                  : isUnpaid
                  ? "Print Bill (1x)"
                  : "Print Receipt (1x)"}
              </button>
              {isUnpaid ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveOrderId(inlineReceiptOrder.id);
                    setInlineReceiptOrderId(null);
                    setPrintStatus(null);
                    setPaymentTab("Cash");
                  }}
                  className="h-10 rounded-lg bg-[#1c1917] px-3 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  {alreadyPrinted ? "Confirm Pay" : "Later / Pay"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setInlineReceiptOrderId(null);
                    setActiveOrderId(null);
                    setPrintStatus(null);
                  }}
                  className="h-10 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  New Order
                </button>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  ) : (
    <div className="flex h-full flex-col">
      {/* Invoice Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {activeOpenOrder ? activeOpenOrder.invoiceNo : t(state.locale, "invoice")}
          </h2>
          {activeOpenOrder ? (
            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700">
              Open Bill
            </span>
          ) : (
            cartItemCount > 0 && (
              <span className="rounded-full bg-[var(--pos-primary-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--pos-primary)] tabular-nums">
                {cartItemCount}
              </span>
            )
          )}
        </div>
        {activeOpenOrder ? (
          <button
            type="button"
            onClick={() => {
              setActiveOrderId(null);
              setCashReceivedInput("");
              setErrorMsg(null);
            }}
            className="text-xs font-semibold text-[var(--pos-primary)] hover:underline"
          >
            + New Order
          </button>
        ) : (
          cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setCashReceivedInput("");
              }}
              className="text-xs font-medium text-[var(--accent-danger)] hover:underline"
            >
              Clear
            </button>
          )
        )}
      </div>

      {/* Two-Stage Unpaid Bar: 1) Bill Printed / Awaiting Payment (Bill Folder), 2) Eating / Open Orders */}
      {(printedPendingBills.length > 0 || eatingOpenBills.length > 0) && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 space-y-2">
          {printedPendingBills.length > 0 && (
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-amber-700">
                <span>Bill Sent · Payment Pending ({printedPendingBills.length})</span>
                <span className="font-normal">Tap to confirm cash/card</span>
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {printedPendingBills.map((ob) => {
                  const selected = activeOpenOrder?.id === ob.id;
                  return (
                    <button
                      key={ob.id}
                      type="button"
                      onClick={() => {
                        setActiveOrderId(selected ? null : ob.id);
                        setConfirmedPaidOrder(null);
                        setCashReceivedInput("");
                        setErrorMsg(null);
                        setPrintStatus(null);
                      }}
                      className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                        selected
                          ? "border-amber-600 bg-amber-600 text-white"
                          : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      }`}
                    >
                      {ob.tableName || ob.invoiceNo} · {formatCurrency(ob.total, sym)} ✓
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {eatingOpenBills.length > 0 && (
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                <span>Open Orders ({eatingOpenBills.length})</span>
                {activeOpenOrder && !activeOpenOrder.billPrintedAt && (
                  <span>{activeOpenOrder.tableName || activeOpenOrder.customerName}</span>
                )}
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {eatingOpenBills.map((ob) => {
                  const selected = activeOpenOrder?.id === ob.id;
                  return (
                    <button
                      key={ob.id}
                      type="button"
                      onClick={() => {
                        setActiveOrderId(selected ? null : ob.id);
                        setConfirmedPaidOrder(null);
                        setCashReceivedInput("");
                        setErrorMsg(null);
                        setPrintStatus(null);
                      }}
                      className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                        selected
                          ? "border-[var(--pos-primary)] bg-[var(--pos-primary)] text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--pos-primary)]"
                      }`}
                    >
                      {ob.tableName || ob.invoiceNo} · {formatCurrency(ob.total, sym)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Customer & Coupon quick bar (for new cart only) */}
      {!activeOpenOrder && (
        <div className="grid grid-cols-[1fr_1.05fr] gap-2 border-b border-[var(--border-subtle)] px-5 py-2.5">
          <Select
            size="sm"
            ariaLabel="Customer"
            leadingIcon={<UserCheck className="h-3.5 w-3.5" />}
            value={selectedCustomerId}
            onChange={(val) => {
              setSelectedCustomerId(val);
              setErrorMsg(null);
            }}
            options={[
              { value: "", label: "Walk-in" },
              ...customers.map((c) => ({
                value: c.id,
                label: c.name,
                sublabel: c.phone,
              })),
            ]}
          />
          <div className="flex gap-1">
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon"
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-7 pr-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--pos-primary)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="h-9 shrink-0 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-semibold text-[var(--pos-primary)] hover:bg-[var(--pos-primary-soft)]"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      {/* Items List (either Open Running Order OR Current Cart) */}
      <div className="flex-1 overflow-y-auto px-5 py-3">
        {activeOpenOrder ? (
          <div className="space-y-3">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={handleAppendCartToOpenOrder}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--pos-primary-soft)] border border-[var(--pos-primary)] text-xs font-bold text-[var(--pos-primary)] hover:bg-[var(--pos-primary)] hover:text-white transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add {cartItemCount} Selected Item{cartItemCount > 1 ? "s" : ""} to {activeOpenOrder.invoiceNo}
              </button>
            )}

            <div className="divide-y divide-[var(--border-subtle)]">
              {activeOpenOrder.items.map((line) => {
                const modSum = line.modifiers.reduce((s, m) => s + m.price, 0);
                const lineTotal = (line.unitPrice + modSum) * line.qty;
                return (
                  <div key={line.lineId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-[var(--text-primary)]">
                        {line.qty}x {line.name}
                      </div>
                      {(line.variationName || line.modifiers.length > 0) && (
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {[line.variationName, ...line.modifiers.map((m) => m.name)]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      )}
                    </div>
                    <span className="font-bold text-[var(--text-primary)] tabular-nums">
                      {formatCurrency(lineTotal, sym)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center text-center">
            <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <p className="max-w-[220px] text-xs leading-relaxed text-[var(--text-muted)]">
              {t(state.locale, "noItemsInCart")}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {cart.map((line) => {
              const modSum = line.modifiers.reduce((s, m) => s + m.price, 0);
              const lineTotal = (line.unitPrice + modSum) * line.qty;
              return (
                <div key={line.lineKey} className="flex items-start gap-3 py-3">
                  <img
                    src={line.item.image}
                    alt={line.item.name}
                    className="h-12 w-12 shrink-0 rounded-lg object-cover border border-[var(--border-subtle)]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold leading-snug text-[var(--text-primary)] truncate">
                        {line.item.name}
                      </div>
                      <span className="shrink-0 text-sm font-bold text-[var(--text-primary)] tabular-nums">
                        {formatCurrency(lineTotal, sym)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                        {line.qty}x
                      </span>
                      {line.variationName ? ` · ${line.variationName}` : ""}
                      {line.modifiers.length > 0
                        ? ` · ${line.modifiers.map((m) => m.name).join(", ")}`
                        : ""}
                      {line.note ? ` · ${line.note}` : ""}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateLineQty(line.lineKey, -1)}
                        aria-label="Decrease quantity"
                        className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-semibold tabular-nums">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateLineQty(line.lineKey, 1)}
                        aria-label="Increase quantity"
                        className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLineQty(line.lineKey, -line.qty)}
                        aria-label="Remove item"
                        className="ml-auto text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Summary, Tendered Cash & Change Calculator, and Print/Pay Actions */}
      <div className="border-t border-[var(--border-subtle)] p-4 space-y-3">
        <div className="rounded-lg bg-[var(--bg-canvas)] p-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-[var(--text-secondary)]">
            <span>{t(state.locale, "subTotal")}</span>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              {formatCurrency(activeOpenOrder ? activeOpenOrder.subtotal : subtotal, sym)}
            </span>
          </div>
          {(activeOpenOrder ? activeOpenOrder.discount : discount) > 0 && (
            <div className="flex justify-between text-[var(--accent-success)]">
              <span>{t(state.locale, "discount")}</span>
              <span className="font-semibold tabular-nums">
                -{formatCurrency(activeOpenOrder ? activeOpenOrder.discount : discount, sym)}
              </span>
            </div>
          )}
          {(activeOpenOrder ? activeOpenOrder.vatAmount : vatAmount) > 0 && (
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>VAT ({activeOpenOrder ? activeOpenOrder.vatRate : state.settings.defaultVatPercent}%)</span>
              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(activeOpenOrder ? activeOpenOrder.vatAmount : vatAmount, sym)}
              </span>
            </div>
          )}
          <div className="border-t border-dashed border-[var(--border-strong)] pt-1.5 flex justify-between text-sm font-bold text-[var(--text-primary)]">
            <span>{activeOpenOrder ? "Bill Total" : t(state.locale, "totalPayment")}</span>
            <span className="tabular-nums">{formatCurrency(targetDueTotal, sym)}</span>
          </div>
        </div>

        {/* Payment Tabs */}
        <div className={`grid gap-1.5 rounded-lg bg-[var(--bg-subtle)] p-1 ${activeOpenOrder ? "grid-cols-2" : "grid-cols-3"}`}>
          {(activeOpenOrder
            ? [
                { id: "Cash" as const, label: "Cash", icon: Banknote },
                { id: "Digital" as const, label: "Card / bKash", icon: CreditCard },
              ]
            : [
                { id: "Cash" as const, label: "Cash", icon: Banknote },
                { id: "Digital" as const, label: "Card / bKash", icon: CreditCard },
                { id: "Due" as const, label: "Due (Credit)", icon: Clock },
              ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = paymentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPaymentTab(tab.id);
                  setErrorMsg(null);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--pos-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Cash Tendered + Auto Change Return Calculator */}
        {paymentTab === "Cash" && (activeOpenOrder || cart.length > 0) && (
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="cash-received" className="font-semibold text-[var(--text-secondary)] shrink-0">
                Cash Received
              </label>
              <div className="relative w-32">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-semibold text-[var(--text-muted)]">
                  {sym}
                </span>
                <input
                  id="cash-received"
                  type="number"
                  min={0}
                  value={cashReceivedInput}
                  onChange={(e) => {
                    setCashReceivedInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder={String(targetDueTotal)}
                  className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-6 pr-2 text-right font-bold text-[var(--text-primary)] tabular-nums focus:border-[var(--pos-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {[targetDueTotal, 500, 1000, 2000]
                .filter((amt, i, arr) => amt > 0 && arr.indexOf(amt) === i)
                .map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setCashReceivedInput(String(amt));
                      setErrorMsg(null);
                    }}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--pos-primary)] hover:text-[var(--pos-primary)] tabular-nums"
                  >
                    {amt === targetDueTotal ? "Exact" : formatCurrency(amt, sym)}
                  </button>
                ))}
            </div>

            {hasCashInput && (
              <div
                className={`flex items-center justify-between rounded-md px-2.5 py-1.5 font-bold tabular-nums ${
                  cashShortfall > 0
                    ? "bg-amber-500/12 text-amber-700"
                    : "bg-emerald-500/12 text-[#16A34A]"
                }`}
              >
                <span>{cashShortfall > 0 ? "Short Amount" : "Change to Return"}</span>
                <span>{formatCurrency(cashShortfall > 0 ? cashShortfall : changeAmount, sym)}</span>
              </div>
            )}
          </div>
        )}

        {paymentTab === "Digital" && (
          <div className="flex gap-2">
            {(["Card", "bKash"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDigitalMethod(m)}
                className={`flex-1 h-8 rounded-lg border text-xs font-semibold transition-colors ${
                  digitalMethod === m
                    ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-[var(--accent-danger-soft)] px-3 py-2 text-xs text-[var(--accent-danger)]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {activeOpenOrder ? (
          activeOpenOrder.billPrintedAt ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-md bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] font-semibold text-amber-800">
                <span>Bill Printed Once ✓ (No Reprint)</span>
                <span>Waiting Payment</span>
              </div>
              <button
                type="button"
                onClick={handleSettleOpenBill}
                className="h-10 w-full rounded-lg bg-[#16A34A] px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
              >
                Confirm Payment (Paid)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setInlineReceiptOrderId(activeOpenOrder.id);
                  setPrintStatus(null);
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Bill (1x)
              </button>
              <button
                type="button"
                onClick={handleSettleOpenBill}
                className="h-10 rounded-lg bg-[var(--pos-primary)] px-2 text-xs font-bold text-white transition-colors hover:bg-[var(--pos-primary-hover)]"
              >
                Collect & Paid
              </button>
            </div>
          )
        ) : (
          <div className="grid grid-cols-[1fr_1.15fr] gap-2">
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleSendOpenBill}
              className="h-10 rounded-lg bg-[#1c1917] px-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              + Add Order
            </button>
            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handlePlaceOrder}
              className="h-10 rounded-lg bg-[var(--pos-primary)] px-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--pos-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Direct Invoice
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <AppShell
      searchQuery={search}
      onSearchChange={setSearch}
      searchPlaceholder={t(state.locale, "searchMenu")}
    >
      <div className="flex min-h-[calc(100vh-4rem)] flex-col lg:flex-row">
        {/* Left/Center Menu Workspace */}
        <div className="min-w-0 flex-1 p-3.5 sm:p-6 space-y-4 sm:space-y-5 pb-28 lg:pb-6">
          {/* Mobile Dark Quick Order Strip (< lg, Food App Style) */}
          <div className="rounded-xl bg-[#1c1917] p-3 text-white lg:hidden space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[var(--pos-primary)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  POS Live
                </span>
                <span className="text-xs font-semibold text-stone-200 truncate">
                  {state.settings.restaurantName} · {visibleItems.length} Dishes
                </span>
              </div>
              <span className="text-[11px] font-medium text-amber-400 tabular-nums">
                {cartItemCount > 0 ? `${cartItemCount} in cart` : "Ready"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Select
                size="sm"
                ariaLabel="Order Type Mobile"
                value={orderType}
                onChange={(val) => {
                  setOrderType(val as OrderType);
                  setErrorMsg(null);
                }}
                options={[
                  { value: "Dine In", label: "Dine In" },
                  { value: "Takeaway", label: "Takeaway" },
                  { value: "Delivery", label: "Delivery" },
                ]}
              />

              {orderType === "Dine In" && state.settings.tableManagement ? (
                <Select
                  size="sm"
                  align="right"
                  ariaLabel="Select Table Mobile"
                  value={selectedTableId}
                  onChange={handleSelectTable}
                  options={[
                    {
                      value: "",
                      label: state.settings.dineInRequiresTable ? "Table *" : "Optional Table",
                    },
                    ...state.tables.map((tbl) => ({
                      value: tbl.id,
                      label: tbl.name,
                      sublabel: `${tbl.zone} · ${tbl.status}`,
                    })),
                  ]}
                />
              ) : (
                <div className="flex items-center justify-center rounded-lg bg-white/10 px-2 text-[11px] font-semibold text-stone-200">
                  {orderType}
                </div>
              )}
            </div>
          </div>

          {/* Mobile App Category Tiles (< lg, horizontal strip or 3-col "See All" grid) */}
          {!isWaiterMobile && (
            <div className="lg:hidden space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">Categories</h2>
                <button
                  type="button"
                  onClick={() => setShowAllMobileCats((v) => !v)}
                  className="text-xs font-semibold text-[var(--pos-primary)]"
                >
                  {showAllMobileCats ? "Compact Strip" : "See All"}
                </button>
              </div>
              <div
                className={
                  showAllMobileCats
                    ? "grid grid-cols-3 gap-2"
                    : "no-scrollbar flex gap-2.5 overflow-x-auto pb-1"
                }
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-colors ${
                    showAllMobileCats ? "w-full" : "w-[74px] shrink-0"
                  } ${
                    selectedCategory === "all"
                      ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      selectedCategory === "all"
                        ? "bg-[var(--pos-primary)] text-white"
                        : "bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </div>
                  <span className="w-full truncate text-[11px] font-semibold">All</span>
                </button>
                {activeCategories.map((cat) => {
                  const Icon = categoryIconMap[cat.icon] ?? Utensils;
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-colors ${
                        showAllMobileCats ? "w-full" : "w-[74px] shrink-0"
                      } ${
                        active
                          ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          active
                            ? "bg-[var(--pos-primary)] text-white"
                            : "bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="w-full truncate text-[11px] font-semibold">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Desktop 4x2 Category Grid (Hidden in Waiter Simple Mobile mode) */}
          {!isWaiterMobile && (
            <section aria-label="Menu Categories" className="hidden lg:block">
              <div className="grid grid-cols-4 gap-3">
                {/* All Menu card */}
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                    selectedCategory === "all"
                      ? "border-[var(--pos-primary)] bg-[var(--pos-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      selectedCategory === "all"
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <LayoutGrid className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">
                      {t(state.locale, "allMenu")}
                    </div>
                    <div
                      className={`text-xs tabular-nums ${
                        selectedCategory === "all" ? "text-orange-100" : "text-[var(--text-muted)]"
                      }`}
                    >
                      {state.items.filter((i) => i.inStock).length}{" "}
                      {t(state.locale, "inStockSuffix")}
                    </div>
                  </div>
                </button>

                {activeCategories.slice(0, 7).map((cat) => {
                  const Icon = categoryIconMap[cat.icon] ?? Utensils;
                  const count = state.items.filter(
                    (i) => i.categoryId === cat.id && i.inStock
                  ).length;
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? "border-[var(--pos-primary)] bg-[var(--pos-primary)] text-white"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{cat.name}</div>
                        <div
                          className={`text-xs tabular-nums ${
                            active ? "text-orange-100" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {count} {t(state.locale, "inStockSuffix")}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Bill Sent · Awaiting Payment Strip above dishes (quick confirmation when waiter returns with cash/card) */}
          {printedPendingBills.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <Receipt className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Bill Printed · Payment Pending ({printedPendingBills.length}):</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {printedPendingBills.map((pb) => (
                  <button
                    key={pb.id}
                    type="button"
                    onClick={() => {
                      setActiveOrderId(pb.id);
                      setConfirmedPaidOrder(null);
                      setInlineReceiptOrderId(null);
                      setCashReceivedInput("");
                      setPaymentTab("Cash");
                      setMobileCartOpen(true);
                    }}
                    className="rounded-md bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 tabular-nums"
                  >
                    {pb.tableName || pb.invoiceNo} · {formatCurrency(pb.total, sym)} → Confirm Pay
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Section Title + Desktop Order Type & Table Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              {activeCategoryName}
            </h1>

            <div className="hidden lg:flex flex-wrap items-center gap-2">
              <Select
                size="sm"
                align="right"
                ariaLabel="Order Type"
                className="w-36"
                value={orderType}
                onChange={(val) => {
                  setOrderType(val as OrderType);
                  setErrorMsg(null);
                }}
                options={[
                  { value: "Dine In", label: "Dine In" },
                  { value: "Takeaway", label: "Takeaway" },
                  { value: "Delivery", label: "Delivery" },
                ]}
              />

              {orderType === "Dine In" && state.settings.tableManagement && (
                <Select
                  size="sm"
                  align="right"
                  ariaLabel="Select Table"
                  className="w-44"
                  value={selectedTableId}
                  onChange={handleSelectTable}
                  options={[
                    {
                      value: "",
                      label: state.settings.dineInRequiresTable
                        ? "Select Table *"
                        : "Optional Table",
                    },
                    ...state.tables.map((tbl) => ({
                      value: tbl.id,
                      label: tbl.name,
                      sublabel: `${tbl.zone} · ${tbl.status}`,
                    })),
                  ]}
                />
              )}
            </div>
          </div>

          {/* 2-Column Mobile Food App Cards / 3-Column Desktop Dish Cards */}
          {visibleItems.length === 0 ? (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]">
              No dishes match your search or selected category.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 xl:grid-cols-3">
              {visibleItems.map((item) => {
                const qty = getItemCartQty(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-xl sm:rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 sm:p-3.5 transition-colors ${
                      !item.inStock ? "opacity-55" : ""
                    }`}
                  >
                    {/* Mobile: Food App vertical card | Tablet/Desktop: Horizontal thumbnail + description */}
                    <button
                      type="button"
                      onClick={() => item.inStock && openItemModal(item)}
                      className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3 text-left"
                    >
                      <div className="relative w-full sm:w-auto shrink-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-24 w-full sm:h-16 sm:w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--pos-primary-soft)]/50 p-1.5 sm:p-0 object-contain sm:object-cover"
                        />
                        <span className="absolute right-1.5 top-1.5 rounded bg-[var(--bg-surface)]/90 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] tabular-nums sm:hidden">
                          #{item.serial}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 w-full">
                        <div className="flex items-center justify-between gap-1.5">
                          <h3 className="truncate text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            {item.name}
                          </h3>
                          <span className="hidden sm:inline shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                            #{item.serial}
                          </span>
                        </div>
                        <p className="mt-0.5 sm:mt-1 line-clamp-1 sm:line-clamp-2 text-[11px] sm:text-xs leading-relaxed text-[var(--text-muted)]">
                          {item.description}
                        </p>
                      </div>
                    </button>

                    {/* Bottom row: Bold Price + Inline Stepper */}
                    <div className="mt-2.5 sm:mt-3 flex items-center justify-between pt-1">
                      <div className="min-w-0">
                        <span className="text-sm sm:text-lg font-bold text-[var(--pos-primary)] sm:text-[var(--text-primary)] tabular-nums">
                          {formatCurrency(item.price, sym)}
                        </span>
                        {!item.inStock && (
                          <span className="ml-1.5 text-[10px] sm:text-[11px] font-medium text-[var(--accent-danger)]">
                            Out
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2">
                        {(qty > 0) && (
                          <>
                            <button
                              type="button"
                              onClick={() => quickDecrement(item.id)}
                              aria-label={`Remove one ${item.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg sm:rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-4 sm:w-5 text-center text-xs sm:text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                              {qty}
                            </span>
                          </>
                        )}
                        {qty === 0 && (
                          <span className="hidden sm:flex items-center gap-2">
                            <button
                              type="button"
                              disabled
                              aria-label={`Remove one ${item.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                              0
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={!item.inStock}
                          onClick={() => quickIncrement(item)}
                          aria-label={`Add one ${item.name}`}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg sm:rounded-md transition-colors ${
                            qty > 0
                              ? "bg-[var(--pos-primary)] text-white hover:bg-[var(--pos-primary-hover)]"
                              : "bg-[var(--pos-primary)] text-white sm:bg-[var(--bg-subtle)] sm:text-[var(--text-secondary)] sm:hover:bg-[var(--pos-primary)] sm:hover:text-white"
                          } disabled:opacity-40`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Fixed Desktop Invoice Panel */}
        <aside
          aria-label="Current Invoice"
          className="hidden lg:block w-[355px] xl:w-[380px] shrink-0 bg-[var(--bg-surface)] sticky top-[62px] mr-4 sm:mr-6 mb-4 mt-1 h-[calc(100vh-5rem)] rounded-lg border border-[var(--border-subtle)]"
        >
          {invoicePanelContent}
        </aside>
      </div>

      {/* Mobile Floating Invoice / Open Bills Bar */}
      {(cartItemCount > 0 || openBills.length > 0 || inlineReceiptOrder) && (
        <div className="fixed bottom-[72px] left-3 right-3 z-20 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex h-12 w-full items-center justify-between rounded-lg bg-[var(--pos-primary)] px-4 text-sm font-semibold text-white shadow-lg"
          >
            <span>
              {cartItemCount > 0
                ? `Review Order (${cartItemCount} ${cartItemCount === 1 ? "item" : "items"})`
                : `Open Bills (${openBills.length}) · Settle / Print`}
            </span>
            <span className="tabular-nums">
              {cartItemCount > 0 ? formatCurrency(totalPayment, sym) : "View"}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-surface)] lg:hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
            <span className="text-sm font-semibold">Current Order</span>
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{invoicePanelContent}</div>
        </div>
      )}

      {/* Dish Detail / Variations / Add-ons Modal (matching Image 2 patterns) */}
      {modalItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={modalItem.name}
        >
          <div className="w-full max-w-md rounded-t-lg sm:rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xl">
            <div className="flex items-center gap-3.5 border-b border-[var(--border-subtle)] p-4">
              <img
                src={modalItem.image}
                alt={modalItem.name}
                className="h-16 w-16 rounded-lg border border-[var(--border-subtle)] object-cover"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{modalItem.name}</h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{modalItem.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalItem(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-4 space-y-4">
              {modalItem.variations.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                    Choose Option
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {modalItem.variations.map((v, idx) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setModalVariationIdx(idx)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          modalVariationIdx === idx
                            ? "border-[var(--pos-primary)] bg-[var(--pos-primary)] text-white"
                            : "border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        {v.name} · {formatCurrency(v.price, sym)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {modalItem.modifierGroupIds.map((gid) => {
                const group = state.modifierGroups.find((g) => g.id === gid);
                if (!group) return null;
                return (
                  <div key={group.id}>
                    <div className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                      {group.name}
                    </div>
                    <div className="space-y-1.5">
                      {group.items.map((mod) => {
                        const checked = modalModifierIds.includes(mod.id);
                        return (
                          <label
                            key={mod.id}
                            className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs hover:bg-[var(--bg-hover)]"
                          >
                            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setModalModifierIds((prev) =>
                                      group.multiSelect ? [...prev, mod.id] : [mod.id]
                                    );
                                  } else {
                                    setModalModifierIds((prev) => prev.filter((id) => id !== mod.id));
                                  }
                                }}
                                className="h-4 w-4 accent-[var(--pos-primary)]"
                              />
                              {mod.name}
                            </span>
                            <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                              {mod.price > 0 ? `+${formatCurrency(mod.price, sym)}` : "Free"}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Kitchen Note (Optional)
                </label>
                <input
                  type="text"
                  value={modalNote}
                  onChange={(e) => setModalNote(e.target.value)}
                  placeholder="e.g. No onion, extra crispy..."
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)] focus:border-[var(--pos-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-6 text-center text-sm font-bold tabular-nums">{modalQty}</span>
                <button
                  type="button"
                  onClick={() => setModalQty((q) => q + 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={addModalToCart}
                className="h-10 flex-1 rounded-lg bg-[var(--pos-primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
              >
                Add to Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
