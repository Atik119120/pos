"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  Home,
  LayoutGrid,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  User,
  Utensils,
} from "lucide-react";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";
import { MenuItem, OrderItemModifier } from "@/lib/types";
import { Select } from "@/components/ui/Select";

interface QrCartLine {
  lineKey: string;
  item: MenuItem;
  qty: number;
  variationName?: string;
  unitPrice: number;
  modifiers: OrderItemModifier[];
}

export default function QrMenuPage() {
  const { state, placeOrder } = useRestro();
  const sym = state.settings.currencySymbol;

  const [tab, setTab] = useState<
    "home" | "categories" | "detail" | "cart" | "checkout" | "confirmed" | "orders" | "profile"
  >("home");
  const [confirmedInvoiceNo, setConfirmedInvoiceNo] = useState<string>("");
  const [selectedTableId, setSelectedTableId] = useState<string>(state.tables[0]?.id ?? "t-1");
  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState("all");
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [varIdx, setVarIdx] = useState(0);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [detailQty, setDetailQty] = useState(1);
  const [cart, setCart] = useState<QrCartLine[]>([]);
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");
  const [paymentChoice, setPaymentChoice] = useState<"Pay at Counter" | "bKash" | "Card">(
    "Pay at Counter"
  );
  const [guestName, setGuestName] = useState("");
  const [orderTabFilter, setOrderTabFilter] = useState<"All" | "Ongoing" | "Completed" | "Canceled">(
    "All"
  );

  const selectedTable = state.tables.find((t) => t.id === selectedTableId);
  const onlineItems = useMemo(
    () =>
      state.items.filter((i) => {
        if (!i.online || !i.inStock) return false;
        if (selectedCat !== "all" && i.categoryId !== selectedCat) return false;
        if (search.trim() && !i.name.toLowerCase().includes(search.trim().toLowerCase())) {
          return false;
        }
        return true;
      }),
    [state.items, selectedCat, search]
  );

  const subtotal = cart.reduce((s, l) => {
    const modSum = l.modifiers.reduce((ms, m) => ms + m.price, 0);
    return s + (l.unitPrice + modSum) * l.qty;
  }, 0);

  const coupon = state.coupons.find(
    (c) => c.active && c.code.toUpperCase() === appliedPromo.toUpperCase()
  );
  const discount =
    coupon && subtotal >= coupon.minOrder
      ? coupon.type === "percent"
        ? Math.round((subtotal * coupon.value) / 100)
        : Math.min(subtotal, coupon.value)
      : 0;
  const total = Math.max(0, subtotal - discount);

  const openDetail = (item: MenuItem) => {
    setActiveItem(item);
    setVarIdx(0);
    setAddonIds([]);
    setDetailQty(1);
    setTab("detail");
  };

  const handleAddToCart = () => {
    if (!activeItem) return;
    const chosenVar = activeItem.variations[varIdx];
    const allMods = state.modifierGroups.flatMap((g) => g.items);
    const chosenMods = addonIds
      .map((id) => allMods.find((m) => m.id === id))
      .filter((m): m is OrderItemModifier => Boolean(m));
    const lineKey = `${activeItem.id}::${chosenVar?.name ?? "base"}::${[...addonIds].sort().join(",")}`;

    setCart((prev) => {
      const idx = prev.findIndex((l) => l.lineKey === lineKey);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + detailQty } : l));
      }
      return [
        ...prev,
        {
          lineKey,
          item: activeItem,
          qty: detailQty,
          variationName: chosenVar?.name,
          unitPrice: chosenVar?.price ?? activeItem.price,
          modifiers: chosenMods,
        },
      ];
    });
    setTab("cart");
  };

  const handleSubmitQrOrder = () => {
    const res = placeOrder({
      idempotencyKey: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "Dine In",
      source: "QR",
      tableId: selectedTableId,
      customerName: guestName.trim() || `Guest (${selectedTable?.name ?? "Table"})`,
      items: cart.map((l) => ({
        item: l.item,
        qty: l.qty,
        variationName: l.variationName,
        unitPrice: l.unitPrice,
        modifiers: l.modifiers,
      })),
      couponCode: appliedPromo || undefined,
      paymentMethod: paymentChoice,
      paidAmount: paymentChoice === "Pay at Counter" ? 0 : total,
    });
    if (res.ok) {
      setConfirmedInvoiceNo(res.data?.invoiceNo ?? "");
      setCart([]);
      setAppliedPromo("");
      setPromoInput("");
      setTab("confirmed");
    }
  };

  const qrOrders = state.orders.filter((o) => {
    if (o.source !== "QR") return false;
    if (orderTabFilter === "Ongoing") {
      return ["qr_pending", "pending", "preparing", "ready"].includes(o.status);
    }
    if (orderTabFilter === "Completed") {
      return o.status === "served" || o.status === "completed";
    }
    if (orderTabFilter === "Canceled") {
      return o.status === "cancelled";
    }
    return true;
  });

  const cartQty = cart.reduce((s, l) => s + l.qty, 0);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center py-0 sm:py-6">
      {/* Desktop helper bar */}
      <div className="hidden sm:flex w-full max-w-[420px] items-center justify-between pb-3 text-xs text-[var(--text-muted)]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--pos-primary)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Cashier POS
        </Link>
        <span>Mobile QR Self-Order View</span>
      </div>

      {/* Mobile App Frame (exact Android UI Kit proportions from Image 2) */}
      <div className="relative flex w-full max-w-[420px] h-dvh sm:h-[820px] flex-col overflow-hidden bg-[var(--bg-surface)] sm:rounded-[28px] sm:border sm:border-[var(--border-subtle)] sm:shadow-xl">
        {/* Top Bar */}
        {tab === "home" && (
          <div className="px-4 pt-4 pb-3 space-y-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {state.settings.logoUrl ? (
                  <img
                    src={state.settings.logoUrl}
                    alt={state.settings.restaurantName}
                    className="h-12 w-auto shrink-0 object-contain"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                    <MapPin className="h-4 w-4" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                    <MapPin className="h-3 w-3 text-[#f97316]" />
                    <span>{state.settings.restaurantName} · Table</span>
                  </div>
                  <Select
                    size="sm"
                    className="mt-0.5 w-40"
                    ariaLabel="Choose table"
                    value={selectedTableId}
                    onChange={setSelectedTableId}
                    options={state.tables.map((tbl) => ({
                      value: tbl.id,
                      label: tbl.name,
                      sublabel: tbl.zone,
                    }))}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab("orders")}
                  aria-label="Order updates"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                >
                  <Bell className="h-4 w-4" />
                  {qrOrders.some((o) => o.status !== "completed" && o.status !== "cancelled") && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#f97316]" />
                  )}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search food, dosa, pizza, drinks..."
                className="h-10 w-full rounded-xl bg-[var(--bg-subtle)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              />
            </div>
          </div>
        )}

        {/* Sub-page Headers */}
        {tab !== "home" && tab !== "profile" && (
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
            <button
              type="button"
              onClick={() => setTab(tab === "checkout" ? "cart" : "home")}
              aria-label="Go back"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h1 className="text-base font-bold">
              {tab === "categories" && "Categories"}
              {tab === "detail" && "Food Details"}
              {tab === "cart" && `My Cart (${cartQty})`}
              {tab === "checkout" && "Checkout"}
              {tab === "confirmed" && "Order Confirmed"}
              {tab === "orders" && "My Orders"}
            </h1>
            <div className="w-9" />
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
          {tab === "home" && (
            <>
              {/* Promo Banner (Dark Charcoal + Food Orange matching Screen 08) */}
              <div className="flex items-center justify-between rounded-2xl bg-[#1c1917] p-4 text-white">
                <div className="space-y-1.5">
                  <span className="inline-block rounded-full bg-[#f97316] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Special Offer
                  </span>
                  <div className="text-lg font-bold leading-tight">Save 10% with SAVE10</div>
                  <div className="text-xs text-stone-300">
                    Min order {formatCurrency(300, sym)} · Dine-in QR Menu
                  </div>
                </div>
                <img
                  src="/dishes/burger.svg"
                  alt="Featured Dish"
                  className="h-16 w-16 rounded-xl bg-white/10 p-1"
                />
              </div>

              {/* Categories */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-bold">Categories</h2>
                  <button
                    type="button"
                    onClick={() => setTab("categories")}
                    className="text-xs font-semibold text-[#f97316]"
                  >
                    See all
                  </button>
                </div>
                <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCat("all")}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      selectedCat === "all"
                        ? "border-[#f97316] bg-[#f97316] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Utensils className="h-3.5 w-3.5" />
                    All
                  </button>
                  {state.categories
                    .filter((c) => c.active)
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCat(c.id)}
                        className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                          selectedCat === c.id
                            ? "border-[#f97316] bg-[#f97316] text-white"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                        }`}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        {c.name}
                      </button>
                    ))}
                </div>
              </div>

              {/* Popular Dishes */}
              <div>
                <h2 className="mb-2.5 text-sm font-bold">Menu Items</h2>
                <div className="grid grid-cols-2 gap-3">
                  {onlineItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openDetail(item)}
                      className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-left hover:border-[#f97316] transition-colors"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-24 w-full rounded-xl object-contain p-1.5 bg-[var(--pos-primary-soft)]/60"
                      />
                      <div className="mt-2 text-xs font-bold leading-snug line-clamp-1">
                        {item.name}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                        <span className="tabular-nums">{item.rating}</span>
                        <span>·</span>
                        <span className="tabular-nums">{item.prepMins}m</span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-sm font-bold text-[#f97316] tabular-nums">
                          {formatCurrency(item.price, sym)}
                        </span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#f97316] text-white">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Screen 09: Full Categories Grid */}
          {tab === "categories" && (
            <div className="grid grid-cols-2 gap-3">
              {state.categories
                .filter((c) => c.active)
                .map((c) => {
                  const count = state.items.filter((i) => i.online && i.inStock && i.categoryId === c.id).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCat(c.id);
                        setTab("home");
                      }}
                      className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-center hover:border-[#f97316]"
                    >
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--pos-primary-soft)] text-[#f97316]">
                        <Flame className="h-7 w-7" />
                      </div>
                      <div className="text-sm font-bold">{c.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {count} Items
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {/* Item Detail View */}
          {tab === "detail" && activeItem && (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--pos-primary-soft)]/50 p-4 flex justify-center">
                <img src={activeItem.image} alt={activeItem.name} className="h-44 w-44 object-contain" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">{activeItem.name}</h2>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    <span className="font-semibold text-[var(--text-primary)]">{activeItem.rating}</span>
                    <span>· {activeItem.prepMins} mins prep</span>
                  </div>
                </div>
                <div className="text-xl font-bold text-[#f97316] tabular-nums">
                  {formatCurrency(
                    activeItem.variations[varIdx]?.price ?? activeItem.price,
                    sym
                  )}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {activeItem.description}
              </p>

              {activeItem.variations.length > 0 && (
                <div>
                  <div className="mb-2 text-xs font-bold">Choose Size / Option</div>
                  <div className="flex flex-wrap gap-2">
                    {activeItem.variations.map((v, idx) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVarIdx(idx)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                          varIdx === idx
                            ? "border-[#f97316] bg-[#f97316] text-white"
                            : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {v.name} · {formatCurrency(v.price, sym)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeItem.modifierGroupIds.map((gid) => {
                const group = state.modifierGroups.find((g) => g.id === gid);
                if (!group) return null;
                return (
                  <div key={group.id}>
                    <div className="mb-2 text-xs font-bold">{group.name}</div>
                    <div className="space-y-2">
                      {group.items.map((m) => (
                        <label
                          key={m.id}
                          className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2.5 text-xs"
                        >
                          <span className="flex items-center gap-2.5 font-medium">
                            <input
                              type="checkbox"
                              checked={addonIds.includes(m.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setAddonIds((prev) =>
                                    group.multiSelect ? [...prev, m.id] : [m.id]
                                  );
                                } else {
                                  setAddonIds((prev) => prev.filter((id) => id !== m.id));
                                }
                              }}
                              className="h-4 w-4 accent-[#f97316]"
                            />
                            {m.name}
                          </span>
                          <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                            {m.price > 0 ? `+${formatCurrency(m.price, sym)}` : "Free"}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold tabular-nums">{detailQty}</span>
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => q + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f97316] text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="h-11 flex-1 rounded-xl bg-[#f97316] text-sm font-semibold text-white hover:bg-[#ea580c]"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          )}

          {/* My Cart View */}
          {tab === "cart" && (
            <div className="space-y-4">
              {cart.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <ShoppingBag className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
                  <p className="text-sm text-[var(--text-muted)]">Your cart is empty.</p>
                  <button
                    type="button"
                    onClick={() => setTab("home")}
                    className="rounded-xl bg-[#f97316] px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    Browse Menu
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {cart.map((line) => {
                      const modSum = line.modifiers.reduce((s, m) => s + m.price, 0);
                      return (
                        <div
                          key={line.lineKey}
                          className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-3"
                        >
                          <img
                            src={line.item.image}
                            alt={line.item.name}
                            className="h-14 w-14 rounded-xl object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold">{line.item.name}</div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {formatCurrency(line.unitPrice + modSum, sym)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev
                                    .map((l) =>
                                      l.lineKey === line.lineKey ? { ...l, qty: l.qty - 1 } : l
                                    )
                                    .filter((l) => l.qty > 0)
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((l) =>
                                    l.lineKey === line.lineKey ? { ...l, qty: l.qty + 1 } : l
                                  )
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f97316] text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) => prev.filter((l) => l.lineKey !== line.lineKey))
                              }
                              className="ml-1 text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Promo Code (e.g. SAVE10)"
                      className="h-10 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setAppliedPromo(promoInput.trim())}
                      className="h-10 rounded-xl bg-[var(--pos-primary-soft)] px-4 text-xs font-bold text-[#f97316]"
                    >
                      Apply
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-canvas)] p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">Subtotal</span>
                      <span className="font-semibold tabular-nums">{formatCurrency(subtotal, sym)}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-[#16a34a]">
                        <span>Discount ({appliedPromo.toUpperCase()})</span>
                        <span className="font-semibold tabular-nums">-{formatCurrency(discount, sym)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2 text-sm font-bold">
                      <span>Total</span>
                      <span className="tabular-nums">{formatCurrency(total, sym)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab("checkout")}
                    className="h-11 w-full rounded-xl bg-[#f97316] text-sm font-semibold text-white hover:bg-[#ea580c]"
                  >
                    Proceed to Checkout
                  </button>
                </>
              )}
            </div>
          )}

          {/* Checkout View */}
          {tab === "checkout" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] p-4 space-y-2">
                <div className="text-xs font-bold text-[var(--text-muted)]">Table & Guest</div>
                <div className="text-sm font-bold">
                  {selectedTable?.name} · {selectedTable?.zone}
                </div>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Your Name (Optional)"
                  className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] p-4 space-y-2.5">
                <div className="text-xs font-bold text-[var(--text-muted)]">Payment Method</div>
                {(["Pay at Counter", "bKash", "Card"] as const).map((pm) => (
                  <label
                    key={pm}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2.5 text-xs font-semibold"
                  >
                    <span>{pm}</span>
                    <input
                      type="radio"
                      name="qr-pm"
                      checked={paymentChoice === pm}
                      onChange={() => setPaymentChoice(pm)}
                      className="h-4 w-4 accent-[#f97316]"
                    />
                  </label>
                ))}
              </div>

              <div className="rounded-2xl bg-[var(--bg-canvas)] p-4 space-y-2 text-xs">
                <div className="flex justify-between text-sm font-bold">
                  <span>Total Payable</span>
                  <span className="text-[#f97316] tabular-nums">{formatCurrency(total, sym)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmitQrOrder}
                className="h-11 w-full rounded-xl bg-[#f97316] text-sm font-semibold text-white hover:bg-[#ea580c]"
              >
                Place Order
              </button>
            </div>
          )}

          {/* Screen 15: Order Confirmation */}
          {tab === "confirmed" && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/12 text-[#16a34a]">
                <CheckCircle2 className="h-11 w-11" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-bold">Order Confirmed!</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Your order has been sent to {state.settings.restaurantName}.
                </p>
              </div>
              <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Order ID</span>
                  <span className="font-bold tabular-nums">{confirmedInvoiceNo || "Submitted"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Table</span>
                  <span className="font-semibold">{selectedTable?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Estimated Prep</span>
                  <span className="font-semibold">15 - 25 mins</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab("orders")}
                className="h-11 w-full rounded-xl bg-[#f97316] text-sm font-semibold text-white hover:bg-[#ea580c]"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => setTab("home")}
                className="text-xs font-semibold text-[#f97316]"
              >
                Back to Home
              </button>
            </div>
          )}

          {/* My Orders Tracker */}
          {tab === "orders" && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 text-xs">
                {(["All", "Ongoing", "Completed", "Canceled"] as const).map((ft) => (
                  <button
                    key={ft}
                    type="button"
                    onClick={() => setOrderTabFilter(ft)}
                    className={`rounded-lg py-1.5 font-semibold ${
                      orderTabFilter === ft
                        ? "bg-[var(--bg-surface)] text-[#f97316] shadow-xs"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {ft}
                  </button>
                ))}
              </div>

              {qrOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  No QR orders in this category yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {qrOrders.map((ord) => {
                    const stepIdx =
                      ord.status === "qr_pending"
                        ? 0
                        : ord.status === "pending"
                        ? 1
                        : ord.status === "preparing"
                        ? 2
                        : 3;
                    return (
                      <div
                        key={ord.id}
                        className="rounded-2xl border border-[var(--border-subtle)] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-sm font-bold">{ord.invoiceNo}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {ord.tableName} · {formatCurrency(ord.total, sym)}
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              ord.status === "cancelled"
                                ? "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                                : "bg-[var(--pos-primary-soft)] text-[#f97316]"
                            }`}
                          >
                            {ord.status.replace("_", " ")}
                          </span>
                        </div>

                        {ord.status !== "cancelled" && (
                          <div className="grid grid-cols-4 gap-1 pt-1">
                            {["Sent", "Accepted", "Cooking", "Ready"].map((lbl, i) => (
                              <div key={lbl} className="flex flex-col items-center gap-1">
                                <div
                                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                                    i <= stepIdx
                                      ? "bg-[#f97316] text-white"
                                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                                  }`}
                                >
                                  {i <= stepIdx ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                                </div>
                                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                                  {lbl}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Screen 18: Profile / Store Hub */}
          {tab === "profile" && (
            <div className="-m-4 space-y-4">
              <div className="bg-gradient-to-br from-[#f97316] to-[#ea580c] p-5 text-white">
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-16 items-center justify-center rounded-xl bg-white p-1.5">
                    <img
                      src={state.settings.logoUrl || "/logo.png"}
                      alt={state.settings.restaurantName}
                      className="h-11 w-auto object-contain"
                    />
                  </div>
                  <div>
                    <div className="text-base font-bold">{guestName || "Guest Diner"}</div>
                    <div className="text-xs text-orange-100">
                      {state.settings.restaurantName} · {selectedTable?.name}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-4 space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => setTab("orders")}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 font-semibold"
                >
                  <span className="flex items-center gap-2.5">
                    <ClipboardList className="h-4 w-4 text-[#f97316]" />
                    My Orders
                  </span>
                  <span className="text-[var(--text-muted)]">{qrOrders.length}</span>
                </button>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 space-y-1">
                  <div className="font-semibold">Restaurant Info</div>
                  <div className="text-[var(--text-muted)]">{state.settings.address}</div>
                  <div className="text-[var(--text-muted)]">{state.settings.phone}</div>
                </div>
                <Link
                  href="/"
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 font-semibold text-[#f97316]"
                >
                  <span className="flex items-center gap-2.5">
                    <Store className="h-4 w-4" />
                    Switch to Staff POS App
                  </span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Nav Bar (Screen 08 / 17 / 18 Orange 5-Tab Navigation) */}
        <div className="absolute bottom-0 left-0 right-0 flex h-16 items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2">
          {[
            { id: "home" as const, label: "Home", icon: Home },
            { id: "categories" as const, label: "Categories", icon: LayoutGrid },
            { id: "cart" as const, label: "Cart", icon: ShoppingBag, badge: cartQty },
            { id: "orders" as const, label: "Orders", icon: ClipboardList },
            { id: "profile" as const, label: "Profile", icon: User },
          ].map((b) => {
            const Icon = b.icon;
            const active = tab === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setTab(b.id)}
                className={`relative flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
                  active ? "text-[#f97316]" : "text-[var(--text-muted)]"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{b.label}</span>
                {b.badge !== undefined && b.badge > 0 && (
                  <span className="absolute right-1.5 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#f97316] px-1 text-[9px] font-bold text-white tabular-nums">
                    {b.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
