import { Order, Product, Resident } from '../types';

const CACHE_PRODUCTS_KEY = 'komplekmart_cache_products_v1';
const CACHE_ORDERS_KEY = 'komplekmart_cache_orders_v1';
const CACHE_RESIDENTS_KEY = 'komplekmart_cache_residents_v1';
const POS_SYNC_QUEUE_KEY = 'komplekmart_pos_sync_queue_v1';
const BARCODE_SYNC_QUEUE_KEY = 'komplekmart_barcode_sync_queue_v1';

export interface PendingPosSyncItem {
  id: string;
  order: Order;
  stockAdjustments: { productId: string; soldQty: number }[];
  residentUpdate?: {
    phone: string;
    customerName: string;
    spentDelta: number;
  };
  createdAt: string;
}

export interface PendingBarcodeSyncItem {
  productId: string;
  barcode: string;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function loadCachedProducts(): Product[] {
  return safeReadJson<Product[]>(CACHE_PRODUCTS_KEY, []);
}

export function saveCachedProducts(products: Product[]): void {
  safeWriteJson(CACHE_PRODUCTS_KEY, products);
}

export function loadCachedOrders(): Order[] {
  return safeReadJson<Order[]>(CACHE_ORDERS_KEY, []);
}

export function saveCachedOrders(orders: Order[]): void {
  safeWriteJson(CACHE_ORDERS_KEY, orders);
}

export function loadCachedResidents(): Resident[] {
  return safeReadJson<Resident[]>(CACHE_RESIDENTS_KEY, []);
}

export function saveCachedResidents(residents: Resident[]): void {
  safeWriteJson(CACHE_RESIDENTS_KEY, residents);
}

export function getPosSyncQueue(): PendingPosSyncItem[] {
  return safeReadJson<PendingPosSyncItem[]>(POS_SYNC_QUEUE_KEY, []);
}

export function setPosSyncQueue(items: PendingPosSyncItem[]): void {
  safeWriteJson(POS_SYNC_QUEUE_KEY, items);
}

export function enqueuePosSync(item: PendingPosSyncItem): PendingPosSyncItem[] {
  const current = getPosSyncQueue().filter((q) => q.id !== item.id);
  const next = [...current, item];
  setPosSyncQueue(next);
  return next;
}

export function getBarcodeSyncQueue(): PendingBarcodeSyncItem[] {
  return safeReadJson<PendingBarcodeSyncItem[]>(BARCODE_SYNC_QUEUE_KEY, []);
}

export function setBarcodeSyncQueue(items: PendingBarcodeSyncItem[]): void {
  safeWriteJson(BARCODE_SYNC_QUEUE_KEY, items);
}

export function enqueueBarcodeSync(item: PendingBarcodeSyncItem): PendingBarcodeSyncItem[] {
  const current = getBarcodeSyncQueue().filter((b) => b.productId !== item.productId);
  const next = [...current, item];
  setBarcodeSyncQueue(next);
  return next;
}
