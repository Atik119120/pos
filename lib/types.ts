export type Locale = "en" | "bn";
export type ThemeMode = "light";
export type StaffRole = "Admin" | "Manager" | "Cashier" | "Waiter" | "Chef";
export type FoodType = "Vegetarian" | "NonVegetarian" | "Egg";
export type OrderType = "Dine In" | "Takeaway" | "Delivery";
export type OrderStatus =
  | "qr_pending"
  | "pending"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled";

export type KotStatus = "pending" | "preparing" | "ready" | "served";

export interface KitchenStation {
  id: string;
  name: string;
  active: boolean;
}

export interface MenuGroup {
  id: string;
  name: string;
  active: boolean;
}

export interface Category {
  id: string;
  menuId: string;
  name: string;
  icon: string;
  active: boolean;
}

export interface ModifierOption {
  id: string;
  name: string;
  price: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  required?: boolean;
  multiSelect?: boolean;
  items: ModifierOption[];
}

export interface ProductVariation {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  serial: number;
  name: string;
  description: string;
  menuId: string;
  categoryId: string;
  kitchenId: string;
  price: number;
  image: string;
  foodType: FoodType;
  online: boolean;
  inStock: boolean;
  rating: number;
  prepMins: number;
  variations: ProductVariation[];
  modifierGroupIds: string[];
  recipe?: { materialId: string; qty: number }[];
}

export interface RestaurantTable {
  id: string;
  name: string;
  zone: string;
  capacity: number;
  status: "Available" | "Occupied";
  currentOrderId?: string;
}

export interface Reservation {
  id: string;
  customerName: string;
  phone: string;
  partySize: number;
  tableId?: string;
  dateTime: string;
  status: "Pending" | "Confirmed" | "Seated" | "Cancelled";
  note?: string;
}

export interface Party {
  id: string;
  type: "Customer" | "Supplier";
  name: string;
  phone: string;
  email?: string;
  birthday?: string;
  address?: string;
  openingDue: number;
  currentDue: number;
}

export interface RawMaterial {
  id: string;
  name: string;
  group: string;
  unit: "kg" | "L" | "pcs" | "g";
  stockQty: number;
  minStock: number;
  unitCost: number;
  active: boolean;
}

export interface StockMovement {
  id: string;
  materialId: string;
  type: "PURCHASE" | "ISSUE" | "WASTE" | "SALE_DEDUCT" | "ADJUSTMENT";
  qty: number;
  unitCost: number;
  totalCost: number;
  kitchenId?: string;
  note?: string;
  createdAt: string;
}

export interface PurchaseRecord {
  id: string;
  supplierId: string;
  invoiceNo: string;
  date: string;
  items: { materialId: string; qty: number; unitCost: number }[];
  total: number;
  paid: number;
  due: number;
}

export interface OrderItemModifier {
  id: string;
  name: string;
  price: number;
}

export interface OrderItem {
  lineId: string;
  itemId: string;
  name: string;
  image: string;
  kitchenId: string;
  variationName?: string;
  unitPrice: number;
  qty: number;
  modifiers: OrderItemModifier[];
  note?: string;
  kotStatus: KotStatus;
}

export interface PaymentEntry {
  id: string;
  method: string;
  amount: number;
  tenderedAmount?: number;
  changeAmount?: number;
  paidAt: string;
}

export interface Order {
  id: string;
  invoiceNo: string;
  idempotencyKey: string;
  type: OrderType;
  source: "POS" | "QR";
  tableId?: string;
  tableName?: string;
  customerId?: string;
  customerName: string;
  status: OrderStatus;
  isOpenBill?: boolean;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  vatRate: number;
  vatAmount: number;
  deliveryCharge: number;
  total: number;
  paidAmount: number;
  dueAmount: number;
  tenderedAmount?: number;
  changeAmount?: number;
  payments: PaymentEntry[];
  createdBy: string;
  createdAt: string;
  billPrintedAt?: string;
  receiptPrintedAt?: string;
  voidReason?: string;
}

export interface KotTicket {
  id: string;
  kotNo: string;
  orderId: string;
  invoiceNo: string;
  orderType: OrderType;
  tableName?: string;
  kitchenId: string;
  status: KotStatus;
  items: {
    lineId: string;
    name: string;
    qty: number;
    variationName?: string;
    modifiers: string[];
    note?: string;
    status: KotStatus;
  }[];
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  minOrder: number;
  expiresAt: string;
  active: boolean;
}

export interface FinanceEntry {
  id: string;
  kind: "Income" | "Expense";
  category: string;
  amount: number;
  paymentType: string;
  date: string;
  note?: string;
}

export interface TransactionLog {
  id: string;
  date: string;
  direction: "IN" | "OUT";
  source: "Sale" | "Due Collection" | "Income" | "Expense" | "Purchase" | "Refund";
  amount: number;
  paymentMethod: string;
  note: string;
}

export interface CashShift {
  id: string;
  openedBy: string;
  openedAt: string;
  openingCash: number;
  expectedCash: number;
  countedCash?: number;
  variance?: number;
  closedAt?: string;
  status: "Open" | "Closed";
}

export interface VatRate {
  id: string;
  name: string;
  percent: number;
  active: boolean;
}

export interface PaymentTypeConfig {
  id: string;
  name: string;
  active: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  pin?: string;
  role: StaffRole;
  active: boolean;
}

export interface PosSettings {
  restaurantName: string;
  logoUrl: string;
  address: string;
  phone: string;
  email: string;
  currencySymbol: string;
  defaultVatPercent: number;
  deliveryCharge: number;
  invoiceFooter: string;
  extraHeaderLine: string;
  waiterSimplePos: boolean;
  tableManagement: boolean;
  dineInRequiresTable: boolean;
  tableQrMode: "customer_menu" | "staff_pos";
  showLogoOnMemo: boolean;
  bwThermalMode: boolean;
  memoPaperSize: "80mm" | "56mm";
  showCustomerOnMemo: boolean;
  showOrderTypeOnMemo: boolean;
  showServedByOnMemo: boolean;
  showUnitPriceOnMemo: boolean;
  showMemoPopupOnSave: boolean;
  printKotWithInvoice: boolean;
  showPoweredByOnMemo: boolean;
  poweredByText: string;
  poweredByLogoUrl: string;
  printerConnection: "browser" | "usb" | "serial" | "lan";
  printerLanIp: string;
  printerLanPort: number;
  kitchenPrinterIp: string;
  printerBaudRate: number;
  openCashDrawer: boolean;
  autoPrintOnSave: boolean;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface RestroState {
  locale: Locale;
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  loggedIn: boolean;
  activeStaffId: string;
  kitchens: KitchenStation[];
  menus: MenuGroup[];
  categories: Category[];
  modifierGroups: ModifierGroup[];
  items: MenuItem[];
  tables: RestaurantTable[];
  reservations: Reservation[];
  parties: Party[];
  rawMaterials: RawMaterial[];
  stockMovements: StockMovement[];
  purchases: PurchaseRecord[];
  orders: Order[];
  kots: KotTicket[];
  coupons: Coupon[];
  incomeCategories: string[];
  expenseCategories: string[];
  financeEntries: FinanceEntry[];
  transactions: TransactionLog[];
  shifts: CashShift[];
  vats: VatRate[];
  paymentTypes: PaymentTypeConfig[];
  staff: StaffMember[];
  settings: PosSettings;
  auditLogs: AuditLogEntry[];
}
