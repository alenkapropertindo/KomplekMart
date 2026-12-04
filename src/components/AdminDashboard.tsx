import { supabase } from "../lib/supabase";
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  MapPin, 
  Calendar, 
  TrendingUp, 
  Plus, 
  AlertTriangle, 
  Egg, 
  Droplet, 
  Cookie, 
  Sparkles, 
  ShoppingBag, 
  Package, 
  PlusCircle, 
  Megaphone, 
  Users, 
  X,
  CheckCircle2,
  Trash2,
  Activity,
  ChevronRight,
  Send,
  ArrowLeft,
  FileText,
  MessageSquare,
  Search,
  Filter,
  DollarSign,
  Phone,
  Check,
  Sliders,
  Zap,
  Pencil,
  ChevronDown,
  ScanBarcode
} from 'lucide-react';
import { Order, Product, ChatMessage, Resident } from '../types';
import PosCashierPanel from './PosCashierPanel';
import BarcodeScannerModal from './BarcodeScannerModal';

interface AdminDashboardProps {
  orders: Order[];
  products: Product[];
  residents: Resident[];
  onUpdateOrderStatus: (orderId: string, nextStatus: 'Diproses' | 'Diantar' | 'Selesai') => void;
  onAddNewProduct: (newProduct: Product) => void;
  onAddStockAlert: (index: number, newStock: number) => void;
  chatMessages: ChatMessage[];
  onAdminReplyChat: (text: string) => void;
  customerName: string;
  onDeleteProduct?: (productId: string) => void;
  onUpdateProductStock?: (productId: string, newStock: number) => void;
  onUpdateProductPrice?: (productId: string, newPrice: number) => void;
  onUpdateProductCostPrice?: (productId: string, newCostPrice: number) => void;
  onUpdateProductFlashSale?: (productId: string, isFlashSale: boolean, flashSalePrice?: number) => void;
  onUpdateProductFastDelivery?: (productId: string, isFastDelivery: boolean) => void;
  onUpdateProductBarcode?: (productId: string, newBarcode: string) => void;
  onCompletePosOrder?: (posData: {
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
  onUpdateOrderItemPrice?: (orderId: string, itemIndex: number, newPrice: number) => void;
  onDeleteOrder?: (orderId: string) => void;
}

type TabType = 'overview' | 'pos' | 'products' | 'orders' | 'residents';

export default function AdminDashboard({
  orders,
  products,
  onUpdateOrderStatus,
  onAddNewProduct,
  onAddStockAlert,
  chatMessages,
  onAdminReplyChat,
  customerName,
  onDeleteProduct,
  onUpdateProductStock,
  onUpdateProductPrice,
  onUpdateProductCostPrice,
  onUpdateProductFlashSale,
  onUpdateProductFastDelivery,
  onUpdateProductBarcode,
  onCompletePosOrder,
  pendingSyncCount = 0,
  isSyncingOfflineQueue = false,
  lastSyncMessage = null,
  onSyncOfflineQueue,
  onUpdateOrderItemPrice,
  residents,
  onDeleteOrder
}: AdminDashboardProps) {
  // Tabs for structured workflows
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  
  // Local state triggers for Admin Modals
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [showFlashSaleModal, setShowFlashSaleModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Dynamic search and filters
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('Semua');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('Semua');
  const [completedStartDate, setCompletedStartDate] = useState('');
  const [completedEndDate, setCompletedEndDate] = useState('');
  const [completedItemFilter, setCompletedItemFilter] = useState<string[]>([]);
  const [showCompletedItemDropdown, setShowCompletedItemDropdown] = useState(false);
  const completedItemDropdownRef = useRef<HTMLDivElement | null>(null);
  const [residentSearch, setResidentSearch] = useState('');

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        completedItemDropdownRef.current &&
        !completedItemDropdownRef.current.contains(event.target as Node)
      ) {
        setShowCompletedItemDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Editing pricing or stocks inline states
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editingPrice, setEditingPrice] = useState<number>(0);
  const [editingCostPrice, setEditingCostPrice] = useState<number>(0);
  const [editingStock, setEditingStock] = useState<number>(0);
  const [editingBarcode, setEditingBarcode] = useState<string>('');
  const [editingOrderItemKey, setEditingOrderItemKey] = useState<string | null>(null);
  const [editingOrderItemPrice, setEditingOrderItemPrice] = useState<number>(0);
  const [productBarcodeScannerTarget, setProductBarcodeScannerTarget] = useState<'new' | 'edit' | null>(null);

  // Dynamic live Customer chatting state
  const [selectedChatUser, setSelectedChatUser] = useState<string | null>(null);
  const [adminReplyText, setAdminReplyText] = useState('');

  // New product form states
  const [newProdName, setNewProdName] = useState('');
  const [newProdCostPrice, setNewProdCostPrice] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('Beras');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdStock, setNewProdStock] = useState('10');
  const [newProdUnit, setNewProdUnit] = useState('1');
  const [newProdImage, setNewProdImage] = useState<string | null>(null);
  const [newProdBarcode, setNewProdBarcode] = useState('');

  // Flash sale form states
  const [selectedDiscountProduct, setSelectedDiscountProduct] = useState('');
  const [discountPercent, setDiscountPercent] = useState('15');

  // Support list simulations
  const supportConversations = useMemo(() => [
    { customer: 'Rudi Santoso', block: 'B4 No.12', msg: 'Mas, pesanan air mineral galon saya belum sampai ya?', time: '2 mins ago' },
    { customer: 'Ani Wijaya', block: 'C2 No.5', msg: 'Telur ayamnya pecah satu pas diantar tadi, boleh minta ganti?', time: '10 mins ago' },
    { customer: 'Dewi Lestari', block: 'A1 No.2', msg: 'Terimakasih beras wangi pandannya pulen sekali!', time: '1 hour ago' }
  ], []);

  // Compute stats dynamically
  const stats = useMemo(() => {
    const totalRevenue = orders.reduce((sum, o) => o.status === 'Selesai' ? sum + o.total : sum, 0);
    const lowStockItems = products.filter(p => (p.left ?? 0) <= 5);
    const pendingOrders = orders.filter(o => o.status !== 'Selesai');
    
    return {
      revenue: totalRevenue || 1485000,
      totalOrders: orders.length,
      pendingCount: pendingOrders.length,
      lowStockCount: lowStockItems.length
    };
  }, [orders, products]);

  const handleUpdateStatus = (orderId: string, currentStatus: string) => {
    let next: 'Diproses' | 'Diantar' | 'Selesai' = 'Diproses';
    if (currentStatus === 'Diproses') next = 'Diantar';
    else if (currentStatus === 'Diantar') next = 'Selesai';
    else return;

    onUpdateOrderStatus(orderId, next);
  };
  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(fileName, file);

      if (uploadError) {
        throw uploadError;
      }

      const { data } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName);

