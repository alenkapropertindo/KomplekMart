import React, { useMemo, useState } from 'react';
import {
  ScanBarcode,
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CheckCircle2,
  DollarSign,
  Pencil,
  RotateCcw,
  X,
  Printer,
  Send,
  Link2,
  UserCheck,
  AlertCircle,
  RefreshCw,
  WifiOff,
  Clock
} from 'lucide-react';
import { Product, Resident, Order } from '../types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import BarcodeScannerModal from './BarcodeScannerModal';

interface PosCartItem {
  product: Product;
  quantity: number;
  customPrice: number;
}

interface PosCashierPanelProps {
  products: Product[];
  residents: Resident[];
  onUpdateProductBarcode?: (productId: string, newBarcode: string) => void;
  onCompletePosOrder: (posData: {
    customerName: string;
    phone: string;
    paymentMethod: string;
    paidAmount: number;
    items: {
      productId: string;
      productName: string;
      quantity: number;
      price: number;
      costPrice: number;
      image: string;
    }[];
  }) => Promise<{ order: Order; synced: boolean } | null>;
  pendingSyncCount?: number;
  isSyncingOfflineQueue?: boolean;
  lastSyncMessage?: string | null;
  onSyncOfflineQueue?: () => void;
}

const POS_CATEGORIES = [
  'Semua',
  'Beras',
  'Tepung',
  'Telur',
  'Minyak',
  'Mie Instan',
  'Sayuran',
  'Air Minum',
  'Bumbu Dapur',
  'Sabun',
  'Rumah Tangga',
  'Lain-lain'
];

