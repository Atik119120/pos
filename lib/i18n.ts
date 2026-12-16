import { Locale } from "./types";

const dict = {
  en: {
    searchMenu: "Search Your Menu Here",
    pos: "POS",
    dashboard: "Dashboard",
    orders: "Orders",
    qrOrders: "QR Orders",
    kitchen: "Kitchen (KOT)",
    tables: "Tables",
    reservations: "Reservations",
    catalog: "Menu & Items",
    inventory: "Inventory",
    finance: "People & Money",
    reports: "Reports",
    settings: "Settings",
    qrMenu: "QR Guest Menu",
    invoice: "Invoice",
    subTotal: "Sub Total",
    discount: "Discount",
    vat: "VAT",
    delivery: "Delivery",
    totalPayment: "Total Payment",
    placeOrder: "Place An Order",
    allMenu: "All Menu",
    inStockSuffix: "Menu In Stock",
    noItemsInCart: "Tap any dish on the left to start an order",
    cashierShift: "Cashier 1st Shift",
  },
  bn: {
    searchMenu: "মেনু আইটেম বা সিরিয়াল দিয়ে খুঁজুন",
    pos: "পিওএস (POS)",
    dashboard: "ড্যাশবোর্ড",
    orders: "অর্ডারসমূহ",
    qrOrders: "কিউআর অর্ডার",
    kitchen: "কিচেন (KOT)",
    tables: "টেবিল",
    reservations: "রিজার্ভেশন",
    catalog: "মেনু ও আইটেম",
    inventory: "ইনভেন্টরি",
    finance: "কাস্টমার ও হিসাব",
    reports: "রিপোর্ট",
    settings: "সেটিংস",
    qrMenu: "গেস্ট কিউআর মেনু",
    invoice: "ইনভয়েস",
    subTotal: "সাব টোটাল",
    discount: "ডিসকাউন্ট",
    vat: "ভ্যাট",
    delivery: "ডেলিভারি চার্জ",
    totalPayment: "মোট বিল",
    placeOrder: "অর্ডার সম্পন্ন করুন",
    allMenu: "সব মেনু",
    inStockSuffix: "আইটেম স্টকে",
    noItemsInCart: "বাম দিক থেকে যেকোনো ডিশ সিলেক্ট করে অর্ডার শুরু করুন",
    cashierShift: "ক্যাশিয়ার ১ম শিফট",
  },
} as const;

export function t(locale: Locale, key: keyof (typeof dict)["en"]): string {
  return dict[locale][key];
}

export function formatCurrency(amount: number, symbol = "৳"): string {
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${symbol}${formatted}`;
}
