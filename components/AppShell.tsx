"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutGrid,
  ChefHat,
  Package,
  Wallet,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  FileBarChart2,
  CheckCircle2,
  AlertTriangle,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  ChevronDown,
  Store,
  LogOut,
  LineChart,
  Lock,
  Mail,
} from "lucide-react";
import { useRestro } from "@/lib/store";
import { t } from "@/lib/i18n";

interface AppShellProps {
  children: React.ReactNode;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
}

interface SubLink {
  href: string;
  label: string;
  badge?: number;
}

interface DirectLink {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
}

interface AccordionGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  defaultHref: string;
  badge?: number;
  items: SubLink[];
}

function SidebarNavList({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { state } = useRestro();

  const qrPendingCount = state.orders.filter((o) => o.status === "qr_pending").length;
  const openKotCount = state.kots.filter(
    (k) => k.status === "pending" || k.status === "preparing" || k.status === "ready"
  ).length;
  const dueCount = state.orders.filter((o) => o.dueAmount > 0 && o.status !== "cancelled").length;

  const currentTab = searchParams.get("tab");
  const isItemActive = (href: string) => {
    const [basePath, query] = href.split("?");
    if (basePath === "/") return pathname === "/" || pathname === "/pos";
    if (pathname !== basePath) return false;
    if (!query) {
      if (basePath === "/orders") return currentTab !== "qr";
      if (basePath === "/tables") return currentTab !== "reservations";
      return !currentTab;
    }
    const targetTab = new URLSearchParams(query).get("tab");
    return currentTab === targetTab;
  };

  const topDirect: DirectLink[] = [
    { href: "/", label: "POS", icon: LayoutGrid },
    { href: "/dashboard", label: "Dashboard", icon: LineChart },
    { href: "/kitchen", label: "Kitchen (KOT)", icon: ChefHat, badge: openKotCount },
  ];

  const groups: AccordionGroup[] = [
    {
      id: "orders_floor",
      label: "Orders & Floor",
      icon: Store,
      defaultHref: "/orders",
      badge: qrPendingCount,
      items: [
        { href: "/orders", label: "Orders" },
        { href: "/orders?tab=qr", label: "QR Orders", badge: qrPendingCount },
        { href: "/tables", label: "Tables" },
        { href: "/tables?tab=reservations", label: "Reservations" },
        { href: "/qr-menu", label: "QR Guest Menu" },
      ],
    },
    {
      id: "menu_catalog",
      label: "Menu & Catalog",
      icon: Layers,
      defaultHref: "/catalog?tab=items",
      items: [
        { href: "/catalog?tab=items", label: "Items" },
        { href: "/catalog?tab=menus", label: "Menus" },
        { href: "/catalog?tab=categories", label: "Categories" },
        { href: "/catalog?tab=modifiers", label: "Modifiers" },
        { href: "/catalog?tab=kitchens", label: "Kitchens" },
      ],
    },
    {
      id: "inventory",
      label: "Inventory",
      icon: Package,
      defaultHref: "/inventory?tab=materials",
      items: [
        { href: "/inventory?tab=materials", label: "Raw Materials" },
        { href: "/inventory?tab=purchases", label: "Purchases" },
        { href: "/inventory?tab=issues", label: "Stock Issue" },
        { href: "/inventory?tab=suppliers", label: "Suppliers" },
      ],
    },
    {
      id: "finance",
      label: "Finance & People",
      icon: Wallet,
      defaultHref: "/finance?tab=dues",
      badge: dueCount,
      items: [
        { href: "/finance?tab=dues", label: "Due List", badge: dueCount },
        { href: "/finance?tab=customers", label: "Customers" },
        { href: "/finance?tab=income_expense", label: "Cash & Expense" },
        { href: "/finance?tab=monthly", label: "Monthly Report" },
        { href: "/finance?tab=transactions", label: "Transactions" },
        { href: "/finance?tab=coupons", label: "Coupons" },
      ],
    },
  ];

  const bottomDirect: DirectLink[] = [
    { href: "/reports", label: "Reports", icon: FileBarChart2 },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const activeGroupId =
    groups.find((g) => g.items.some((it) => isItemActive(it.href)))?.id ?? null;

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    activeGroupId ? { [activeGroupId]: true } : {}
  );

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? id === activeGroupId),
    }));
  };

  const renderDirectLink = (item: DirectLink) => {
    const Icon = item.icon;
    const active = isItemActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        className={`relative flex items-center rounded-lg transition-colors ${
          collapsed ? "h-10 w-10 mx-auto justify-center" : "gap-3 px-3 py-2"
        } text-[13.5px] font-medium ${
          active
            ? "bg-[var(--pos-primary)] font-semibold text-white"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
        }`}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
        {!collapsed && <span className="truncate flex-1">{item.label}</span>}
        {item.badge !== undefined && item.badge > 0 && (
          <span
            className={`${
              collapsed
                ? "absolute -right-1 -top-1 h-4 min-w-[16px] px-1 text-[9px]"
                : "px-1.5 py-0.5 text-[10px]"
            } flex items-center justify-center rounded font-bold tabular-nums ${
              active
                ? "bg-white text-[var(--pos-primary)]"
                : "bg-[var(--accent-danger)] text-white"
            }`}
          >
            {item.badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <div className="flex-1 space-y-1 overflow-y-auto px-3 pt-1 pb-3">
      {!collapsed && (
        <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)]">
          MENU
        </div>
      )}

      {topDirect.map(renderDirectLink)}

      {groups.map((grp) => {
        const GroupIcon = grp.icon;
        const hasActiveChild = grp.items.some((it) => isItemActive(it.href));
        const isOpen = openGroups[grp.id] ?? hasActiveChild;

        if (collapsed) {
          return (
            <Link
              key={grp.id}
              href={grp.defaultHref}
              onClick={onNavigate}
              title={grp.label}
              className={`relative mx-auto flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                hasActiveChild
                  ? "bg-[var(--pos-primary)] text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <GroupIcon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {grp.badge !== undefined && grp.badge > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded bg-[var(--accent-danger)] px-1 text-[9px] font-bold text-white tabular-nums">
                  {grp.badge}
                </span>
              )}
            </Link>
          );
        }

        const solidGroup = hasActiveChild;

        return (
          <div key={grp.id} className="space-y-1">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleGroup(grp.id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors ${
                solidGroup
                  ? "bg-[var(--pos-primary)] font-semibold text-white"
                  : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <GroupIcon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                <span className="truncate">{grp.label}</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {!isOpen && grp.badge !== undefined && grp.badge > 0 && (
                  <span
                    className={`flex h-4 min-w-[16px] items-center justify-center rounded px-1 text-[10px] font-bold tabular-nums ${
                      solidGroup
                        ? "bg-white text-[var(--pos-primary)]"
                        : "bg-[var(--accent-danger)] text-white"
                    }`}
                  >
                    {grp.badge}
                  </span>
                )}
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-150 ${
                    solidGroup ? "text-white/90" : "text-[var(--text-muted)]"
                  } ${isOpen ? "rotate-180" : ""}`}
                />
              </span>
            </button>

            {isOpen && (
              <div className="ml-5 space-y-0.5 border-l border-[var(--border-subtle)] pl-3 py-0.5">
                {grp.items.map((sub) => {
                  const active = isItemActive(sub.href);
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      onClick={onNavigate}
                      className={`flex items-center justify-between rounded-md px-3 py-1.5 text-[13px] transition-colors ${
                        active
                          ? "bg-[var(--pos-primary-soft)] font-semibold text-[var(--pos-primary)]"
                          : "font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate">{sub.label}</span>
                      {sub.badge !== undefined && sub.badge > 0 && (
                        <span className="rounded bg-[var(--accent-danger)] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                          {sub.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {bottomDirect.map(renderDirectLink)}
    </div>
  );
}

function StaffLoginGate() {
  const { state, loginWithEmail } = useRestro();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErr("");
    const res = await loginWithEmail(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setErr(res.error ?? "Sign in failed.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5 shadow-sm"
      >
        <div className="flex flex-col items-center text-center gap-2.5">
          <img
            src={state.settings.logoUrl || "/logo.png"}
            alt={state.settings.restaurantName}
            className="h-20 w-auto object-contain"
          />
          <div>
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              {state.settings.restaurantName}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">Sign In</p>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block font-semibold text-[var(--text-secondary)]"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (err) setErr("");
                }}
                placeholder="hello@shofiullahahammad.com"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--pos-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block font-semibold text-[var(--text-secondary)]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (err) setErr("");
                }}
                placeholder="Enter password"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--pos-primary)]"
              />
            </div>
          </div>

          {err && <p className="text-xs font-medium text-[var(--accent-danger)]">{err}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="h-10 w-full rounded-lg bg-[var(--pos-primary)] text-sm font-semibold text-white hover:bg-[var(--pos-primary-hover)] disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign In"}
        </button>

        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-[var(--text-muted)]">
          <span>Powered by</span>
          <img
            src="/astropixel-logo-dark.png"
            alt="astropixel"
            className="h-3 w-auto object-contain"
          />
        </div>
      </form>
    </div>
  );
}

export function AppShell({
  children,
  searchQuery = "",
  onSearchChange,
  searchPlaceholder,
}: AppShellProps) {
  const pathname = usePathname();
  const {
    state,
    authReady,
    activeStaff,
    setLocale,
    toggleSidebar,
    setActiveStaff,
    logout,
  } = useRestro();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <div className="flex flex-col items-center gap-3 text-xs text-[var(--text-muted)]">
          <img
            src={state.settings.logoUrl || "/logo.png"}
            alt={state.settings.restaurantName}
            className="h-14 w-auto object-contain"
          />
          <span>Loading POS workspace...</span>
        </div>
      </div>
    );
  }

  if (!state.loggedIn) {
    return <StaffLoginGate />;
  }

  const collapsed = state.sidebarCollapsed;

  const qrPendingOrders = state.orders.filter((o) => o.status === "qr_pending");
  const openKotCount = state.kots.filter(
    (k) => k.status === "pending" || k.status === "preparing" || k.status === "ready"
  ).length;
  const lowStockMaterials = state.rawMaterials.filter(
    (m) => m.active && m.stockQty <= m.minStock
  );
  const notifCount = qrPendingOrders.length + lowStockMaterials.length;

  return (
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Locked Fixed-Position Push-Layout Sidebar (never scrolls with right panel) */}
      <aside
        aria-label="Primary Navigation"
        className={`hidden lg:flex h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ${
          collapsed ? "w-[72px]" : "w-[240px]"
        }`}
      >
        <div
          className={`flex shrink-0 items-center px-4 pt-4 pb-3 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <Link
            href="/"
            title={state.settings.restaurantName}
            className="flex min-w-0 items-center gap-2"
          >
            <img
              src={state.settings.logoUrl || "/logo.png"}
              alt={state.settings.restaurantName}
              className={collapsed ? "h-10 w-10 shrink-0 object-contain" : "h-12 w-auto shrink-0 object-contain"}
            />
            {!collapsed && (
              <span className="truncate text-[15px] font-bold tracking-tight text-[var(--pos-primary)]">
                {state.settings.restaurantName}
              </span>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <Suspense fallback={<div className="flex-1 p-3" />}>
          <SidebarNavList collapsed={collapsed} />
        </Suspense>

        {/* Bottom Log Out + Powered by astropixel */}
        <div className="shrink-0 space-y-2.5 px-3 pb-4 pt-2 border-t border-[var(--border-subtle)]">
          {collapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={logout}
                aria-label="Log Out"
                title="Log Out"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={logout}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg bg-[var(--accent-danger-soft)] px-3.5 text-[13px] font-semibold text-[var(--accent-danger)] transition-colors hover:opacity-90"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Log Out</span>
              </button>
              <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[11px] text-[var(--text-muted)]">
                <span>Powered by</span>
                <img
                  src="/astropixel-logo-dark.png"
                  alt="astropixel"
                  className="h-3 w-auto object-contain"
                />
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Independently Scrollable Right Panel */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-y-auto">
        {/* Sticky Seamless / Invisible Top Utility Row (App-style two-row on phones, single row on sm+) */}
        <header className="sticky top-0 z-30 flex shrink-0 flex-col gap-2 bg-[var(--bg-canvas)]/92 backdrop-blur-xs px-3.5 sm:px-6 pt-3 sm:pt-3.5 pb-2.5">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open menu drawer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>

              {/* Phone App Brand Logo (< sm, full wordmark logo without redundant truncated text) */}
              <Link
                href="/"
                title={state.settings.restaurantName}
                className="flex shrink-0 items-center sm:hidden"
              >
                <img
                  src={state.settings.logoUrl || "/logo.png"}
                  alt={state.settings.restaurantName}
                  className="h-10 w-auto shrink-0 object-contain"
                />
              </Link>

              {/* Tablet & Desktop Search Input (sm+) */}
              <div className="relative hidden sm:block w-full max-w-[360px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange?.(e.target.value)}
                  readOnly={!onSearchChange}
                  placeholder={searchPlaceholder ?? t(state.locale, "searchMenu")}
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-3 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--pos-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setLocale(state.locale === "en" ? "bn" : "en")}
              className="flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 sm:px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              title="Switch Language (English / বাংলা)"
            >
              <span className={state.locale === "en" ? "text-[var(--pos-primary)]" : ""}>EN</span>
              <span className="text-[var(--border-strong)]">/</span>
              <span className={state.locale === "bn" ? "text-[var(--pos-primary)]" : ""}>বাং</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {notifCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded bg-[var(--accent-danger)] px-1 text-[10px] font-bold text-white tabular-nums">
                    {notifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-lg z-50">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                    <span>Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    {qrPendingOrders.map((qo) => (
                      <Link
                        key={qo.id}
                        href="/orders?tab=qr"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-start gap-2 rounded-md bg-[var(--pos-primary-soft)] p-2 text-[var(--text-primary)]"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pos-primary)]" />
                        <span>
                          QR Order <strong>{qo.invoiceNo}</strong> ({qo.tableName}) awaiting approval
                        </span>
                      </Link>
                    ))}
                    {lowStockMaterials.map((m) => (
                      <Link
                        key={m.id}
                        href="/inventory"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-start gap-2 rounded-md bg-[var(--accent-danger-soft)] p-2 text-[var(--text-primary)]"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-danger)]" />
                        <span>
                          Low stock: <strong>{m.name}</strong> ({m.stockQty} {m.unit})
                        </span>
                      </Link>
                    ))}
                    {notifCount === 0 && (
                      <p className="py-2 text-center text-[var(--text-muted)]">All caught up.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1.5 pr-2.5 hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--pos-primary)] text-[11px] font-bold text-white">
                  {activeStaff.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="hidden md:block text-left">
                  <div className="text-xs font-semibold leading-tight text-[var(--text-primary)]">
                    {activeStaff.name}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {activeStaff.role} · 1st Shift
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-lg z-50">
                  <div className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                    Switch Active Staff
                  </div>
                  {state.staff.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setActiveStaff(st.id);
                        setProfileOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs ${
                        st.id === activeStaff.id
                          ? "bg-[var(--pos-primary-soft)] font-semibold text-[var(--pos-primary)]"
                          : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <span>{st.name}</span>
                      <span className="text-[11px] opacity-80">{st.role}</span>
                    </button>
                  ))}
                  <div className="my-1.5 border-t border-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
          </div>

          {/* Phone App Full-Width Search Row (< sm, only when interactive search is enabled) */}
          {onSearchChange && (
            <div className="relative sm:hidden">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder ?? t(state.locale, "searchMenu")}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--pos-primary)] focus:outline-none"
              />
            </div>
          )}
        </header>

        <main className="flex-1 pb-24 lg:pb-0">{children}</main>
      </div>

      {/* Mobile App Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-2 lg:hidden"
      >
        {[
          { href: "/", label: "POS", icon: LayoutGrid, active: pathname === "/" || pathname === "/pos" },
          {
            href: "/orders",
            label: "Orders",
            icon: FileBarChart2,
            active: pathname.startsWith("/orders"),
            badge: qrPendingOrders.length,
          },
          {
            href: "/kitchen",
            label: "Kitchen",
            icon: ChefHat,
            active: pathname.startsWith("/kitchen"),
            badge: openKotCount,
          },
          {
            href: "/tables",
            label: "Tables",
            icon: Store,
            active: pathname.startsWith("/tables"),
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-w-[58px] min-h-[46px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] ${
                item.active ? "font-semibold text-[var(--pos-primary)]" : "font-medium text-[var(--text-muted)]"
              }`}
            >
              {item.active && (
                <span className="absolute top-0 h-0.5 w-7 rounded-full bg-[var(--pos-primary)]" />
              )}
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute right-2 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--pos-primary)] px-1 text-[9px] font-bold text-white tabular-nums">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex min-w-[58px] min-h-[46px] flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium text-[var(--text-muted)]"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Slide-Out App Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="bg-gradient-to-br from-[#f97316] to-[#ea580c] p-4 text-white">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-12 w-14 items-center justify-center rounded-lg bg-white p-1">
                    <img
                      src={state.settings.logoUrl || "/logo.png"}
                      alt={state.settings.restaurantName}
                      className="h-10 w-auto object-contain"
                    />
                  </div>
                  <div>
                    <div className="text-sm font-bold leading-tight">{state.settings.restaurantName}</div>
                    <div className="text-[11px] text-orange-100">{activeStaff.name} · {activeStaff.role}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-white/15 text-white hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2.5 text-[11px] text-orange-100 tabular-nums">
                {activeStaff.email || activeStaff.phone} · 1st Shift
              </div>
            </div>

            <Suspense fallback={<div className="flex-1 p-3" />}>
              <SidebarNavList collapsed={false} onNavigate={() => setMobileDrawerOpen(false)} />
            </Suspense>

            <div className="space-y-2 border-t border-[var(--border-subtle)] px-3 py-3">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  logout();
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-lg bg-[var(--accent-danger-soft)] px-3.5 text-[13px] font-semibold text-[var(--accent-danger)]"
              >
                <LogOut className="h-4 w-4" />
                <span>Log Out</span>
              </button>
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span>Powered by</span>
                <img
                  src="/astropixel-logo-dark.png"
                  alt="astropixel"
                  className="h-3 w-auto object-contain"
                />
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