      setNewProdImage(data.publicUrl);
    } catch (error) {
      console.error('Error uploading image to Supabase:', error);
      alert('Gagal mengunggah gambar ke Supabase Storage.');
    }
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName || !newProdPrice) return;

    const added: Product = {
      id: 'p_added_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      name: newProdName,
      category: isCustomCategory ? customCategoryName : newProdCategory,
      price: parseInt(newProdPrice) || 0,
      costPrice: parseInt(newProdCostPrice) || 0,
      image: newProdImage || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
      unit: newProdUnit,
      rating: '5.0',
      description: newProdDesc || 'Produk KomplekMart kualitas teramin.',
      left: parseInt(newProdStock) || 0,
      barcode: newProdBarcode.trim()
    };

    onAddNewProduct(added);
    // Reset form
    setNewProdName('');
    setNewProdCostPrice('');
    setNewProdPrice('');
    setNewProdDesc('');
    setNewProdStock('10');
    setNewProdImage(null);
    setNewProdBarcode('');
    setShowAddProductModal(false);
  };

  const handleTriggerDiscount = () => {
    if (!selectedDiscountProduct) return;
    alert(`Promo Flash Sale ${discountPercent}% berhasil diumumkan di Kompleks!`);
    setShowFlashSaleModal(false);
  };

  const handleStartEditing = (prod: Product) => {
    setEditingProductId(prod.id);
    setEditingPrice(prod.originalPrice || prod.price);
    setEditingCostPrice(prod.costPrice ?? 0);
    setEditingStock(prod.left ?? 10);
    setEditingBarcode(prod.barcode || '');
  };

  const handleSaveProductChanges = (prodId: string) => {
    if (onUpdateProductPrice) onUpdateProductPrice(prodId, editingPrice);
    if (onUpdateProductCostPrice) onUpdateProductCostPrice(prodId, editingCostPrice);
    if (onUpdateProductStock) onUpdateProductStock(prodId, editingStock);
    if (onUpdateProductBarcode) onUpdateProductBarcode(prodId, editingBarcode);
    setEditingProductId(null);
  };

  const handleSaveOrderItemPrice = (orderId: string, itemIndex: number) => {
    if (onUpdateOrderItemPrice) {
      onUpdateOrderItemPrice(orderId, itemIndex, Math.max(0, editingOrderItemPrice || 0));
    }
    setEditingOrderItemKey(null);
  };

  // Filter products list based on search and category tab
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(productSearch.toLowerCase()) || 
                          p.category.toLowerCase().includes(productSearch.toLowerCase());
      const matchCategory = productCategoryFilter === 'Semua' || p.category === productCategoryFilter;
      return matchSearch && matchCategory;
    });
  }, [products, productSearch, productCategoryFilter]);

  // Filter orders list based on status tab and customer name search
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const matchSearch = o.customerName.toLowerCase().includes(orderSearch.toLowerCase()) || 
                          o.id.toLowerCase().includes(orderSearch.toLowerCase());
      const matchStatus = orderStatusFilter === 'Semua' || o.status === orderStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const normalizeOrderDateToISO = (dateStr: string): string => {
    if (!dateStr) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return dateStr.trim();

    const idMonthMap: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', mei: '05', may: '05',
      jun: '06', jul: '07', agu: '08', ags: '08', aug: '08', sep: '09',
      okt: '10', oct: '10', nov: '11', des: '12', dec: '12'
    };

    const parts = dateStr.trim().replace(/,/g, '').split(/\s+/);
    if (parts.length === 3) {
      // Handle "24 Okt 2023"
      const dayFirst = parseInt(parts[0], 10);
      const monthKey = parts[1].toLowerCase().slice(0, 3);
      if (!isNaN(dayFirst) && idMonthMap[monthKey] && /^\d{4}$/.test(parts[2])) {
        return `${parts[2]}-${idMonthMap[monthKey]}-${String(dayFirst).padStart(2, '0')}`;
      }
    }

    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return '';
  };

  const completedItemOptions = useMemo(() => {
    const names = new Set<string>();
    orders.forEach(o => {
      if (o.status === 'Selesai') {
        o.items.forEach(it => {
          if (it.productName) names.add(it.productName);
        });
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [orders]);

  const completedTransactionRows = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    const rows: Array<{
      rowKey: string;
      orderId: string;
      itemIndex: number;
      date: string;
      time?: string;
      customerName: string;
      address: string;
      phone: string;
      productName: string;
      quantity: number;
      price: number;
      totalPrice: number;
      costPrice: number;
      profit: number;
    }> = [];

    orders
      .filter(o => o.status === 'Selesai')
      .forEach(ord => {
        if (completedStartDate || completedEndDate) {
          const iso = normalizeOrderDateToISO(ord.date);
          if (!iso) return;
          if (completedStartDate && iso < completedStartDate) return;
          if (completedEndDate && iso > completedEndDate) return;
        }

        ord.items.forEach((it, idx) => {
          if (completedItemFilter.length > 0 && !completedItemFilter.includes(it.productName)) {
            return;
          }

          if (query) {
            const matchText =
              ord.customerName.toLowerCase().includes(query) ||
              ord.id.toLowerCase().includes(query) ||
              it.productName.toLowerCase().includes(query) ||
              (ord.address || '').toLowerCase().includes(query);
            if (!matchText) return;
          }

          const matchedProd = products.find(
            p => p.name.trim().toLowerCase() === it.productName.trim().toLowerCase()
          );
          const unitCost = it.costPrice !== undefined ? Number(it.costPrice) : Number(matchedProd?.costPrice ?? 0);
          const totalPrice = Number(it.price) * Number(it.quantity);
          const profit = (Number(it.price) - unitCost) * Number(it.quantity);

          rows.push({
            rowKey: `${ord.id}_${idx}`,
            orderId: ord.id,
            itemIndex: idx,
            date: ord.date,
            time: ord.time,
            customerName: ord.customerName,
            address: ord.address,
            phone: ord.phone || '-',
            productName: it.productName,
            quantity: Number(it.quantity),
            price: Number(it.price),
            totalPrice,
            costPrice: unitCost,
            profit
          });
        });
      });

    return rows;
  }, [orders, products, orderSearch, completedStartDate, completedEndDate, completedItemFilter]);

  const completedSummary = useMemo(() => {
    const uniqueOrderIds = new Set(completedTransactionRows.map(r => r.orderId));
    const totalProfit = completedTransactionRows.reduce((sum, r) => sum + r.profit, 0);
    const totalRevenue = completedTransactionRows.reduce((sum, r) => sum + r.totalPrice, 0);
    const totalQty = completedTransactionRows.reduce((sum, r) => sum + r.quantity, 0);
    return {
      transactionCount: uniqueOrderIds.size,
      totalProfit,
      totalRevenue,
      totalQty
    };
  }, [completedTransactionRows]);

  const filteredResidents = useMemo(() => {
    return residents.filter(res => 
      res.name.toLowerCase().includes(residentSearch.toLowerCase()) || 
      res.block.toLowerCase().includes(residentSearch.toLowerCase())
    );
  }, [residents, residentSearch]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-7xl mx-auto pb-16 space-y-8"
    >
      {/* Top Welcome Title & Statistics overview */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div>
          <span className="text-[10px] bg-pink-50 text-[#ff2d88] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full border border-pink-100">
            DASHBOARD ADMIN KOMPLEKTMART
          </span>
          <h1 className="text-2xl font-black text-slate-800 mt-2 tracking-tight">
            Hub Kelola Sembako &amp; Warga Kompleks
          </h1>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">
            Manfaatkan tab kontrol di bawah untuk tambah item sayur, kelola pesanan masuk, dan pantau support warga.
          </p>
        </div>
        
        {/* Date visual */}
        <div className="flex items-center gap-2 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-100 text-slate-600">
          <Calendar className="w-4 h-4 text-[#ff2d88]" />
          <span className="text-xs font-bold font-mono">25 Mei 2026</span>
        </div>
      </div>

      {/* Tabs Selector System */}
      <div className="flex bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm overflow-x-auto gap-1">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs tracking-tight transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'overview' 
              ? 'bg-[#ff2d88] text-white shadow-md' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <TrendingUp className="w-4.5 h-4.5 stroke-[2.2]" />
          <span>Ringkasan Utama</span>
        </button>

        <button
          onClick={() => setActiveTab('pos')}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs tracking-tight transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'pos' 
              ? 'bg-[#ff2d88] text-white shadow-md' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <ScanBarcode className="w-4.5 h-4.5 stroke-[2.2]" />
          <span>Kasir POS</span>
          {pendingSyncCount > 0 && (
            <span
              className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                activeTab === 'pos'
                  ? 'bg-white text-[#ff2d88]'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {pendingSyncCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('products')}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs tracking-tight transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'products' 
              ? 'bg-[#ff2d88] text-white shadow-md' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Package className="w-4.5 h-4.5 stroke-[2.2]" />
          <span>Kelola Katalog ({products.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs tracking-tight transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'orders' 
              ? 'bg-[#ff2d88] text-white shadow-md' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <ShoppingBag className="w-4.5 h-4.5 stroke-[2.2]" />
          <span>Kelola Pesanan ({orders.filter(o => o.status !== 'Selesai').length} Aktif)</span>
        </button>

        <button
          onClick={() => setActiveTab('residents')}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs tracking-tight transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'residents' 
              ? 'bg-[#ff2d88] text-white shadow-md' 
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4.5 h-4.5 stroke-[2.2]" />
          <span>Daftar Warga & Bantuan</span>
        </button>
      </div>

      {/* RENDER ACTIVE TAB */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          transition={{ duration: 0.2 }}
        >
          {/***************************** TAB 1: OVERVIEW *****************************/}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Stats Bento Grid */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex flex-col gap-1.5 hover:border-[#ff2d88] transition-all">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Pemasukan Selesai</span>
                  <div className="flex items-end justify-between">
                    <span className="text-xl font-black text-slate-800">Rp {stats.revenue.toLocaleString('id-ID')}</span>
                    <span className="text-emerald-600 text-xs font-bold pb-0.5 flex items-center gap-0.5">
                      <TrendingUp className="w-3.5 h-3.5" /> +15%
                    </span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 mt-2 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: '82%' }} />
                  </div>
                </div>

                <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex flex-col gap-1.5 hover:border-[#ff2d88] transition-all">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Total Transaksi</span>
                  <div className="flex items-end justify-between">
                    <span className="text-xl font-black text-slate-800">{stats.totalOrders} Pesanan</span>
                    <span className="text-blue-600 text-[10px] font-bold bg-blue-50 px-2 py-0.5 rounded-full">
                      Semua
                    </span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 mt-2 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500" style={{ width: '70%' }} />
                  </div>
                </div>

                <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex flex-col gap-1.5 hover:border-[#ff2d88] transition-all">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Pesanan Diproses</span>
                  <div className="flex items-end justify-between">
                    <span className="text-xl font-black text-amber-600">{stats.pendingCount} Antrean</span>
                    <span className="text-amber-600 text-[9px] font-bold bg-amber-50 px-2.5 py-0.5 rounded-full animate-pulse">
                      Menunggu
                    </span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 mt-2 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: '45%' }} />
                  </div>
                </div>

                <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex flex-col gap-1.5 hover:border-[#ff2d88] transition-all">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Minim Stok (&lt;=5)</span>
                  <div className="flex items-end justify-between">
                    <span className="text-xl font-black text-rose-600">{stats.lowStockCount} Produk</span>
                    <span className="text-rose-600 text-xs font-bold pb-0.5 flex items-center gap-0.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> Kritis
                    </span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 mt-2 rounded-full overflow-hidden">
                    <div className="h-full bg-rose-500" style={{ width: '30%' }} />
                  </div>
                </div>
              </section>

              {/* Bento Row Split */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Visual Status Pesanan Ringkas */}
                <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-50">
                    <div>
                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">Antrean Pesanan Warga Terakhir</h3>
                      <p className="text-[10px] text-slate-400 font-semibold">Tindakan cepat mengubah status di bawah ini</p>
                    </div>
                    <button onClick={() => setActiveTab('orders')} className="text-xs font-bold text-[#ff2d88] hover:underline">
                      Lihat Semua
                    </button>
                  </div>

                  <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
                    {orders.slice(0, 4).map((ord) => (
                      <div 
                        key={ord.id}
                        className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between hover:border-slate-200 transition-all gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-pink-50 flex items-center justify-center rounded-xl border border-pink-100">
                            <Package className="w-5 h-5 text-[#ff2d88]" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black text-slate-800">{ord.customerName}</h4>
                            <p className="text-[10px] text-slate-400 font-semibold font-mono mt-0.5">Order #{ord.id} • {ord.items.length} item • {ord.address}</p>
                            <span className={`inline-block text-[9px] font-extrabold px-2 py-0.5 rounded-md mt-1.5 ${
                              ord.status === 'Selesai' 
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                                : ord.status === 'Diantar' 
                                  ? 'bg-blue-50 text-blue-700 border border-blue-100' 
                                  : 'bg-amber-50 text-amber-700 border border-amber-100'
                            }`}>
                              {ord.status}
                            </span>
                          </div>
                        </div>

                        <div className="flex sm:flex-col items-end gap-1 w-full sm:w-auto self-end sm:self-center justify-between bg-white sm:bg-transparent p-2 sm:p-0 rounded-xl">
                          <span className="text-xs font-black text-[#ff2d88]">
                            Rp {ord.total.toLocaleString('id-ID')}
                          </span>
                          
                          <div className="flex items-center gap-1.5 mt-1">
                            {ord.status !== 'Selesai' ? (
                              <button 
                                type="button"
                                onClick={() => handleUpdateStatus(ord.id, ord.status)}
                                className="px-3 py-1.5 bg-[#ff2d88] hover:bg-[#e05e00] text-white text-[10px] font-bold rounded-lg transition-all shadow-sm cursor-pointer"
                              >
                                Ubah Ke {ord.status === 'Diproses' ? 'Diantar' : 'Selesai'}
                              </button>
                            ) : (
                              <span className="text-[10px] font-extrabold text-[#006e2f] bg-[#dfebd5] px-2.5 py-1 rounded-lg flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Selesai
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDialog({
                                  title: 'Batalkan Pesanan?',
                                  message: `Yakin ingin membatalkan dan menghapus pesanan #${ord.id}?`,
                                  confirmLabel: 'Ya, Batalkan',
                                  onConfirm: () => {
                                    if (onDeleteOrder) onDeleteOrder(ord.id);
                                  }
                                });
                              }}
                              className="p-1.5 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer flex items-center justify-center"
                              title="Batalkan Pesanan"
                            >
                              <X className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Stock Warning list */}
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-55 flex-shrink-0">
                    <AlertTriangle className="w-5 h-5 text-rose-500" />
                    <div>
                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">Peringatan Stok</h3>
                      <p className="text-[10px] text-slate-400 font-semibold">Tingkat persediaan rendah di toko</p>
                    </div>
                  </div>

                  <div className="space-y-3 divide-y divide-slate-50 max-h-[260px] overflow-y-auto pr-1">
                    {products.filter(p => (p.left ?? 0) <= 5).slice(0, 5).map((p) => (
                      <div key={p.id} className="pt-3 flex items-center justify-between hover:bg-slate-50/25 transition-colors">
                        <div className="flex items-center gap-2">
                          <img src={p.image} className="w-8 h-8 rounded-lg object-cover border border-slate-100" alt={p.name} />
                          <div className="max-w-[120px]">
                            <h4 className="text-xs font-bold text-slate-700 truncate">{p.name}</h4>
                            <p className="text-[9px] text-slate-400 font-semibold">{p.category}</p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <span className={`px-2 py-0.5 text-[9px] font-black rounded ${
                            (p.left ?? 0) === 0 
                              ? 'bg-rose-100 text-rose-700' 
                              : 'bg-amber-100 text-amber-700'
                          }`}>
                            {(p.left ?? 0) === 0 ? 'Habis' : `${p.left} tersisa`}
                          </span>
                          <button 
                            onClick={() => {
                              if (onUpdateProductStock) onUpdateProductStock(p.id, 50);
                              alert(`Stok produk ${p.name} berhasil di-restock ke 50 unit!`);
                            }}
                            className="text-[9px] font-black text-blue-600 hover:underline"
                          >
                            Isi Ulang +50
                          </button>
                        </div>
                      </div>
                    ))}
                    {products.filter(p => (p.left ?? 0) <= 5).length === 0 && (
                      <div className="text-center py-6 text-xs font-bold text-slate-400">
                        🎉 Semua stok aman &amp; melimpah!
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={() => {
                      products.forEach(p => {
                        if (onUpdateProductStock && (p.left ?? 0) <= 5) {
                          onUpdateProductStock(p.id, 50);
                        }
                      });
                      alert('Mengisi penuh semua stok yang berada di tingkat kritis!');
                    }}
                    className="w-full py-3 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Activity className="w-4.5 h-4.5 text-[#ff2d88]" />
                    Isi Semua Stok Kritis
                  </button>
                </div>

              </div>

              {/* Quick Actions Grid panels */}
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div 
                  onClick={() => setShowAddProductModal(true)}
                  className="bg-white p-6 border border-slate-100 rounded-3xl hover:border-[#ff2d88] group cursor-pointer transition-all flex items-center gap-4 shadow-sm"
                >
                  <div className="w-12 h-12 bg-pink-50 text-[#ff2d88] rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <PlusCircle className="w-6 h-6 stroke-[2.3]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-800">Tambah Katalog Baru</h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Input beras, minyak, sayuran terbaru</p>
                  </div>
                </div>

                <div 
                  onClick={() => setShowFlashSaleModal(true)}
                  className="bg-white p-6 border border-slate-100 rounded-3xl hover:border-emerald-500 group cursor-pointer transition-all flex items-center gap-4 shadow-sm"
                >
                  <div className="w-12 h-12 bg-[#dfebd5] text-[#006e2f] rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Megaphone className="w-6 h-6 stroke-[2.3]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-800">Atur Harga Promo</h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Kelola produk &amp; harga promo untuk warga</p>
                  </div>
                </div>

                <div 
                  onClick={() => setShowSupportModal(true)}
                  className="bg-white p-6 border border-slate-100 rounded-3xl hover:border-blue-500 group cursor-pointer transition-all flex items-center gap-4 shadow-sm"
                >
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Users className="w-6 h-6 stroke-[2.3]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-800">Komplek Support Chat</h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Verifikasi transfer &amp; balas chat warga</p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/***************************** TAB 2: MANAGE PRODUCTS *****************************/}
          {activeTab === 'products' && (
            <div className="space-y-6 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-black text-slate-800 uppercase tracking-wide">Katalog Sembako Kompleks</h3>
                  <p className="text-xs text-slate-400 font-semibold">Tentukan harga jual, edit kuantitas stok realtime, atau hapus item dari jangkauan belanja warga.</p>
                </div>

                <button
                  onClick={() => setShowAddProductModal(true)}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-[#ff2d88] hover:bg-[#e05e00] text-white text-xs font-extrabold rounded-2xl shadow-md cursor-pointer transition-all"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Tambah Item</span>
                </button>
              </div>

              {/* Filters header bar */}
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-grow">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Cari nama produk sembako..."
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88]/30 transition-all"
                  />
                </div>

                {/* Category selectors */}
                <div className="flex flex-wrap gap-1.5">
                  {['Semua', 'Beras', 'Tepung', 'Telur', 'Minyak', 'Mie Instan', 'Sayuran', 'Air Minum', 'Bumbu Dapur', 'Sabun', 'Rumah Tangga', 'Lain-lain'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setProductCategoryFilter(cat)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                        productCategoryFilter === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Products Table/Grid list */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-left">
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 w-12">Foto</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Nama Item</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Kategori</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right">Harga Modal</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right">Harga Jual</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right">Untung</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-center w-36">Stok Toko</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-center w-28">Antar Cepat</th>
                      <th className="pb-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                    {filteredProducts.map((p) => {
                      const isEditing = editingProductId === p.id;
                      const activeSellingPrice = isEditing ? editingPrice : p.price;
                      const activeCostPrice = isEditing ? editingCostPrice : (p.costPrice ?? 0);
                      const profit = activeSellingPrice - activeCostPrice;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/25 transition-colors group">
                          <td className="py-4 pr-3">
                            <img src={p.image} className="w-10 h-10 rounded-xl object-cover border border-slate-100 shadow-sm" alt={p.name} />
                          </td>
                          <td className="py-4 pr-3 font-bold text-slate-800">
                            <div>
                              <span>{p.name}</span>
                              <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">{p.unit}</span>
                              {isEditing ? (
                                <div className="flex items-center gap-1 mt-1.5">
                                  <input
                                    type="text"
                                    value={editingBarcode}
                                    onChange={(e) => setEditingBarcode(e.target.value)}
                                    placeholder="Kode Barcode..."
                                    className="w-28 px-2 py-1 border border-[#ff2d88]/50 rounded-lg text-[10px] font-mono outline-none bg-pink-50/20"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setProductBarcodeScannerTarget('edit')}
                                    className="p-1 bg-pink-50 hover:bg-[#ff2d88] text-[#ff2d88] hover:text-white rounded-md cursor-pointer"
                                    title="Scan Barcode Kamera"
                                  >
                                    <ScanBarcode className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                p.barcode && (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded mt-1">
                                    <ScanBarcode className="w-2.5 h-2.5 text-[#ff2d88]" />
                                    {p.barcode}
                                  </span>
                                )
                              )}
                            </div>
                          </td>
                          <td className="py-4 pr-3">
                            <span className="px-2.5 py-0.5 font-bold uppercase tracking-wide text-[9px] bg-slate-100 text-slate-500 rounded">
                              {p.category}
                            </span>
                          </td>
                          <td className="py-4 pr-3 text-right font-bold text-slate-500 font-mono">
                            {isEditing ? (
                              <div className="flex items-center gap-1 justify-end">
                                <span className="text-slate-400">Rp</span>
                                <input
                                  type="number"
                                  value={editingCostPrice}
                                  onChange={(e) => setEditingCostPrice(parseInt(e.target.value) || 0)}
                                  className="w-20 p-1.5 border border-[#ff2d88]/50 rounded-lg text-right text-xs font-black outline-none bg-pink-50/20 text-slate-800"
                                />
                              </div>
                            ) : (
                              <span>Rp {(p.costPrice ?? 0).toLocaleString('id-ID')}</span>
                            )}
                          </td>
                          <td className="py-4 pr-3 text-right font-bold text-slate-800 font-mono">
                            {isEditing ? (
                              <div className="flex items-center gap-1 justify-end">
                                <span className="text-slate-400">Rp</span>
                                <input
                                  type="number"
                                  value={editingPrice}
                                  onChange={(e) => setEditingPrice(parseInt(e.target.value) || 0)}
                                  className="w-20 p-1.5 border border-[#ff2d88]/50 rounded-lg text-right text-xs font-black outline-none bg-pink-50/20"
                                />
                              </div>
                            ) : (
                              <div>
                                <span>Rp {(p.originalPrice || p.price).toLocaleString('id-ID')}</span>
                                {p.isFlashSale && p.originalPrice && p.originalPrice > p.price && (
                                  <span className="block text-[9px] text-[#ff2d88] font-black">
                                    Promo: Rp {p.price.toLocaleString('id-ID')}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-4 pr-3 text-right font-black font-mono">
                            {activeCostPrice > 0 ? (
                              <span className={`px-2 py-0.5 rounded-md text-[11px] ${
                                profit >= 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}>
                                {profit >= 0 ? '+' : ''}Rp {profit.toLocaleString('id-ID')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-semibold">-</span>
                            )}
                          </td>
                          <td className="py-4 px-3 text-center">
                            {isEditing ? (
                              <div className="flex items-center gap-1 justify-center">
                                <button
                                  type="button"
                                  onClick={() => setEditingStock(prev => Math.max(0, prev - 1))}
                                  className="w-6 h-6 bg-slate-150 hover:bg-slate-200 rounded text-slate-700 font-black flex items-center justify-center text-xs"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  value={editingStock}
                                  onChange={(e) => setEditingStock(parseInt(e.target.value) || 0)}
                                  className="w-12 p-1.5 border border-[#ff2d88]/50 rounded-lg text-center text-xs font-black outline-none bg-pink-50/20"
                                />
                                <button
                                  type="button"
                                  onClick={() => setEditingStock(prev => prev + 1)}
                                  className="w-6 h-6 bg-slate-150 hover:bg-slate-200 rounded text-slate-700 font-black flex items-center justify-center text-xs"
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <span className={`px-2.5 py-1 font-extrabold rounded-md text-[10px] ${
                                (p.left ?? 0) === 0 
                                  ? 'bg-rose-100 text-rose-700' 
                                  : (p.left ?? 0) <= 5 
                                    ? 'bg-amber-100 text-amber-500' 
                                    : 'bg-emerald-50 text-emerald-700'
                              }`}>
                                {p.left ?? 0} Unit
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                if (onUpdateProductFastDelivery) {
                                  onUpdateProductFastDelivery(p.id, !p.isFastDelivery);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl font-black text-[10px] transition-all cursor-pointer flex items-center justify-center gap-1 mx-auto ${
                                p.isFastDelivery
                                  ? 'bg-[#ff2d88] text-white shadow-sm'
                                  : 'bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-700'
                              }`}
                              title="Klik untuk ubah status Antar Cepat"
                            >
                              <Zap className="w-3 h-3" />
                              <span>{p.isFastDelivery ? 'Aktif' : 'Nonaktif'}</span>
                            </button>
                          </td>
                          <td className="py-4 text-right">
                            <div className="flex items-center gap-2 justify-end">
                              {isEditing ? (
                                <button
                                  onClick={() => handleSaveProductChanges(p.id)}
                                  className="p-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg cursor-pointer flex items-center justify-center"
                                  title="Simpan"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleStartEditing(p)}
                                  className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-800 rounded-lg cursor-pointer flex items-center justify-center"
                                  title="Ubah Stok &amp; Harga"
                                >
                                  <Sliders className="w-3.5 h-3.5 stroke-[2.2]" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDialog({
                                    title: 'Hapus Produk dari Katalog?',
                                    message: `Yakin ingin menghapus "${p.name}" dari katalog toko?`,
                                    confirmLabel: 'Ya, Hapus',
                                    onConfirm: () => {
                                      if (onDeleteProduct) onDeleteProduct(p.id);
                                    }
                                  });
                                }}
                                className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-800 rounded-lg cursor-pointer flex items-center justify-center"
                                title="Hapus Dari Toko"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan={9} className="text-center py-10 font-bold text-slate-400">
                          Tidak ditemukan produk yang cocok dengan pencarian / filter Anda.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/***************************** TAB 3: MANAGE ORDERS *****************************/}
          {activeTab === 'orders' && (
            <div className="space-y-6 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-black text-slate-800 uppercase tracking-wide">Kelola Antrean Pesanan Warga</h3>
                  <p className="text-xs text-slate-400 font-semibold">Tinjau pesanan masuk, koordinasikan dengan driver, dan konfirmasikan status kiriman.</p>
                </div>
              </div>

              {/* Status & Search Filters */}
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-grow">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Masukkan nama warga atau ID order..."
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88]/30 transition-all"
                  />
                </div>

                <div className="flex flex-wrap gap-1">
                  {['Semua', 'Diproses', 'Diantar', 'Selesai'].map((status) => (
                    <button
                      key={status}
                      onClick={() => setOrderStatusFilter(status)}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                        orderStatusFilter === status
                          ? 'bg-[#ff2d88] text-white shadow'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800'
                      }`}
                    >
                      {status} ({status === 'Semua' ? orders.length : orders.filter(o => o.status === status).length})
                    </button>
                  ))}
                </div>
              </div>

              {/* Orders Content: Dedicated Transaction Table for "Selesai", Cards for others */}
              {orderStatusFilter === 'Selesai' ? (
                <div className="space-y-5">
                  {/* Top Summary Badges & Date/Item Filters */}
                  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-pink-50/50 border border-pink-100 rounded-2xl p-4">
                    {/* Summary Badges */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="px-4 py-2 bg-white border border-pink-200 rounded-xl shadow-xs flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-[#ff2d88]" />
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block leading-none">Jumlah Transaksi</span>
                          <span className="text-sm font-black text-slate-800">{completedSummary.transactionCount} Transaksi</span>
                        </div>
                      </div>

                      <div className="px-4 py-2 bg-white border border-blue-200 rounded-xl shadow-xs flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-blue-600" />
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block leading-none">Nilai Transaksi</span>
                          <span className="text-sm font-black text-slate-800">
                            Rp {completedSummary.totalRevenue.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>

                      <div className="px-4 py-2 bg-white border border-emerald-200 rounded-xl shadow-xs flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block leading-none">Total Keuntungan</span>
                          <span className={`text-sm font-black ${completedSummary.totalProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            Rp {completedSummary.totalProfit.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Date Range & Item Filters */}
                    <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#ff2d88] flex-shrink-0" />
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase">Dari</span>
                        <input
                          type="date"
                          value={completedStartDate}
                          max={completedEndDate || undefined}
                          onChange={(e) => setCompletedStartDate(e.target.value)}
                          className="text-xs font-bold text-slate-700 outline-none bg-transparent cursor-pointer"
                          title="Tanggal mulai"
                        />
                        <span className="text-[10px] font-extrabold text-slate-400 px-1">s/d</span>
                        <input
                          type="date"
                          value={completedEndDate}
                          min={completedStartDate || undefined}
                          onChange={(e) => setCompletedEndDate(e.target.value)}
                          className="text-xs font-bold text-slate-700 outline-none bg-transparent cursor-pointer"
                          title="Tanggal akhir"
                        />
                        {(completedStartDate || completedEndDate) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCompletedStartDate('');
                              setCompletedEndDate('');
                            }}
                            className="text-slate-400 hover:text-[#ff2d88] cursor-pointer ml-1"
                            title="Reset rentang tanggal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="relative min-w-[200px] flex-grow sm:flex-grow-0" ref={completedItemDropdownRef}>
                        <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
                          <button
                            type="button"
                            onClick={() => setShowCompletedItemDropdown(prev => !prev)}
                            className="flex items-center justify-between gap-2 w-full text-left cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <Filter className="w-3.5 h-3.5 text-[#ff2d88] flex-shrink-0" />
                              <span className="text-xs font-bold text-slate-700 truncate max-w-[160px]">
                                {completedItemFilter.length === 0
                                  ? 'Semua Item Barang'
                                  : completedItemFilter.length === 1
                                    ? completedItemFilter[0]
                                    : `${completedItemFilter.length} Item Dipilih`}
                              </span>
                            </span>
                            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform ${showCompletedItemDropdown ? 'rotate-180' : ''}`} />
                          </button>
                          {completedItemFilter.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCompletedItemFilter([]);
                              }}
                              className="text-slate-400 hover:text-[#ff2d88] cursor-pointer flex-shrink-0"
                              title="Reset filter item"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {showCompletedItemDropdown && (
                          <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-30 p-2 space-y-1">
                            <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                Pilih Item ({completedItemFilter.length}/{completedItemOptions.length})
                              </span>
                              {completedItemFilter.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setCompletedItemFilter([])}
                                  className="text-[10px] font-extrabold text-[#ff2d88] hover:underline cursor-pointer"
                                >
                                  Tampilkan Semua
                                </button>
                              )}
                            </div>

                            <div className="max-h-56 overflow-y-auto space-y-0.5 pt-1">
                              {completedItemOptions.length === 0 ? (
                                <p className="text-xs text-slate-400 font-semibold text-center py-3">
                                  Belum ada item selesai
                                </p>
                              ) : (
                                completedItemOptions.map((itemName) => {
                                  const isChecked = completedItemFilter.includes(itemName);
                                  return (
                                    <button
                                      key={itemName}
                                      type="button"
                                      onClick={() => {
                                        setCompletedItemFilter(prev =>
                                          prev.includes(itemName)
                                            ? prev.filter(name => name !== itemName)
                                            : [...prev, itemName]
                                        );
                                      }}
                                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold text-left transition-colors cursor-pointer ${
                                        isChecked
                                          ? 'bg-pink-50 text-[#ff2d88]'
                                          : 'text-slate-700 hover:bg-slate-50'
                                      }`}
                                    >
                                      <span className={`w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors ${
                                        isChecked
                                          ? 'bg-[#ff2d88] border-[#ff2d88] text-white'
                                          : 'border-slate-300 bg-white'
                                      }`}>
                                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                      </span>
                                      <span className="truncate">{itemName}</span>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Completed Transactions Table */}
                  <div className="overflow-x-auto border border-slate-100 rounded-2xl">
                    <table className="w-full border-collapse min-w-[920px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100 text-left">
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Tanggal</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Nama Pelanggan</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Alamat</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">No HP</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Nama Barang</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-center">Jumlah</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right">Harga</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right">Total Harga</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-right">Keuntungan</th>
                          <th className="py-3.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                        {completedTransactionRows.map((row) => {
                          const isEditingRow = editingOrderItemKey === row.rowKey;
                          const displayPrice = isEditingRow ? editingOrderItemPrice : row.price;
                          const displayTotal = displayPrice * row.quantity;
                          const displayProfit = (displayPrice - row.costPrice) * row.quantity;

                          return (
                            <tr key={row.rowKey} className="hover:bg-pink-50/20 transition-colors">
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span className="font-bold text-slate-800 block">{row.date}</span>
                                {row.time && <span className="text-[10px] text-slate-400 font-semibold">{row.time}</span>}
                              </td>
                              <td className="py-3.5 px-3 font-bold text-slate-800">
                                <span>{row.customerName}</span>
                                <span className="text-[9px] text-slate-400 font-mono block">#{row.orderId}</span>
                              </td>
                              <td className="py-3.5 px-3 text-slate-600 max-w-[170px] truncate" title={row.address}>
                                {row.address}
                              </td>
                              <td className="py-3.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                                {row.phone}
                              </td>
                              <td className="py-3.5 px-3 font-bold text-slate-800">
                                {row.productName}
                              </td>
                              <td className="py-3.5 px-3 text-center font-mono font-black text-slate-800">
                                {row.quantity}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                {isEditingRow ? (
                                  <input
                                    type="number"
                                    min={0}
                                    value={editingOrderItemPrice}
                                    onChange={(e) => setEditingOrderItemPrice(Number(e.target.value))}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveOrderItemPrice(row.orderId, row.itemIndex);
                                      if (e.key === 'Escape') setEditingOrderItemKey(null);
                                    }}
                                    autoFocus
                                    className="w-24 px-2 py-1 text-right text-xs font-mono font-bold text-slate-800 bg-white border border-[#ff2d88] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#ff2d88]/20"
                                  />
                                ) : (
                                  <span>Rp {row.price.toLocaleString('id-ID')}</span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                                Rp {displayTotal.toLocaleString('id-ID')}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono font-black whitespace-nowrap">
                                <span className={`px-2 py-0.5 rounded-md text-[11px] ${
                                  displayProfit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                                }`}>
                                  {displayProfit >= 0 ? '+' : ''}Rp {displayProfit.toLocaleString('id-ID')}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                {isEditingRow ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveOrderItemPrice(row.orderId, row.itemIndex)}
                                      className="p-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg cursor-pointer transition-colors"
                                      title="Simpan Harga"
                                    >
                                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingOrderItemKey(null)}
                                      className="p-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg cursor-pointer transition-colors"
                                      title="Batal"
                                    >
                                      <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingOrderItemKey(row.rowKey);
                                      setEditingOrderItemPrice(row.price);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-pink-50 hover:bg-[#ff2d88] text-[#ff2d88] hover:text-white border border-pink-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                                    title="Edit Harga Khusus"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}

                        {completedTransactionRows.length === 0 && (
                          <tr>
                            <td colSpan={10} className="text-center py-12 font-bold text-slate-400">
                              Tidak ada data transaksi selesai yang cocok dengan filter tanggal atau item barang.
                            </td>
                          </tr>
                        )}
                      </tbody>
                      {completedTransactionRows.length > 0 && (
                        <tfoot>
                          <tr className="bg-slate-50 border-t-2 border-slate-200 text-xs font-black text-slate-800">
                            <td colSpan={5} className="py-3.5 px-3 text-right uppercase tracking-wider text-[10px] text-slate-500">
                              Total ({completedSummary.transactionCount} Transaksi)
                            </td>
                            <td className="py-3.5 px-3 text-center font-mono">
                              {completedSummary.totalQty}
                            </td>
                            <td className="py-3.5 px-3 text-right text-slate-400">-</td>
                            <td className="py-3.5 px-3 text-right font-mono text-[#ff2d88] whitespace-nowrap">
                              Rp {completedSummary.totalRevenue.toLocaleString('id-ID')}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono text-emerald-700 whitespace-nowrap">
                              Rp {completedSummary.totalProfit.toLocaleString('id-ID')}
                            </td>
                            <td className="py-3.5 px-3" />
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredOrders.map((ord) => (
                    <div 
                      key={ord.id}
                      className="p-5 border border-slate-150 rounded-3xl space-y-4 hover:border-[#ff2d88]/45 transition-all bg-slate-50/50"
                    >
                      {/* Top Order block info */}
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-150 pb-3 gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-black text-white bg-slate-800 px-3 py-1 rounded-xl">
                            #{ord.id}
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold">{ord.date} • {ord.time || '10:00 AM'}</span>
                        </div>

                        {/* Address detail of citizens */}
                        <span className="text-xs text-slate-500 font-bold flex items-center gap-1.5 bg-white border px-3 py-1 rounded-xl shadow-sm">
                          <MapPin className="w-3.5 h-3.5 text-[#ff2d88] flex-shrink-0" />
                          <span className="truncate max-w-[200px]">{ord.address}</span>
                        </span>
                      </div>

                      {/* Order Details Body */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        
                        {/* Left: citizen recipient name and phone coordinates */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Pelanggan / Warga</span>
                          <h4 className="text-sm font-black text-slate-800 mt-1">{ord.customerName}</h4>
                          <p className="text-xs font-semibold text-slate-500 mt-0.5">{ord.phone || '081234567800'}</p>
                          <p className="text-[10px] font-extrabold text-[#006e2f] bg-[#dfebd5] w-max px-2.5 py-0.5 rounded-md mt-2 flex items-center gap-1">
                            Pembayaran: {ord.paymentMethod === 'qris' ? 'QRIS / M-Bangking' : ord.paymentMethod || 'COD / Tunai'}
                          </p>
                        </div>

                        {/* Middle: items list summary */}
                        <div className="md:col-span-1 border-l border-r border-slate-150 px-0 md:px-6">
                          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block mb-2">Item Belanjaan</span>
                          <ul className="space-y-2 text-xs text-slate-600 font-bold max-h-[150px] overflow-y-auto pr-1">
                            {ord.items.map((it, idx) => {
                              const itemKey = `${ord.id}_${idx}`;
                              const isEditingItem = editingOrderItemKey === itemKey;
                              return (
                                <li key={idx} className="flex flex-col gap-1">
                                  <div className="flex justify-between items-center gap-1.5">
                                    <span className="truncate max-w-[135px]">{it.productName}</span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-slate-400 font-mono">x{it.quantity}</span>
                                      {!isEditingItem && (
                                        <>
                                          <span className="text-[11px] font-mono text-slate-500">
                                            @Rp {Number(it.price).toLocaleString('id-ID')}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingOrderItemKey(itemKey);
                                              setEditingOrderItemPrice(Number(it.price));
                                            }}
                                            className="p-1 text-[#ff2d88] hover:bg-pink-50 rounded-md cursor-pointer transition-colors"
                                            title="Edit Harga Item"
                                          >
                                            <Pencil className="w-3 h-3" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  {isEditingItem && (
                                    <div className="flex items-center justify-end gap-1">
                                      <input
                                        type="number"
                                        min={0}
                                        value={editingOrderItemPrice}
                                        onChange={(e) => setEditingOrderItemPrice(Number(e.target.value))}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSaveOrderItemPrice(ord.id, idx);
                                          if (e.key === 'Escape') setEditingOrderItemKey(null);
                                        }}
                                        autoFocus
                                        className="w-24 px-2 py-0.5 text-right text-[11px] font-mono font-bold text-slate-800 bg-white border border-[#ff2d88] rounded-md focus:outline-none"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveOrderItemPrice(ord.id, idx)}
                                        className="p-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-md cursor-pointer"
                                        title="Simpan"
                                      >
                                        <Check className="w-3 h-3 stroke-[2.5]" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingOrderItemKey(null)}
                                        className="p-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md cursor-pointer"
                                        title="Batal"
                                      >
                                        <X className="w-3 h-3 stroke-[2.5]" />
                                      </button>
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>

                        {/* Right: pricing breakdown & Step controls */}
                        <div className="flex flex-col justify-between items-start md:items-end gap-3 text-left md:text-right">
                          <div>
                            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Total Pembayaran</span>
                            <span className="text-lg font-black text-[#ff2d88] mt-1 block">
                              Rp {ord.total.toLocaleString('id-ID')}
                            </span>
                          </div>

                          {/* Interactive state controls */}
                          <div className="flex gap-2 w-full justify-start md:justify-end">
                            {ord.status !== 'Selesai' ? (
                              <button
                                onClick={() => handleUpdateStatus(ord.id, ord.status)}
                                className="px-4 py-2 bg-[#ff2d88] hover:bg-[#e02670] text-white rounded-xl shadow-sm text-xs font-black transition-all cursor-pointer flex items-center gap-1"
                              >
                                {ord.status === 'Diproses' ? (
                                  <>
                                    <Activity className="w-3.5 h-3.5 shrink-0" />
                                    <span>🚀 Atur Diantar Kurir</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>✅ Selesaikan Kiriman</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <span className="px-3 py-2 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-black rounded-xl flex items-center gap-1">
                                <Check className="w-4 h-4" />
                                Selesai Diterima Warga
                              </span>
                            )}

                            {/* Order cancellation */}
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDialog({
                                  title: 'Batalkan Pesanan?',
                                  message: `Yakin ingin membatalkan dan menghapus pesanan #${ord.id}?`,
                                  confirmLabel: 'Ya, Batalkan',
                                  onConfirm: () => {
                                    if (onDeleteOrder) onDeleteOrder(ord.id);
                                  }
                                });
                              }}
                              className="px-3 py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
                              title="Batalkan Pesanan"
                            >
                              <X className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Batalkan</span>
                            </button>
                          </div>
                        </div>

                      </div>

                      {/* Timeline Tracker strip */}
                      <div className="pt-2">
                        <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wide text-slate-400 max-w-[450px]">
                          <span className={ord.status === 'Diproses' ? 'text-amber-600' : 'text-emerald-600'}>1. Diproses</span>
                          <span className={ord.status === 'Diantar' ? 'text-blue-600' : ord.status === 'Selesai' ? 'text-emerald-600' : 'text-slate-300'}>2. Diantar Kurir</span>
                          <span className={ord.status === 'Selesai' ? 'text-emerald-600' : 'text-slate-300'}>3. Selesai</span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 mt-2 rounded-full relative max-w-[450px]">
                          <div 
                            className={`h-full rounded-full transition-all duration-300 ${
                              ord.status === 'Diproses'
                                ? 'bg-amber-500 w-[15%]'
                                : ord.status === 'Diantar'
                                  ? 'bg-blue-500 w-[55%]'
                                  : 'bg-emerald-500 w-[100%]'
                            }`}
                          />
                        </div>
                      </div>

                    </div>
                  ))}

                  {filteredOrders.length === 0 && (
                    <div className="text-center py-12 font-bold text-slate-400">
                      Tidak ditemukan antrean pesanan yang cocok dengan kriteria pencarian / filter Anda.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/***************************** TAB 4: LIST RESIDENTS & SUPPORT *****************************/}
          {activeTab === 'residents' && (
            <div className="space-y-6 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-black text-slate-800 uppercase tracking-wide">Daftar Warga Perumahan (Klien)</h3>
                  <p className="text-xs text-slate-400 font-semibold">Tinjau profil pembeli reguler, kelola status, dan hubungi langsung via live support KomplekMart.</p>
                </div>
              </div>

              {/* Resident Search Filter */}
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={residentSearch}
                  onChange={(e) => setResidentSearch(e.target.value)}
                  placeholder="Cari warga berdasarkan nama atau nomor blok..."
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 outline-none focus:border-[#ff2d88]/30 transition-all"
                />
              </div>

              {/* Grid List of Residents */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredResidents.map((res, idx) => {
                  const hasUnreadPrompt = res.name !== customerName;
                  return (
                    <div 
                      key={idx}
                      className="p-4 bg-slate-50 border border-slate-150 hover:border-[#ff2d88]/30 rounded-2xl space-y-3 transition-all flex flex-col justify-between"
                    >
                      <div className="flex gap-3">
                        <div className="w-10 h-10 rounded-full bg-pink-50/75 border border-pink-100 text-[#ff2d88] flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                          {res.name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-slate-800">{res.name}</h4>
                          <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">{res.block}</span>
                          <span className="text-[10px] text-slate-400 font-semibold font-mono">{res.phone}</span>
                        </div>
                      </div>

                      {/* Spend values */}
                      <div className="bg-white border rounded-xl p-2.5 grid grid-cols-2 text-center text-[10px] font-bold text-slate-500 gap-2">
                        <div className="border-r">
                          <span className="block text-slate-400 text-[9px] uppercase">Transaksi</span>
                          <span className="font-mono text-slate-800 mt-0.5 block">{res.transactions} pesanan</span>
                        </div>
                        <div>
                          <span className="block text-slate-400 text-[9px] uppercase">Total Belanja</span>
                          <span className="font-mono text-emerald-700 mt-0.5 block">Rp {res.totalSpent.toLocaleString('id-ID')}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-1">
                        <span className={`text-[9px] font-black uppercase text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full ${
                          res.status === 'Baru' ? 'text-blue-600 bg-blue-50' : ''
                        }`}>
                          {res.status}
                        </span>

                        <button
                          onClick={() => {
                            setSelectedChatUser(res.name);
                            setShowSupportModal(true);
                          }}
                          className="flex items-center gap-1 text-[10px] font-black text-[#ff2d88] hover:underline"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Mulai Chat</span>
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>

            </div>
          )}

          {/***************************** TAB: POS CASHIER *****************************/}
          {activeTab === 'pos' && (
            <PosCashierPanel
              products={products}
              residents={residents}
              onUpdateProductBarcode={onUpdateProductBarcode}
              pendingSyncCount={pendingSyncCount}
              isSyncingOfflineQueue={isSyncingOfflineQueue}
              lastSyncMessage={lastSyncMessage}
              onSyncOfflineQueue={onSyncOfflineQueue}
              onCompletePosOrder={async (posData) => {
                if (onCompletePosOrder) {
                  return await onCompletePosOrder(posData);
                }
                return null;
              }}
            />
          )}

        </motion.div>
      </AnimatePresence>

      {/* MODAL WINDOWS FOR ACTIONS */}
      <AnimatePresence>
        {/* ADD PRODUCT MODAL */}

        {showAddProductModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl border border-slate-100 p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="text-base font-extrabold text-slate-800">Tambah Katalog Produk</h3>
                <button onClick={() => setShowAddProductModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              <form onSubmit={handleCreateProduct} className="space-y-4 text-xs font-bold text-slate-500">
                <div className="space-y-1">
                  <label>Nama Produk</label>
                  <input type="text" value={newProdName} onChange={(e) => setNewProdName(e.target.value)} placeholder="Contoh: Beras Solok Premium" className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl" required />
                </div>
                <div className="space-y-1">
                  <label>Kode Barcode / SKU (Opsional)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newProdBarcode}
                      onChange={(e) => setNewProdBarcode(e.target.value)}
                      placeholder="Scan atau ketik kode barcode..."
                      className="flex-grow p-3 font-mono font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setProductBarcodeScannerTarget('new')}
                      className="px-3.5 bg-pink-50 hover:bg-[#ff2d88] text-[#ff2d88] hover:text-white border border-pink-200 rounded-xl font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ScanBarcode className="w-4 h-4" />
                      <span>Scan</span>
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label>Gambar Produk</label>
                  <input type="file" onChange={handleUploadImage} className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer" accept="image/*" />
                  {newProdImage && <img src={newProdImage} alt="Preview" className="mt-2 w-20 h-20 object-cover rounded-xl border border-slate-200 shadow-sm" />}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label>Harga Modal (Rp)</label>
                    <input type="number" min="0" value={newProdCostPrice} onChange={(e) => setNewProdCostPrice(e.target.value)} placeholder="75000" className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl" required />
                  </div>
                  <div className="space-y-1">
                    <label>Harga Jual (Rp)</label>
                    <input type="number" min="0" value={newProdPrice} onChange={(e) => setNewProdPrice(e.target.value)} placeholder="82000" className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl" required />
                  </div>
                </div>
                {(newProdCostPrice !== '' || newProdPrice !== '') && (() => {
                  const modalVal = parseInt(newProdCostPrice) || 0;
                  const jualVal = parseInt(newProdPrice) || 0;
                  const estimasiUntung = jualVal - modalVal;
                  const marginPct = modalVal > 0 ? Math.round((estimasiUntung / modalVal) * 100) : 0;
                  return (
                    <div className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-[11px] font-extrabold ${
                      estimasiUntung >= 0
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}>
                      <span>Estimasi Keuntungan / Unit</span>
                      <span className="font-mono">
                        {estimasiUntung >= 0 ? '+' : ''}Rp {estimasiUntung.toLocaleString('id-ID')}
                        {modalVal > 0 ? ` (${estimasiUntung >= 0 ? '+' : ''}${marginPct}%)` : ''}
                      </span>
                    </div>
                  );
                })()}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label>Stok Awal</label>
                    <input type="number" min="0" value={newProdStock} onChange={(e) => setNewProdStock(e.target.value)} className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl" />
                  </div>
                  <div className="space-y-1">
                    <label>Unit/Porsi</label>
                    <input type="text" value={newProdUnit} onChange={(e) => setNewProdUnit(e.target.value)} placeholder="5 Kilogram" className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl" />
                  </div>
                </div>
                <div className="space-y-1">
                  <label>Kategori</label>
                  <select value={newProdCategory} onChange={(e) => { setNewProdCategory(e.target.value); setIsCustomCategory(e.target.value === 'Lainnya'); }} className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl">
                    <option value="Beras">Beras</option>
                    <option value="Tepung">Tepung</option>
                    <option value="Minyak">Minyak</option>
                    <option value="Telur">Telur</option>
                    <option value="Mie Instan">Mie Instan</option>
                    <option value="Sayuran">Sayuran</option>
                    <option value="Air Minum">Air Minum</option>
                    <option value="Bumbu Dapur">Bumbu Dapur</option>
                    <option value="Sabun">Sabun</option>
                    <option value="Rumah Tangga">Rumah Tangga</option>
                    <option value="Lain-lain">Lain-lain</option>
                    <option value="Lainnya">+ Tambah Kategori Baru</option>
                  </select>
                  {isCustomCategory && (
                    <input type="text" value={customCategoryName} onChange={(e) => setCustomCategoryName(e.target.value)} placeholder="Nama kategori baru" className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl mt-2" required />
                  )}
                </div>
                <div className="space-y-1">
                  <label>Deskripsi Singkat</label>
                  <textarea value={newProdDesc} onChange={(e) => setNewProdDesc(e.target.value)} placeholder="Beras lokal berkualitas langsung dari pertanian..." rows={2} className="w-full p-3 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl resize-none" />
                </div>

                <button type="submit" className="w-full h-12 bg-[#ff2d88] hover:bg-[#e02670] text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-colors pt-1">
                  Simpan ke Katalog
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* HARGA PROMO MODAL */}
        {showFlashSaleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl border border-slate-100 p-6 max-w-md w-full shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-emerald-600" />
                  <span>Atur Harga Promo</span>
                </h3>
                <button onClick={() => setShowFlashSaleModal(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-4 text-xs font-bold text-slate-500">
                <div className="space-y-3">
                  <label>Pilih Produk &amp; Tentukan Harga Promo</label>
                  <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-2">
                    {products.map(p => (
                      <div key={p.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg">
                        <input 
                          type="checkbox" 
                          checked={!!p.isFlashSale} 
                          onChange={() => onUpdateProductFlashSale?.(p.id, !p.isFlashSale, p.isFlashSale ? undefined : p.price)}
                        />
                        <div className="flex-grow flex flex-col">
                          <span>{p.name} (Asli: Rp {(p.originalPrice || p.price).toLocaleString('id-ID')})</span>
                          {p.isFlashSale && (
                            <input 
                              type="number" 
                              value={p.price} 
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                if (!isNaN(val)) {
                                  onUpdateProductFlashSale?.(p.id, true, val);
                                }
                              }}
                              className="w-full p-1.5 mt-1 border border-slate-200 rounded"
                              placeholder="Masukkan Harga Promo"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button 
                  onClick={() => setShowFlashSaleModal(false)}
                  className="w-full h-12 bg-[#ff2d88] hover:bg-[#e05e00] text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-colors pt-1"
                >
                  Selesai
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* SUPPORT / CUSTOMER CHAT MODAL */}
        {showSupportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl border border-slate-100 p-6 max-w-lg w-full h-[525px] shadow-2xl flex flex-col justify-between"
            >
              {/* HEADER WITH TOGGLE TO BACK */}
              <div className="flex justify-between items-center pb-3 border-b border-slate-100 flex-shrink-0">
                <div className="flex items-center gap-2">
                  {selectedChatUser && (
                    <button 
                      onClick={() => setSelectedChatUser(null)} 
                      className="p-1 hover:bg-slate-100 rounded-lg text-slate-500 mr-1"
                    >
                      <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Users className="w-5 h-5 text-blue-600" />
                    <span className="text-sm font-black text-slate-800">
                      {selectedChatUser ? `Chat dengan ${selectedChatUser}` : 'Komplek Customer Support'}
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setShowSupportModal(false);
                    setSelectedChatUser(null);
                  }} 
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-105"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* MODAL WORKSPACE - LIST OF USERS VS ACTIVE LIVE CHAT LOG */}
              <div className="flex-grow overflow-y-auto my-3 min-h-0 space-y-3 pr-1">
                {!selectedChatUser ? (
                  // USER SELECTION LIST VERSION
                  <div className="space-y-3">
                    {/* Dynamic Real Active Customer Chat Row */}
                    <div 
                      onClick={() => setSelectedChatUser(customerName)}
                      className="p-4 bg-pink-50/50 border-2 border-pink-200 rounded-2xl flex flex-col gap-1 hover:bg-pink-50 hover:border-pink-300 transition-all cursor-pointer relative"
                    >
                      <span className="absolute top-4 right-4 flex items-center gap-1 bg-emerald-500 text-white text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm animate-pulse">
                        ● LIVE CHAT
                      </span>
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-black text-slate-800">{customerName} (Warga)</span>
                        <span className="text-[10px] text-slate-400 font-bold">Sekarang</span>
                      </div>
                      <p className="text-xs font-semibold text-slate-500 mt-1 truncate max-w-[85%]">
                        {chatMessages[chatMessages.length - 1]?.text || "Mulai percakapan dengan warga kompleks"}
                      </p>
                      
                      {/* Badge if receipt uploaded */}
                      {chatMessages.some(m => m.image) && (
                        <span className="text-[9px] font-black text-emerald-600 flex items-center gap-1 mt-1 bg-emerald-50 w-max px-2 py-0.5 rounded-lg border border-emerald-100">
                          📎 ADA BUKTI TRANSFER
                        </span>
                      )}

                      <button 
                        className="mt-2 text-[10px] font-black text-[#ff2d88] hover:underline flex justify-end gap-1 items-center self-end"
                      >
                        Masuk Obrolan Live
                        <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* Passive/Mock Citizen chat rows */}
                    {supportConversations.map((chat, idx) => (
                      <div 
                        key={idx} 
                        onClick={() => setSelectedChatUser(chat.customer)}
                        className="p-4 bg-slate-50 border border-slate-150 rounded-2xl flex flex-col gap-1 hover:border-blue-300 transition-colors cursor-pointer"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-700">{chat.customer} ({chat.block})</span>
                          <span className="text-[10px] text-slate-400 font-bold">{chat.time}</span>
                        </div>
                        <p className="text-xs font-medium text-slate-500 mt-1 italic">
                          "{chat.msg}"
                        </p>
                        <button 
                          className="mt-2 text-[10px] font-bold text-blue-600 hover:underline flex justify-end gap-1 items-center self-end"
                        >
                          Balas Chat
                          <ChevronRight className="w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : selectedChatUser === customerName ? (
                  // ACTIVE CUSTOMER LIVE CHAT WINDOW INNER DYNAMIC
                  <div className="flex flex-col h-full justify-between">
                    <div className="flex-grow overflow-y-auto space-y-3 p-2 bg-slate-50 rounded-2xl border border-slate-100 max-h-[290px]">
                      {chatMessages.map(msg => {
                        const isAdminMsg = msg.sender === 'admin';
                        return (
                          <div 
                            key={msg.id} 
                            className={`flex flex-col max-w-[80%] ${isAdminMsg ? 'self-end ml-auto items-end' : 'self-start mr-auto items-start'}`}
                          >
                            <span className="text-[9px] text-slate-400 font-black mb-1">
                              {isAdminMsg ? 'Anda (Admin)' : customerName}
                            </span>
                            <div className={`p-2.5 rounded-xl text-xs font-medium ${
                              isAdminMsg 
                                ? 'bg-[#ff2d88] text-white rounded-tr-none' 
                                : 'bg-white text-slate-800 border border-slate-150 rounded-tl-none'
                            }`}>
                              {msg.text}

                              {/* Show proof image if sent */}
                              {msg.image && (
                                <div className="mt-2 rounded-lg bg-slate-100 border p-1 max-w-[150px]">
                                  <img 
                                    src={msg.image} 
                                    alt={msg.fileName} 
                                    className="w-full h-auto object-cover rounded"
                                    referrerPolicy="no-referrer"
                                  />
                                  <span className="text-[8px] font-black text-slate-500 mt-1 block truncate">
                                    {msg.fileName}
                                  </span>
                                </div>
                              )}
                            </div>
                            <span className="text-[8px] text-slate-400 font-bold mt-1">
                              {msg.timestamp}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* REPLY INPUT FIELD */}
                    <div className="pt-3 border-t border-slate-100 mt-3 flex-shrink-0 flex gap-2 animate-fadeIn">
                      <input 
                        type="text" 
                        value={adminReplyText}
                        onChange={(e) => setAdminReplyText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (!adminReplyText.trim()) return;
                            onAdminReplyChat(adminReplyText);
                            setAdminReplyText('');
                          }
                        }}
                        placeholder={`Tulis balasan koordinasi untuk warga ${customerName}...`}
                        className="flex-grow p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:border-[#ff2d88]/50 outline-none"
                      />
                      <button 
                        onClick={() => {
                          if (!adminReplyText.trim()) return;
                          onAdminReplyChat(adminReplyText);
                          setAdminReplyText('');
                        }}
                        className="p-2.5 bg-[#ff2d88] text-white rounded-xl shadow-sm hover:bg-[#e05e00] flex items-center justify-center font-bold"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  // SIMULATED STATIC CHAT LOG WINDOW FOR Rudi, Ani, or Dewi
                  <div className="flex flex-col h-full justify-between">
                    <div className="flex-grow overflow-y-auto space-y-3 p-2 bg-slate-50 rounded-2xl border border-slate-100 max-h-[290px]">
                      <div className="flex flex-col max-w-[80%] self-start mr-auto items-start">
                        <span className="text-[9px] text-slate-400 font-black mb-1">{selectedChatUser}</span>
                        <div className="p-2.5 rounded-xl text-xs font-medium bg-white text-slate-800 border border-slate-150 rounded-tl-none">
                          {supportConversations.find(c => c.customer === selectedChatUser)?.msg || "Mas, tolong diproses ya."}
                        </div>
                        <span className="text-[8px] text-slate-400 font-bold mt-1">
                          {supportConversations.find(c => c.customer === selectedChatUser)?.time}
                        </span>
                      </div>
                    </div>

                    {/* MOCK REPLY CHAT */}
                    <div className="pt-3 border-t border-slate-100 mt-3 flex-shrink-0 flex gap-2">
                      <input 
                        type="text" 
                        placeholder={`Tulis pesan koordinasi untuk ${selectedChatUser}...`}
                        className="flex-grow p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            alert(`Simulasi Balasan Berhasil Terkirim ke ${selectedChatUser}`);
                            setSelectedChatUser(null);
                          }
                        }}
                      />
                      <button 
                        onClick={() => {
                          alert(`Simulasi Balasan Berhasil Terkirim ke ${selectedChatUser}`);
                          setSelectedChatUser(null);
                        }}
                        className="p-2.5 bg-[#ff2d88] text-white rounded-xl shadow-sm hover:bg-[#e05e00] flex items-center justify-center font-bold"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* In-app Confirmation Modal (replaces native window.confirm blocked in iFrames) */}
      <AnimatePresence>
        {confirmDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              className="bg-white rounded-3xl shadow-2xl border border-pink-100 w-full max-w-sm p-6 space-y-5"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800">{confirmDialog.title}</h3>
                  <p className="text-xs font-semibold text-slate-500 mt-1 leading-relaxed">
                    {confirmDialog.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
                >
                  {confirmDialog.confirmLabel}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Barcode Scanner Modal for Add / Edit Product */}
      <BarcodeScannerModal
        isOpen={productBarcodeScannerTarget !== null}
        onClose={() => setProductBarcodeScannerTarget(null)}
        onScan={(code) => {
          if (productBarcodeScannerTarget === 'new') {
            setNewProdBarcode(code);
          } else if (productBarcodeScannerTarget === 'edit') {
            setEditingBarcode(code);
          }
        }}
        continuous={false}
        title="Scan Barcode Produk"
        subtitle="Arahkan kamera ke barcode kemasan untuk mengisi kode produk otomatis"
      />

    </motion.div>
  );
}