export default function PosCashierPanel({
  products,
  residents,
  onUpdateProductBarcode,
  onCompletePosOrder,
  pendingSyncCount = 0,
  isSyncingOfflineQueue = false,
  lastSyncMessage = null,
  onSyncOfflineQueue
}: PosCashierPanelProps) {
  const isOnline = useOnlineStatus();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [customerName, setCustomerName] = useState('Pelanggan Toko');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Tunai (Cash)' | 'QRIS' | 'Transfer'>('Tunai (Cash)');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Barcode scanner states
  const [showScanner, setShowScanner] = useState(false);
  const [scanNotice, setScanNotice] = useState<{ type: 'success' | 'warn'; text: string } | null>(null);
  const [unmatchedBarcode, setUnmatchedBarcode] = useState<string | null>(null);
  const [linkSearch, setLinkSearch] = useState('');

  // Completed POS receipt modal
  const [completedReceipt, setCompletedReceipt] = useState<{
    order: Order;
    paidAmount: number;
    changeAmount: number;
    synced: boolean;
  } | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCategory = selectedCategory === 'Semua' || p.category === selectedCategory;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  const posTotal = useMemo(() => {
    return posCart.reduce((sum, item) => sum + item.customPrice * item.quantity, 0);
  }, [posCart]);

  const posTotalItems = useMemo(() => {
    return posCart.reduce((sum, item) => sum + item.quantity, 0);
  }, [posCart]);

  const paidNumeric = paymentMethod === 'Tunai (Cash)' ? Number(cashReceived || 0) : posTotal;
  const changeAmount = paymentMethod === 'Tunai (Cash)' ? paidNumeric - posTotal : 0;

  const addProductToPosCart = (product: Product) => {
    setPosCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1, customPrice: product.price }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setPosCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setPosCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const findProductByBarcode = (code: string) => {
    const clean = code.trim().toLowerCase();
    if (!clean) return undefined;
    return products.find(
      (p) => (p.barcode || '').trim().toLowerCase() === clean || p.id.toLowerCase() === clean
    );
  };

  const handleBarcodeDetected = (decodedText: string) => {
    const clean = decodedText.trim();
    const matched = findProductByBarcode(clean);
    if (matched) {
      addProductToPosCart(matched);
      setScanNotice({
        type: 'success',
        text: `Ditambahkan: ${matched.name} (${clean})`
      });
      setTimeout(() => setScanNotice(null), 3500);
      return { matched: true, label: `${matched.name} (+1)` };
    }

    setUnmatchedBarcode(clean);
    setLinkSearch('');
    setShowScanner(false);
    setScanNotice({
      type: 'warn',
      text: `Barcode ${clean} belum terhubung ke produk. Pilih produk untuk menautkannya.`
    });
    return { matched: false, label: `Barcode belum terdaftar: ${clean}` };
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = searchQuery.trim();
    if (!q) return;

    const exactBarcodeMatch = findProductByBarcode(q);
    if (exactBarcodeMatch) {
      e.preventDefault();
      addProductToPosCart(exactBarcodeMatch);
      setSearchQuery('');
      setScanNotice({
        type: 'success',
        text: `Ditambahkan: ${exactBarcodeMatch.name}`
      });
      setTimeout(() => setScanNotice(null), 2500);
    } else if (/^\d{6,}$/.test(q)) {
      e.preventDefault();
      setUnmatchedBarcode(q);
      setLinkSearch('');
    }
  };

  const handleLinkBarcodeToProduct = (product: Product) => {
    if (!unmatchedBarcode) return;
    if (onUpdateProductBarcode) {
      onUpdateProductBarcode(product.id, unmatchedBarcode);
    }
    addProductToPosCart({ ...product, barcode: unmatchedBarcode });
    setScanNotice({
      type: 'success',
      text: `Barcode ${unmatchedBarcode} berhasil ditautkan ke ${product.name} dan ditambahkan ke keranjang.`
    });
    setUnmatchedBarcode(null);
    setTimeout(() => setScanNotice(null), 4000);
  };

  const handleCheckoutPos = async () => {
    if (posCart.length === 0 || isSubmitting) return;
    if (paymentMethod === 'Tunai (Cash)' && cashReceived !== '' && paidNumeric < posTotal) {
      return;
    }

    const finalPaid =
      paymentMethod === 'Tunai (Cash)'
        ? cashReceived === ''
          ? posTotal
          : paidNumeric
        : posTotal;
    const finalChange = paymentMethod === 'Tunai (Cash)' ? Math.max(0, finalPaid - posTotal) : 0;

    setIsSubmitting(true);
    try {
      const result = await onCompletePosOrder({
        customerName: customerName.trim() || 'Pelanggan Toko',
        phone: customerPhone.trim(),
        paymentMethod,
        paidAmount: finalPaid,
        items: posCart.map((c) => ({
          productId: c.product.id,
          productName: c.product.name,
          quantity: c.quantity,
          price: c.customPrice,
          costPrice: c.product.costPrice ?? 0,
          image: c.product.image
        }))
      });

      if (result) {
        setCompletedReceipt({
          order: result.order,
          paidAmount: finalPaid,
          changeAmount: finalChange,
          synced: result.synced
        });
      }

      setPosCart([]);
      setCashReceived('');
      setCustomerName('Pelanggan Toko');
      setCustomerPhone('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendWhatsAppReceipt = () => {
    if (!completedReceipt) return;
    const { order, paidAmount, changeAmount: change } = completedReceipt;
    const lines = [
      `*STRUK KOMPLEKMART POS*`,
      `No: #${order.id}`,
      `Tanggal: ${order.date} ${order.time || ''}`,
      `Pelanggan: ${order.customerName}`,
      `--------------------------------`,
      ...order.items.map(
        (it) =>
          `${it.productName} (${it.quantity}x @Rp ${it.price.toLocaleString('id-ID')}) = Rp ${(
            it.price * it.quantity
          ).toLocaleString('id-ID')}`
      ),
      `--------------------------------`,
      `Total: *Rp ${order.total.toLocaleString('id-ID')}*`,
      `Metode: ${order.paymentMethod}`,
      `Dibayar: Rp ${paidAmount.toLocaleString('id-ID')}`,
      `Kembali: Rp ${change.toLocaleString('id-ID')}`,
      `Terima kasih sudah berbelanja di KomplekMart!`
    ];

    const cleanPhone = (order.phone || '').replace(/[^0-9]/g, '');
    const waPhone = cleanPhone.startsWith('0')
      ? '62' + cleanPhone.slice(1)
      : cleanPhone.startsWith('62')
      ? cleanPhone
      : cleanPhone
      ? '62' + cleanPhone
      : '';

    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank');
  };

  const linkCandidates = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, linkSearch]);

  return (
    <div className="space-y-5">
      {/* Header & Scan Action */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#ff2d88] bg-pink-50 px-2.5 py-1 rounded-full border border-pink-100">
            POINT OF SALE (KASIR TOKO)
          </span>
          <h3 className="text-base sm:text-lg font-black text-slate-800 mt-1.5">
            Kasir POS &amp; Scan Barcode Kamera HP
          </h3>
          <p className="text-xs text-slate-400 font-semibold">
            Scan barcode kemasan dengan kamera HP atau tap produk langsung untuk transaksi tunai/QRIS di tempat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="w-full sm:w-auto px-5 py-3 bg-[#ff2d88] hover:bg-[#e02670] text-white rounded-2xl text-xs font-black shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-all"
        >
          <ScanBarcode className="w-5 h-5" />
          <span>Scan Barcode Kamera HP</span>
        </button>
      </div>

      {/* Offline & Auto-Sync Status Banner */}
      {(!isOnline || pendingSyncCount > 0 || lastSyncMessage) && (
        <div className="space-y-2">
          {!isOnline && (
            <div className="px-4 py-3 rounded-2xl border bg-amber-50 border-amber-200 text-amber-800 flex items-center gap-2.5 text-xs font-bold">
              <WifiOff className="w-4 h-4 flex-shrink-0 text-amber-600" />
              <span>
                Mode Offline Aktif — Transaksi tetap bisa dilakukan &amp; akan otomatis ter-upload saat internet kembali.
              </span>
            </div>
          )}

          {pendingSyncCount > 0 && (
            <div className="px-4 py-3 rounded-2xl border bg-pink-50/70 border-pink-200 text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-bold">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 flex-shrink-0 text-[#ff2d88]" />
                <span>
                  {pendingSyncCount} data transaksi/barcode tersimpan offline dan menunggu sinkronisasi database.
                </span>
              </div>
              {onSyncOfflineQueue && (
                <button
                  type="button"
                  onClick={onSyncOfflineQueue}
                  disabled={!isOnline || isSyncingOfflineQueue}
                  className="px-3.5 py-2 rounded-xl bg-[#ff2d88] hover:bg-[#e02670] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all flex-shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOfflineQueue ? 'animate-spin' : ''}`} />
                  <span>{isSyncingOfflineQueue ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
                </button>
              )}
            </div>
          )}

          {lastSyncMessage && (
            <div className="px-4 py-2.5 rounded-2xl border bg-emerald-50 border-emerald-200 text-emerald-700 flex items-center gap-2 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{lastSyncMessage}</span>
            </div>
          )}
        </div>
      )}

      {scanNotice && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-bold ${
            scanNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {scanNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{scanNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setScanNotice(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-Column POS Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Product Catalog & Barcode Input (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-3xl border border-slate-100 shadow-sm space-y-4">
          {/* Search / Hardware Scanner Input */}
          <div className="flex gap-2">
            <div className="relative flex-grow">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Ketik nama barang atau scan/ketik kode barcode + Enter..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88] transition-all"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="px-3.5 py-2.5 bg-pink-50 hover:bg-[#ff2d88] text-[#ff2d88] hover:text-white border border-pink-200 rounded-2xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors flex-shrink-0"
              title="Buka Kamera Scan Barcode"
            >
              <ScanBarcode className="w-4 h-4" />
              <span className="hidden sm:inline">Kamera</span>
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {POS_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Products Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredProducts.map((p) => {
              const inCartItem = posCart.find((c) => c.product.id === p.id);
              const stockLeft = p.left ?? 0;

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToPosCart(p)}
                  className={`text-left p-2.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 relative active:scale-[0.98] ${
                    inCartItem
                      ? 'border-[#ff2d88] bg-pink-50/40 shadow-sm'
                      : 'border-slate-150 bg-white hover:border-[#ff2d88]/40 hover:shadow-xs'
                  }`}
                >
                  {inCartItem && (
                    <span className="absolute top-2 right-2 z-10 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#ff2d88] text-white text-[10px] font-black flex items-center justify-center shadow">
                      {inCartItem.quantity}x
                    </span>
                  )}

                  <div>
                    <div className="h-24 w-full rounded-xl overflow-hidden bg-slate-50 border border-slate-100 relative">
                      <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      <span
                        className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-black ${
                          stockLeft <= 5
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-900/75 text-white'
                        }`}
                      >
                        Stok {stockLeft}
                      </span>
                    </div>

                    <div className="mt-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[9px] font-extrabold text-slate-400 uppercase truncate">
                          {p.category}
                        </span>
                        {p.unit && (
                          <span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1 rounded flex-shrink-0">
                            {p.unit}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-black text-slate-800 leading-snug line-clamp-2 mt-0.5">
                        {p.name}
                      </h4>
                      {p.barcode && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono text-slate-400 mt-0.5 truncate max-w-full">
                          <ScanBarcode className="w-2.5 h-2.5" />
                          {p.barcode}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                    <span className="text-xs font-black text-[#ff2d88]">
                      Rp {p.price.toLocaleString('id-ID')}
                    </span>
                    <span className="w-6 h-6 rounded-lg bg-pink-50 text-[#ff2d88] flex items-center justify-center">
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </div>
                </button>
              );
            })}

            {filteredProducts.length === 0 && (
              <div className="col-span-full py-12 text-center text-xs font-bold text-slate-400">
                Produk tidak ditemukan. Coba ubah kata kunci atau filter kategori.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Active POS Bill & Payment (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-pink-50 text-[#ff2d88] flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-800">Struk Kasir Aktif</h4>
                <span className="text-[10px] font-bold text-slate-400">
                  {posTotalItems} barang dipilih
                </span>
              </div>
            </div>

            {posCart.length > 0 && (
              <button
                type="button"
                onClick={() => setPosCart([])}
                className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Kosongkan
              </button>
            )}
          </div>

          {/* Walk-in / Resident Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                Nama Pelanggan
              </label>
              <input
                type="text"
                list="pos-residents-list"
                value={customerName}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomerName(val);
                  const found = residents.find(
                    (r) => r.name.toLowerCase() === val.trim().toLowerCase()
                  );
                  if (found && found.phone) {
                    setCustomerPhone(found.phone);
                  }
                }}
                placeholder="Pelanggan Toko"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88]"
              />
              <datalist id="pos-residents-list">
                {residents.map((r) => (
                  <option key={r.id} value={r.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                No. WhatsApp (Opsional)
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0812..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88]"
              />
            </div>
          </div>

          {/* POS Cart Items */}
          <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 border-t border-b border-slate-100 py-3">
            {posCart.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <ScanBarcode className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-400">
                  Scan barcode atau klik produk di sebelah kiri untuk mulai transaksi.
                </p>
              </div>
            ) : (
              posCart.map((item) => {
                const isCustomPrice = item.customPrice !== item.product.price;
                return (
                  <div
                    key={item.product.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-grow">
                        <h5 className="text-xs font-black text-slate-800 truncate">
                          {item.product.name}
                        </h5>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <label className="text-[10px] font-bold text-slate-400">Harga:</label>
                          <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border bg-white transition-colors ${
                            isCustomPrice
                              ? 'border-[#ff2d88] ring-1 ring-[#ff2d88]/20'
                              : 'border-slate-200 focus-within:border-[#ff2d88]'
                          }`}>
                            <span className="text-[11px] font-mono font-bold text-slate-400">Rp</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={item.customPrice === 0 ? '' : String(item.customPrice)}
                              placeholder="0"
                              onChange={(e) => {
                                const digits = e.target.value.replace(/[^0-9]/g, '');
                                const nextPrice = digits === '' ? 0 : Number(digits);
                                setPosCart((prev) =>
                                  prev.map((c) =>
                                    c.product.id === item.product.id
                                      ? { ...c, customPrice: nextPrice }
                                      : c
                                  )
                                );
                              }}
                              className="w-20 text-xs font-mono font-black text-slate-800 bg-transparent outline-none"
                              aria-label={`Harga ${item.product.name}`}
                            />
                            <Pencil className="w-3 h-3 text-[#ff2d88]/70 flex-shrink-0" />
                          </div>

                          {isCustomPrice && (
                            <button
                              type="button"
                              onClick={() => {
                                setPosCart((prev) =>
                                  prev.map((c) =>
                                    c.product.id === item.product.id
                                      ? { ...c, customPrice: item.product.price }
                                      : c
                                  )
                                );
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-pink-50 hover:bg-pink-100 text-[#ff2d88] text-[10px] font-extrabold cursor-pointer transition-colors"
                              title={`Kembalikan ke harga katalog Rp ${item.product.price.toLocaleString('id-ID')}`}
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, -1)}
                          className="w-6 h-6 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-black text-slate-800 font-mono">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, 1)}
                          className="w-6 h-6 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="text-xs font-black text-slate-800 font-mono">
                        Rp {(item.customPrice * item.quantity).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Payment Method & Calculator */}
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Tunai (Cash)', 'QRIS', 'Transfer'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-black border cursor-pointer transition-all ${
                      paymentMethod === method
                        ? 'bg-[#ff2d88] text-white border-[#ff2d88] shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {method === 'Tunai (Cash)' ? 'Tunai' : method}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'Tunai (Cash)' && posCart.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600">Uang Diterima</span>
                  <input
                    type="number"
                    min={0}
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder={String(posTotal)}
                    className="w-36 px-3 py-1.5 text-right bg-white border border-slate-200 rounded-xl text-xs font-mono font-black text-slate-800 outline-none focus:border-[#ff2d88]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashReceived(String(posTotal))}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#ff2d88] text-[10px] font-extrabold text-slate-700 cursor-pointer"
                  >
                    Uang Pas
                  </button>
                  {[20000, 50000, 100000].map((nominal) => (
                    <button
                      key={nominal}
                      type="button"
                      onClick={() => setCashReceived(String(nominal))}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#ff2d88] text-[10px] font-extrabold text-slate-700 cursor-pointer"
                    >
                      Rp {(nominal / 1000).toLocaleString('id-ID')}rb
                    </button>
                  ))}
                </div>

                {cashReceived !== '' && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                    <span className="text-xs font-bold text-slate-600">Kembalian</span>
                    <span
                      className={`text-sm font-black font-mono ${
                        changeAmount >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {changeAmount >= 0
                        ? `Rp ${changeAmount.toLocaleString('id-ID')}`
                        : `Kurang Rp ${Math.abs(changeAmount).toLocaleString('id-ID')}`}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Total & Pay Button */}
            <div className="pt-2 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Total Bayar
                </span>
                <span className="text-xl font-black text-[#ff2d88] font-mono">
                  Rp {posTotal.toLocaleString('id-ID')}
                </span>
              </div>

              <button
                type="button"
                disabled={
                  posCart.length === 0 ||
                  isSubmitting ||
                  (paymentMethod === 'Tunai (Cash)' && cashReceived !== '' && paidNumeric < posTotal)
                }
                onClick={handleCheckoutPos}
                className="w-full py-3.5 rounded-2xl bg-[#ff2d88] hover:bg-[#e02670] disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
              >
                <DollarSign className="w-4 h-4 stroke-[2.5]" />
                <span>{isSubmitting ? 'Menyimpan Transaksi...' : 'Bayar & Selesaikan Transaksi'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Camera Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        onScan={handleBarcodeDetected}
        continuous={true}
        title="Scan Barcode Kasir POS"
        subtitle="Arahkan kamera HP ke barcode kemasan untuk masuk otomatis ke keranjang"
      />

      {/* Link Unknown Barcode Modal */}
      {unmatchedBarcode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-100 w-full max-w-md p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
                  Barcode Baru Terdeteksi
                </span>
                <h4 className="text-sm font-black text-slate-800 mt-1">
                  Tautkan Kode <span className="font-mono text-[#ff2d88]">{unmatchedBarcode}</span>
                </h4>
                <p className="text-[11px] font-semibold text-slate-400">
                  Pilih produk di bawah agar scan berikutnya otomatis mengenali barang ini.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnmatchedBarcode(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="Cari nama produk untuk ditautkan..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88]"
              />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {linkCandidates.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => handleLinkBarcodeToProduct(prod)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-150 hover:border-[#ff2d88] hover:bg-pink-50/40 text-left cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={prod.image}
                      alt={prod.name}
                      className="w-9 h-9 rounded-lg object-cover border border-slate-100 flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-800 truncate">{prod.name}</p>
                      <p className="text-[10px] font-bold text-slate-400">
                        {prod.category} • Rp {prod.price.toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 text-[#ff2d88] text-[10px] font-black flex-shrink-0">
                    <Link2 className="w-3 h-3" />
                    Tautkan
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Completed POS Receipt Modal */}
      {completedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-100 w-full max-w-sm p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-1.5 pb-3 border-b border-dashed border-slate-200">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <UserCheck className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black text-slate-800">Transaksi Berhasil!</h4>
              <p className="text-[11px] font-mono text-slate-400">
                #{completedReceipt.order.id} • {completedReceipt.order.date}{' '}
                {completedReceipt.order.time}
              </p>
              <p className="text-xs font-bold text-slate-600">
                Pelanggan: {completedReceipt.order.customerName}
              </p>
              <div className="pt-1">
                {completedReceipt.synced ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" />
                    Tersimpan di Database
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                    <Clock className="w-3 h-3" />
                    Tersimpan Offline (Menunggu Internet)
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
              {completedReceipt.order.items.map((it, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span className="text-slate-700 font-bold truncate">
                    {it.productName} <span className="text-slate-400">x{it.quantity}</span>
                  </span>
                  <span className="font-mono font-bold text-slate-800 whitespace-nowrap">
                    Rp {(it.price * it.quantity).toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-dashed border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between font-black text-slate-800 text-sm">
                <span>Total Bayar</span>
                <span className="text-[#ff2d88] font-mono">
                  Rp {completedReceipt.order.total.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-slate-500">
                <span>Metode ({completedReceipt.order.paymentMethod})</span>
                <span className="font-mono">
                  Rp {completedReceipt.paidAmount.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700">
                <span>Kembalian</span>
                <span className="font-mono">
                  Rp {completedReceipt.changeAmount.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={handleSendWhatsAppReceipt}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim WA</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCompletedReceipt(null)}
              className="w-full py-3 rounded-xl bg-[#ff2d88] hover:bg-[#e02670] text-white text-xs font-black cursor-pointer"
            >
              Transaksi Baru
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
