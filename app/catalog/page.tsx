"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Edit3,
  Info,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Select } from "@/components/ui/Select";
import { useRestro } from "@/lib/store";
import { formatCurrency } from "@/lib/i18n";
import { FoodType, MenuItem, ModifierOption } from "@/lib/types";

type CatalogTab = "items" | "menus" | "categories" | "modifiers" | "kitchens";

const DISH_IMAGE_OPTIONS = [
  { value: "/dishes/dosa.svg", label: "Dosa / Crepe" },
  { value: "/dishes/pasta.svg", label: "Pasta / Noodles" },
  { value: "/dishes/chicken.svg", label: "Chicken / Fry" },
  { value: "/dishes/steak.svg", label: "Steak / Grill" },
  { value: "/dishes/burger.svg", label: "Burger / Sandwich" },
  { value: "/dishes/pizza.svg", label: "Pizza" },
  { value: "/dishes/fuchka.svg", label: "Street Food" },
  { value: "/dishes/soup.svg", label: "Soup & Bowls" },
  { value: "/dishes/drink.svg", label: "Beverages / Cold" },
  { value: "/dishes/dessert.svg", label: "Dessert" },
];

function CatalogContent() {
  const searchParams = useSearchParams();
  const {
    state,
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
  } = useRestro();

  const sym = state.settings.currencySymbol;
  const tab = (searchParams.get("tab") as CatalogTab | null) ?? "items";
  const [search, setSearch] = useState("");

  // Full-Page Item Add / Edit Form (NO modal popup)
  const [itemView, setItemView] = useState<"list" | "form">("list");
  const [editingItemId, setEditingItemId] = useState<string | undefined>(undefined);
  const [itName, setItName] = useState("");
  const [itDesc, setItDesc] = useState("");
  const [itPrice, setItPrice] = useState("180");
  const [itPrepMins, setItPrepMins] = useState("12");
  const [itMenuId, setItMenuId] = useState(state.menus[0]?.id ?? "m-food");
  const [itCatId, setItCatId] = useState(state.categories[0]?.id ?? "c-dosa");
  const [itKitchenId, setItKitchenId] = useState(state.kitchens[0]?.id ?? "k-main");
  const [itFoodType, setItFoodType] = useState<FoodType>("NonVegetarian");
  const [itImage, setItImage] = useState("/dishes/dosa.svg");
  const [itOnline, setItOnline] = useState(true);
  const [itModGroupIds, setItModGroupIds] = useState<string[]>(["mg-addons"]);
  const [itRecipeMatId, setItRecipeMatId] = useState<string>("");
  const [itRecipeQty, setItRecipeQty] = useState<string>("0.15");

  // Menus / Categories CRUD
  const [newMenuName, setNewMenuName] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatMenuId, setNewCatMenuId] = useState(state.menus[0]?.id ?? "m-food");

  // Kitchens CRUD + inline edit
  const [newKitchenName, setNewKitchenName] = useState("");
  const [editKitchenId, setEditKitchenId] = useState<string | null>(null);
  const [editKitchenName, setEditKitchenName] = useState("");

  // Modifiers Group Builder + Product Assignment
  const [modFormOpen, setModFormOpen] = useState(false);
  const [editModGroupId, setEditModGroupId] = useState<string | undefined>(undefined);
  const [modGroupName, setModGroupName] = useState("");
  const [modOptions, setModOptions] = useState<ModifierOption[]>([
    { id: "opt-1", name: "Extra Portion", price: 50 },
  ]);
  const [modProductSearch, setModProductSearch] = useState("");
  const [modProductIds, setModProductIds] = useState<string[]>([]);

  const categoriesForMenu = useMemo(() => {
    const filtered = state.categories.filter((c) => c.menuId === itMenuId);
    return filtered.length > 0 ? filtered : state.categories;
  }, [state.categories, itMenuId]);

  const openNewItemPage = () => {
    const firstMenu = state.menus[0]?.id ?? "m-food";
    const firstCat =
      state.categories.find((c) => c.menuId === firstMenu)?.id ??
      state.categories[0]?.id ??
      "";
    setEditingItemId(undefined);
    setItName("");
    setItDesc("");
    setItPrice("180");
    setItPrepMins("12");
    setItMenuId(firstMenu);
    setItCatId(firstCat);
    setItKitchenId(state.kitchens[0]?.id ?? "k-main");
    setItFoodType("NonVegetarian");
    setItImage("/dishes/dosa.svg");
    setItOnline(true);
    setItModGroupIds(["mg-addons"]);
    setItRecipeMatId("");
    setItRecipeQty("0.15");
    setItemView("form");
  };

  const openEditItemPage = (item: MenuItem) => {
    setEditingItemId(item.id);
    setItName(item.name);
    setItDesc(item.description);
    setItPrice(String(item.price));
    setItPrepMins(String(item.prepMins));
    setItMenuId(item.menuId);
    setItCatId(item.categoryId);
    setItKitchenId(item.kitchenId);
    setItFoodType(item.foodType);
    setItImage(item.image);
    setItOnline(item.online);
    setItModGroupIds(item.modifierGroupIds);
    setItRecipeMatId(item.recipe?.[0]?.materialId ?? "");
    setItRecipeQty(String(item.recipe?.[0]?.qty ?? "0.15"));
    setItemView("form");
  };

  const handleSaveItemPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itName.trim()) return;
    const validCat = state.categories.find((c) => c.id === itCatId);
    saveMenuItem({
      id: editingItemId,
      name: itName.trim(),
      description: itDesc.trim() || "Freshly prepared kitchen specialty.",
      menuId: itMenuId || validCat?.menuId || state.menus[0]?.id || "m-food",
      categoryId: itCatId,
      kitchenId: itKitchenId,
      price: Number(itPrice) || 100,
      image: itImage,
      foodType: itFoodType,
      online: itOnline,
      inStock: true,
      rating: 4.7,
      prepMins: Number(itPrepMins) || 12,
      variations: [],
      modifierGroupIds: itModGroupIds,
      recipe:
        itRecipeMatId && Number(itRecipeQty) > 0
          ? [{ materialId: itRecipeMatId, qty: Number(itRecipeQty) }]
          : undefined,
    });
    setItemView("list");
  };

  const openNewModifierGroup = () => {
    setEditModGroupId(undefined);
    setModGroupName("");
    setModOptions([{ id: "mod-opt-1", name: "Extra Cheese / Add-on", price: 40 }]);
    setModProductIds([]);
    setModProductSearch("");
    setModFormOpen(true);
  };

  const openEditModifierGroup = (grpId: string) => {
    const grp = state.modifierGroups.find((g) => g.id === grpId);
    if (!grp) return;
    setEditModGroupId(grp.id);
    setModGroupName(grp.name);
    setModOptions(grp.items.length > 0 ? grp.items : [{ id: "mod-opt-1", name: "Add-on", price: 30 }]);
    setModProductIds(
      state.items.filter((it) => it.modifierGroupIds.includes(grp.id)).map((it) => it.id)
    );
    setModProductSearch("");
    setModFormOpen(true);
  };

  const handleSaveModifierGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modGroupName.trim()) return;
    const cleanedOpts = modOptions
      .filter((o) => o.name.trim())
      .map((o) => ({ id: o.id, name: o.name.trim(), price: Number(o.price) || 0 }));
    saveModifierGroup(
      {
        id: editModGroupId,
        name: modGroupName.trim(),
        multiSelect: true,
        items:
          cleanedOpts.length > 0
            ? cleanedOpts
            : [{ id: `mod-${Date.now()}`, name: "Standard Add-on", price: 30 }],
      },
      modProductIds
    );
    setModFormOpen(false);
  };

  const filteredItems = state.items.filter((i) =>
    search.trim()
      ? i.name.toLowerCase().includes(search.toLowerCase()) || String(i.serial) === search.trim()
      : true
  );

  const filteredModProducts = state.items.filter((i) =>
    modProductSearch.trim()
      ? i.name.toLowerCase().includes(modProductSearch.trim().toLowerCase())
      : true
  );

  const pageTitles: Record<CatalogTab, string> = {
    items:
      itemView === "form"
        ? editingItemId
          ? "Edit Menu Item"
          : "Add New Menu Item"
        : `Menu Items (${state.items.length})`,
    menus: `Menus (${state.menus.length})`,
    categories: `Categories (${state.categories.length})`,
    modifiers: `Modifiers & Product Groups (${state.modifierGroups.length})`,
    kitchens: `Kitchen Stations (${state.kitchens.length})`,
  };

  return (
    <AppShell searchQuery={search} onSearchChange={setSearch} searchPlaceholder="Search items...">
      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {tab === "items" && itemView === "form" && (
              <button
                type="button"
                onClick={() => setItemView("list")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Items
              </button>
            )}
            <h1 className="text-xl font-bold">{pageTitles[tab]}</h1>
          </div>

          {tab === "items" && itemView === "list" && (
            <button
              type="button"
              onClick={openNewItemPage}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--pos-primary)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              Add Item
            </button>
          )}
        </div>

        {/* Items Tab — Full-Page Add/Edit View OR Items Table */}
        {tab === "items" && itemView === "form" && (
          <form
            onSubmit={handleSaveItemPage}
            className="max-w-3xl rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5 text-xs"
          >
            {/* Section 1: Menu & Category Hierarchy */}
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] mb-1">
                1. Menu, Category & Kitchen Routing
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mb-3">
                Choose which Menu this item belongs to, then pick its Category and Kitchen Station.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Menu *
                  </label>
                  <Select
                    ariaLabel="Menu"
                    value={itMenuId}
                    onChange={(menuId) => {
                      setItMenuId(menuId);
                      const firstCatForMenu = state.categories.find((c) => c.menuId === menuId);
                      if (firstCatForMenu) {
                        setItCatId(firstCatForMenu.id);
                      }
                    }}
                    options={state.menus.map((m) => ({ value: m.id, label: m.name }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Category *
                  </label>
                  <Select
                    ariaLabel="Category"
                    value={itCatId}
                    onChange={setItCatId}
                    options={categoriesForMenu.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel: state.menus.find((m) => m.id === c.menuId)?.name,
                    }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Kitchen Station *
                  </label>
                  <Select
                    ariaLabel="Kitchen Station"
                    value={itKitchenId}
                    onChange={setItKitchenId}
                    options={state.kitchens.map((k) => ({ value: k.id, label: k.name }))}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Dish Details */}
            <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                2. Dish Details & Food Type
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={itName}
                    onChange={(e) => setItName(e.target.value)}
                    placeholder="e.g. Grilled Chicken Burger"
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs focus:border-[var(--pos-primary)] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                      Sale Price ({sym}) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={itPrice}
                      onChange={(e) => setItPrice(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs tabular-nums focus:border-[var(--pos-primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                      Prep Time (mins)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={itPrepMins}
                      onChange={(e) => setItPrepMins(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs tabular-nums focus:border-[var(--pos-primary)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Food Type
                  </label>
                  <Select
                    ariaLabel="Food Type"
                    value={itFoodType}
                    onChange={(v) => setItFoodType(v as FoodType)}
                    options={[
                      { value: "NonVegetarian", label: "Non-Vegetarian" },
                      { value: "Vegetarian", label: "Vegetarian" },
                      { value: "Egg", label: "Egg" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Dish Icon / Thumbnail
                  </label>
                  <Select
                    ariaLabel="Dish Image"
                    value={itImage}
                    onChange={setItImage}
                    options={DISH_IMAGE_OPTIONS}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                  Short Description
                </label>
                <input
                  type="text"
                  value={itDesc}
                  onChange={(e) => setItDesc(e.target.value)}
                  placeholder="Describe ingredients or serving style..."
                  className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs focus:border-[var(--pos-primary)] focus:outline-none"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={itOnline}
                  onChange={(e) => setItOnline(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pos-primary)]"
                />
                <span>Show this dish in QR Guest Menu</span>
              </label>
            </div>

            {/* Section 3: Modifiers & Optional Inventory Recipe Link */}
            <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                3. Modifiers & Raw Material Stock Deduction (Optional)
              </h2>

              {state.modifierGroups.length > 0 && (
                <div>
                  <div className="mb-1.5 font-semibold text-[var(--text-secondary)]">
                    Attached Modifier Groups
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {state.modifierGroups.map((mg) => {
                      const active = itModGroupIds.includes(mg.id);
                      return (
                        <button
                          key={mg.id}
                          type="button"
                          onClick={() =>
                            setItModGroupIds((prev) =>
                              active ? prev.filter((id) => id !== mg.id) : [...prev, mg.id]
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold transition-colors ${
                            active
                              ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]"
                              : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                          {mg.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Auto-Deduct Raw Material on Sale (Optional)
                  </label>
                  <Select
                    ariaLabel="Recipe Material"
                    value={itRecipeMatId}
                    onChange={setItRecipeMatId}
                    options={[
                      { value: "", label: "No auto-deduction (Manual Issue)" },
                      ...state.rawMaterials.map((m) => ({
                        value: m.id,
                        label: m.name,
                        sublabel: `${m.stockQty} ${m.unit} left`,
                      })),
                    ]}
                  />
                </div>
                {itRecipeMatId && (
                  <div>
                    <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                      Qty Used Per Dish Sold
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={itRecipeQty}
                      onChange={(e) => setItRecipeQty(e.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs tabular-nums"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setItemView("list")}
                className="h-10 rounded-lg border border-[var(--border-subtle)] px-4 font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[var(--pos-primary)] px-6 font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
              >
                {editingItemId ? "Update Item" : "Save Item"}
              </button>
            </div>
          </form>
        )}

        {tab === "items" && itemView === "list" && (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">SL</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Menu / Category</th>
                  <th className="px-4 py-3 font-semibold">Kitchen</th>
                  <th className="px-4 py-3 font-semibold text-right">Price</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredItems.map((it) => {
                  const menuName = state.menus.find((m) => m.id === it.menuId)?.name ?? "—";
                  const cat = state.categories.find((c) => c.id === it.categoryId)?.name ?? "—";
                  const kit = state.kitchens.find((k) => k.id === it.kitchenId)?.name ?? "—";
                  return (
                    <tr key={it.id} className="hover:bg-[var(--bg-hover)]">
                      <td className="px-4 py-3 font-semibold tabular-nums">#{it.serial}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <img src={it.image} alt={it.name} className="h-9 w-9 rounded-lg object-cover" />
                          <div>
                            <div className="font-semibold">{it.name}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">{it.foodType}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{cat}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{menuName}</div>
                      </td>
                      <td className="px-4 py-3">{kit}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatCurrency(it.price, sym)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleMenuItemStock(it.id)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            it.inStock
                              ? "bg-emerald-500/12 text-[#16A34A]"
                              : "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                          }`}
                        >
                          {it.inStock ? "In Stock" : "Out"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditItemPage(it)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] px-2 font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMenuItem(it.id)}
                            aria-label={`Delete ${it.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

        {/* Menus */}
        {tab === "menus" && (
          <div className="max-w-xl space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newMenuName.trim()) return;
                saveMenuGroup(newMenuName.trim());
                setNewMenuName("");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newMenuName}
                onChange={(e) => setNewMenuName(e.target.value)}
                placeholder="New menu name (e.g. Breakfast)"
                className="h-10 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <button type="submit" className="h-10 rounded-lg bg-[var(--pos-primary)] px-4 text-xs font-semibold text-white">
                Add
              </button>
            </form>
            <div className="space-y-2">
              {state.menus.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm"
                >
                  <span className="font-semibold">{m.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleMenuGroup(m.id)}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                      m.active
                        ? "border-[var(--border-subtle)] text-[#16A34A]"
                        : "border-[var(--border-subtle)] text-[var(--text-muted)]"
                    }`}
                  >
                    {m.active ? "Active" : "Disabled"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Categories */}
        {tab === "categories" && (
          <div className="max-w-xl space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCatName.trim()) return;
                saveCategory(newCatName.trim(), newCatMenuId);
                setNewCatName("");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name"
                className="h-10 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <Select
                className="w-36"
                ariaLabel="Parent menu"
                value={newCatMenuId}
                onChange={setNewCatMenuId}
                options={state.menus.map((m) => ({ value: m.id, label: m.name }))}
              />
              <button type="submit" className="h-10 rounded-lg bg-[var(--pos-primary)] px-4 text-xs font-semibold text-white">
                Add
              </button>
            </form>
            <div className="space-y-2">
              {state.categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Menu: {state.menus.find((m) => m.id === c.menuId)?.name}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCategory(c.id)}
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs font-semibold"
                  >
                    {c.active ? "Active" : "Disabled"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Modifiers & Product Group Assignment */}
        {tab === "modifiers" && (
          <div className="max-w-3xl space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-[var(--pos-primary)]/30 bg-[var(--pos-primary-soft)] p-3.5 text-xs text-[var(--text-primary)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pos-primary)]" />
              <div>
                <div className="font-bold">Modifiers কী এবং কীভাবে কাজ করে?</div>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  Modifiers হলো খাবারের সাথে অতিরিক্ত অ্যাড-অন বা অপশন (যেমন: Extra Cheese +৳150, Extra Spicy, বা Packaging +৳20)।{" "}
                  <strong>Add Group</strong>-এ ক্লিক করে কোন কোন প্রোডাক্টে এই গ্রুপটি কাজ করবে তা টিক দিয়ে গ্রুপ করতে পারবেন।
                </p>
              </div>
            </div>

            {!modFormOpen ? (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={openNewModifierGroup}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--pos-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
                  >
                    <Plus className="h-4 w-4" />
                    Add Group & Select Products
                  </button>
                </div>

                {state.modifierGroups.map((grp) => {
                  const linkedProducts = state.items.filter((it) =>
                    it.modifierGroupIds.includes(grp.id)
                  );
                  return (
                    <div
                      key={grp.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold">{grp.name}</span>
                          <span className="ml-2 rounded-full bg-[var(--pos-primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pos-primary)] tabular-nums">
                            {linkedProducts.length} products linked
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModifierGroup(grp.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold hover:bg-[var(--bg-subtle)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit / Products
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteModifierGroup(grp.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {grp.items.map((opt) => (
                          <div
                            key={opt.id}
                            className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                          >
                            <span className="font-medium">{opt.name}</span>
                            <span className="font-bold tabular-nums">{formatCurrency(opt.price, sym)}</span>
                          </div>
                        ))}
                      </div>

                      {linkedProducts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                          {linkedProducts.map((lp) => (
                            <span
                              key={lp.id}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[var(--text-secondary)]"
                            >
                              {lp.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <form
                onSubmit={handleSaveModifierGroup}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <h2 className="text-sm font-bold">
                    {editModGroupId ? "Edit Modifier Group & Linked Products" : "Create Group & Pick Products"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setModFormOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-subtle)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-secondary)]">
                    Group Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={modGroupName}
                    onChange={(e) => setModGroupName(e.target.value)}
                    placeholder="e.g. Cheese & Spice Add-ons / Combo Group"
                    className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                  />
                </div>

                {/* Add-on Options */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Options inside this group
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setModOptions((prev) => [
                          ...prev,
                          { id: `mod-${Date.now()}-${prev.length}`, name: "", price: 0 },
                        ])
                      }
                      className="text-xs font-semibold text-[var(--pos-primary)] hover:underline"
                    >
                      + Add Option
                    </button>
                  </div>
                  {modOptions.map((opt, idx) => (
                    <div key={opt.id} className="flex gap-2">
                      <input
                        type="text"
                        value={opt.name}
                        onChange={(e) =>
                          setModOptions((prev) =>
                            prev.map((o, i) => (i === idx ? { ...o, name: e.target.value } : o))
                          )
                        }
                        placeholder="Option name (e.g. Extra Cheese)"
                        className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3"
                      />
                      <input
                        type="number"
                        min={0}
                        value={opt.price}
                        onChange={(e) =>
                          setModOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx ? { ...o, price: Number(e.target.value) || 0 } : o
                            )
                          )
                        }
                        placeholder="Price"
                        className="h-9 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 tabular-nums"
                      />
                      {modOptions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setModOptions((prev) => prev.filter((_, i) => i !== idx))}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--accent-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Product Checklist */}
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Select Products for this Group ({modProductIds.length} selected)
                    </span>
                    <div className="flex gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setModProductIds(state.items.map((i) => i.id))}
                        className="text-[var(--pos-primary)] hover:underline"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setModProductIds([])}
                        className="text-[var(--text-muted)] hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="search"
                      value={modProductSearch}
                      onChange={(e) => setModProductSearch(e.target.value)}
                      placeholder="Filter products..."
                      className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs"
                    />
                  </div>

                  <div className="grid max-h-60 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 sm:grid-cols-2">
                    {filteredModProducts.map((prod) => {
                      const checked = modProductIds.includes(prod.id);
                      return (
                        <label
                          key={prod.id}
                          className={`flex cursor-pointer items-center justify-between rounded-md border px-2.5 py-2 transition-colors ${
                            checked
                              ? "border-[var(--pos-primary)] bg-[var(--pos-primary-soft)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setModProductIds((prev) =>
                                  e.target.checked
                                    ? [...prev, prod.id]
                                    : prev.filter((id) => id !== prod.id)
                                )
                              }
                              className="h-4 w-4 shrink-0 accent-[var(--pos-primary)]"
                            />
                            <span className="truncate font-medium">{prod.name}</span>
                          </span>
                          <span className="ml-2 shrink-0 text-[11px] font-bold tabular-nums text-[var(--text-muted)]">
                            {formatCurrency(prod.price, sym)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModFormOpen(false)}
                    className="h-10 rounded-lg border border-[var(--border-subtle)] px-4 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-[var(--pos-primary)] px-5 font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
                  >
                    Save Group & Assign Products
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Kitchens Table with Action (Edit & Delete) */}
        {tab === "kitchens" && (
          <div className="max-w-2xl space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newKitchenName.trim()) return;
                saveKitchenStation(newKitchenName.trim());
                setNewKitchenName("");
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newKitchenName}
                onChange={(e) => setNewKitchenName(e.target.value)}
                placeholder="New kitchen station (e.g. Grill Station)"
                className="h-10 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[var(--pos-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--pos-primary-hover)]"
              >
                Add Station
              </button>
            </form>

            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--pos-primary-soft)] text-[var(--pos-primary)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Kitchen Station</th>
                    <th className="px-4 py-3 font-semibold">Dishes</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {state.kitchens.map((k) => {
                    const dishCount = state.items.filter((i) => i.kitchenId === k.id).length;
                    const editing = editKitchenId === k.id;
                    return (
                      <tr key={k.id}>
                        <td className="px-4 py-3 font-semibold">
                          {editing ? (
                            <input
                              type="text"
                              value={editKitchenName}
                              onChange={(e) => setEditKitchenName(e.target.value)}
                              className="h-8 w-full max-w-[200px] rounded border border-[var(--pos-primary)] bg-[var(--bg-canvas)] px-2 text-xs"
                            />
                          ) : (
                            k.name
                          )}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-muted)] tabular-nums">
                          {dishCount} items
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleKitchenStation(k.id)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              k.active
                                ? "bg-emerald-500/12 text-[#16A34A]"
                                : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                            }`}
                          >
                            {k.active ? "Active" : "Disabled"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {editing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editKitchenName.trim()) {
                                      saveKitchenStation(editKitchenName.trim(), k.id);
                                    }
                                    setEditKitchenId(null);
                                  }}
                                  className="rounded bg-[var(--pos-primary)] px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditKitchenId(null)}
                                  className="rounded border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-semibold"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditKitchenId(k.id);
                                    setEditKitchenName(k.name);
                                  }}
                                  className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={state.kitchens.length <= 1}
                                  onClick={() => deleteKitchenStation(k.id)}
                                  aria-label={`Delete ${k.name}`}
                                  className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 font-semibold text-[var(--accent-danger)] hover:bg-[var(--accent-danger-soft)] disabled:opacity-40"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function CatalogPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-[var(--text-muted)]">Loading...</div>}>
      <CatalogContent />
    </Suspense>
  );
}
