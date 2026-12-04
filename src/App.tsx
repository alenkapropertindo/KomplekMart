import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ScreenType, Product, CartItem, Order, UserProfile, ChatMessage, Resident } from './types';
import { getFlashSaleSchedule } from './utils/flashSale';
import { supabase } from './lib/supabase';
import { logoutAccount, updateProfileInDb, normalizePhone, restoreAuthSession } from './lib/auth';
import {
  loadCachedProducts,
  saveCachedProducts,
  loadCachedOrders,
  saveCachedOrders,
  loadCachedResidents,
  saveCachedResidents,
  getPosSyncQueue,
  setPosSyncQueue,
  enqueuePosSync,
  getBarcodeSyncQueue,
  setBarcodeSyncQueue,
  enqueueBarcodeSync,
} from './lib/offlinePos';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MapPin, 
  Bell, 
  Home as HomeIcon, 
  ShoppingCart, 
  User as UserIcon, 
  Sliders, 
  X,
  MessageSquare,
  ShieldCheck,
  Zap,
  RefreshCw,
  LogOut,
  LogIn
} from 'lucide-react';

import LoginScreen from './components/LoginScreen';
import CustomerHome from './components/CustomerHome';
import ProductDetail from './components/ProductDetail';
import CartScreen from './components/CartScreen';
import CheckoutScreen from './components/CheckoutScreen';
import ReceiptScreen from './components/ReceiptScreen';
import AccountScreen from './components/AccountScreen';
import AdminDashboard from './components/AdminDashboard';
import FloatingChat from './components/FloatingChat';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  // Authentication & Screen navigation
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [screen, setScreen] = useState<ScreenType>(ScreenType.HOME);
  const [isAdmin, setIsAdmin] = useState(false); // Switcher state between Client Storefront & Admin Dashboard (manager role only)
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);

  const isManager = user?.role === 'manager';

  useEffect(() => {
    let active = true;
    restoreAuthSession()
      .then((restored) => {
        if (active && restored) {
          setUser(restored);
        }
      })
      .finally(() => {
        if (active) setIsRestoringSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Enforce manager-only access to Admin Dashboard
  useEffect(() => {
    if (isAdmin && !isManager) {
      setIsAdmin(false);
    }
  }, [isAdmin, isManager]);

  // Dynamic lists (seeded immediately from local offline cache so POS works without internet)
  const [products, setProducts] = useState<Product[]>(() => loadCachedProducts());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>(() => loadCachedOrders());
  const [residents, setResidents] = useState<Resident[]>(() => loadCachedResidents());
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Offline POS Sync state
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(
    () => getPosSyncQueue().length + getBarcodeSyncQueue().length
  );
  const [isSyncingOfflineQueue, setIsSyncingOfflineQueue] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const syncLockRef = useRef(false);

  const recomputePendingSyncCount = useCallback(() => {
    setPendingSyncCount(getPosSyncQueue().length + getBarcodeSyncQueue().length);
  }, []);

  // Keep local caches updated whenever data changes
  useEffect(() => {
    if (products.length > 0) saveCachedProducts(products);
  }, [products]);

  useEffect(() => {
    if (orders.length > 0) saveCachedOrders(orders);
  }, [orders]);

  useEffect(() => {
    if (residents.length > 0) saveCachedResidents(residents);
  }, [residents]);

  const refreshResidents = async () => {
    try {
      const { data: resData, error: resErr } = await supabase.from('residents').select('*');
      if (!resErr && resData) {
        const mapped = resData.map((r: any) => ({
          id: r.id,
          name: r.name,
          block: r.block,
          phone: r.phone,
          totalSpent: Number(r.total_spent || 0),
          transactions: Number(r.transactions || 0),
          status: r.status || 'Aktif'
        }));
        setResidents(mapped);
        saveCachedResidents(mapped);
      }
    } catch (err) {
      console.error('Supabase residents refresh error:', err);
    }
  };

  const refreshOrders = async () => {
    try {
      let { data: ordData, error: ordErr } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (ordErr) {
        const fallbackRes = await supabase.from('orders').select('*');
        ordData = fallbackRes.data;
        ordErr = fallbackRes.error;
      }

      if (!ordErr && ordData) {
        const remoteOrders: Order[] = ordData.map((o: any) => ({
          id: o.id,
          customerName: o.customer_name,
          items: o.items,
          subtotal: Number(o.subtotal),
          deliveryFee: Number(o.delivery_fee),
          total: Number(o.total),
          status: o.status,
          statusDescription: o.status_description,
          date: o.date,
          address: o.address,
          phone: o.phone,
          paymentMethod: o.payment_method,
          createdAt: o.created_at
        }));
        const remoteIds = new Set(remoteOrders.map(o => o.id));
        const pendingOrders = getPosSyncQueue()
          .map(q => q.order)
          .filter(o => !remoteIds.has(o.id));
        const merged = [...pendingOrders, ...remoteOrders];
        setOrders(merged);
        saveCachedOrders(merged);
      }
    } catch (err) {
      console.error('Supabase orders refresh error:', err);
    }
  };

  const syncOfflineQueueNow = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (syncLockRef.current) return;

    const initialPosQueue = getPosSyncQueue();
    const initialBarcodeQueue = getBarcodeSyncQueue();
    if (initialPosQueue.length === 0 && initialBarcodeQueue.length === 0) {
      recomputePendingSyncCount();
      return;
    }

    syncLockRef.current = true;
    setIsSyncingOfflineQueue(true);
    let uploadedCount = 0;

    try {
      // 1. Sync pending barcode assignments
      if (initialBarcodeQueue.length > 0) {
        const remainingBarcodes = [...initialBarcodeQueue];
        for (const bItem of initialBarcodeQueue) {
          try {
            const { error } = await supabase
              .from('products')
              .update({ barcode: bItem.barcode })
              .eq('id', bItem.productId);
            if (!error) {
              const idx = remainingBarcodes.findIndex(x => x.productId === bItem.productId);
              if (idx !== -1) remainingBarcodes.splice(idx, 1);
              setBarcodeSyncQueue(remainingBarcodes);
            }
          } catch {
            // keep in queue on network error
          }
        }
      }

      // 2. Sync pending POS transactions
      if (initialPosQueue.length > 0) {
        const remainingOrders = [...initialPosQueue];
        for (const item of initialPosQueue) {
          try {
            const { error: insertErr } = await supabase.from('orders').insert({
              id: item.order.id,
              customer_name: item.order.customerName,
              items: item.order.items,
              subtotal: item.order.subtotal,
              delivery_fee: item.order.deliveryFee,
              total: item.order.total,
              status: item.order.status,
              status_description: item.order.statusDescription,
              date: item.order.date,
              address: item.order.address,
              phone: item.order.phone,
              payment_method: item.order.paymentMethod
            });

            if (insertErr && insertErr.code !== '23505') {
              continue;
            }

            // Apply stock deductions safely relative to DB stock
            for (const adj of item.stockAdjustments) {
              try {
                const { data: prodRow } = await supabase
                  .from('products')
                  .select('left_stock')
                  .eq('id', adj.productId)
                  .maybeSingle();
                if (prodRow) {
                  const nextStock = Math.max(0, Number(prodRow.left_stock ?? 0) - adj.soldQty);
                  await supabase.from('products').update({ left_stock: nextStock }).eq('id', adj.productId);
                }
              } catch {
                // ignore individual stock sync error
              }
            }

            // Apply resident spend update if present
            if (item.residentUpdate) {
              try {
                const normalizedPhone = normalizePhone(item.residentUpdate.phone);
                if (normalizedPhone.length >= 8) {
                  const residentId = 'res_' + normalizedPhone;
                  const { data: existingRes } = await supabase
                    .from('residents')
                    .select('*')
                    .eq('phone', normalizedPhone)
                    .maybeSingle();

                  if (existingRes) {
                    await supabase
                      .from('residents')
                      .update({
                        total_spent: Number(existingRes.total_spent || 0) + item.residentUpdate.spentDelta,
                        transactions: Number(existingRes.transactions || 0) + 1,
                        name: item.residentUpdate.customerName
                      })
                      .eq('id', existingRes.id);
                  } else {
                    await supabase.from('residents').insert({
                      id: residentId,
                      name: item.residentUpdate.customerName,
                      block: 'Pelanggan Toko (POS)',
                      phone: normalizedPhone,
                      total_spent: item.residentUpdate.spentDelta,
                      transactions: 1,
                      status: 'Aktif'
                    });
                  }
                }
              } catch {
                // ignore resident sync error
              }
            }

            // Remove synced item immediately
            const idx = remainingOrders.findIndex(x => x.id === item.id);
            if (idx !== -1) {
              remainingOrders.splice(idx, 1);
              setPosSyncQueue(remainingOrders);
              uploadedCount += 1;
            }
          } catch {
            // network still unstable; keep remaining items in queue
          }
        }
      }

      if (uploadedCount > 0) {
        await refreshOrders();
        await refreshResidents();
        setLastSyncMessage(`${uploadedCount} transaksi kasir offline berhasil di-upload ke database!`);
        setTimeout(() => setLastSyncMessage(null), 5000);
      }
    } finally {
      recomputePendingSyncCount();
      setIsSyncingOfflineQueue(false);
      syncLockRef.current = false;
    }
  }, [recomputePendingSyncCount]);

  // Load data from Supabase on mount (falling back to local cache when offline)
  useEffect(() => {
    async function fetchData() {
      try {
        const { data: prodData, error: prodErr } = await supabase.from('products').select('*');
        if (!prodErr && prodData && prodData.length > 0) {
          const pendingBarcodes = new Map(
            getBarcodeSyncQueue().map(b => [b.productId, b.barcode])
          );
          const pendingStockDeltas = new Map<string, number>();
          getPosSyncQueue().forEach(q => {
            q.stockAdjustments.forEach(adj => {
              pendingStockDeltas.set(adj.productId, (pendingStockDeltas.get(adj.productId) || 0) + adj.soldQty);
            });
          });

          const mappedProducts: Product[] = prodData.map((p: any) => {
            const pendingDelta = pendingStockDeltas.get(p.id) || 0;
            return {
              id: p.id,
              name: p.name,
              price: Number(p.price),
              costPrice: p.cost_price !== null && p.cost_price !== undefined ? Number(p.cost_price) : 0,
              category: p.category,
              image: p.image,
              unit: p.unit,
              rating: p.rating || '5.0',
              description: p.description,
              left: Math.max(0, (p.left_stock ?? 10) - pendingDelta),
              isFlashSale: p.is_flash_sale ?? false,
              originalPrice: p.original_price ? Number(p.original_price) : undefined,
              isFastDelivery: p.is_fast_delivery ?? false,
              barcode: pendingBarcodes.get(p.id) ?? (p.barcode || '')
            };
          });
          setProducts(mappedProducts);
          saveCachedProducts(mappedProducts);
        }

        await refreshOrders();
        await refreshResidents();
        await syncOfflineQueueNow();
      } catch (err) {
        console.error('Supabase connection error (using offline cache):', err);
      }
    }
    fetchData();
  }, [syncOfflineQueueNow]);

  // Auto-sync offline POS transactions whenever internet reconnects
  useEffect(() => {
    const handleOnline = () => {
      syncOfflineQueueNow();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncOfflineQueueNow]);

  // Poll orders periodically when logged in so role notifications stay in sync
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        refreshOrders();
        syncOfflineQueueNow();
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [user?.id, user?.role, syncOfflineQueueNow]);


  // Core Dynamic Chat State representation (Synchronized globally)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { 
      id: 'msg_init', 
      sender: 'admin', 
      text: 'Halo! Selamat datang di Hub Sembako KomplekMart. Ada yang bisa kami bantu hari ini? Kakak bisa tanya status pengantaran kurir atau gampang upload bukti transfer di sini! 😊', 
      timestamp: '10:00 AM' 
    }
  ]);

  const handleCustomerSendMessage = (text: string, image?: string, fileName?: string) => {
    setChatMessages(prev => [
      ...prev,
      {
        id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        sender: 'customer',
        text,
        timestamp: new Date().toLocaleTimeString('id-US', { hour: '2-digit', minute: '2-digit' }),
        image,
        fileName
      }
    ]);
  };

  const handleAdminReplyChatMessage = (text: string) => {
    setChatMessages(prev => [
      ...prev,
      {
        id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        sender: 'admin',
        text,
        timestamp: new Date().toLocaleTimeString('id-US', { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  // Role-scoped notifications derived from orders
  const [showNotifications, setShowNotifications] = useState(false);
  const [dismissedNotificationKeys, setDismissedNotificationKeys] = useState<string[]>([]);

  const notifStorageKey = user
    ? `komplekmart_dismissed_notifs_${user.role}_${normalizePhone(user.phone)}`
    : null;

  useEffect(() => {
    if (!notifStorageKey) {
      setDismissedNotificationKeys([]);
      return;
    }
    try {
      const saved = localStorage.getItem(notifStorageKey);
      setDismissedNotificationKeys(saved ? JSON.parse(saved) : []);
    } catch {
      setDismissedNotificationKeys([]);
    }
  }, [notifStorageKey]);

  const visibleNotifications = useMemo(() => {
    if (!user) return [];

    if (user.role === 'manager') {
      // Manager ONLY receives notifications for incoming customer orders (status === 'Diproses')
      return orders
        .filter((ord) => ord.status === 'Diproses')
        .map((ord) => ({
          id: `mgr_new_${ord.id}`,
          title: 'Pesanan Baru Masuk!',
          body: `Pesanan #${ord.id} dari ${ord.customerName} (${ord.address}) menunggu diproses.`,
          time: ord.time || ord.date || 'Baru saja'
        }))
        .filter((n) => !dismissedNotificationKeys.includes(n.id));
    }

    // Customer ONLY receives notifications when their order status is changed to 'Diantar'
    // No notifications when 'Diproses' or after status becomes 'Selesai'
    const normalizedUserPhone = normalizePhone(user.phone);
    const normalizedUserName = user.name.trim().toLowerCase();

    return orders
      .filter((ord) => {
        const matchesCustomer =
          (normalizedUserPhone && normalizePhone(ord.phone) === normalizedUserPhone) ||
          (normalizedUserName && ord.customerName.trim().toLowerCase() === normalizedUserName);
        return matchesCustomer && ord.status === 'Diantar';
      })
      .map((ord) => ({
        id: `cust_diantar_${ord.id}`,
        title: 'Kurir Sedang Mengantar',
        body: `Pesanan #${ord.id} Anda sedang dalam perjalanan diantar oleh kurir.`,
        time: ord.time || ord.date || 'Baru saja'
      }))
      .filter((n) => !dismissedNotificationKeys.includes(n.id));
  }, [user, orders, dismissedNotificationKeys]);

  // Flash Sale Friday 08:00 - 20:00 WIB Schedule & Simulation State
  const [overrideFlashSaleSimulation, setOverrideFlashSaleSimulation] = useState(false);
  const [remindedProductIds, setRemindedProductIds] = useState<string[]>([]);
  const [flashSaleToast, setFlashSaleToast] = useState<{ message: string; type: 'warning' | 'success' } | null>(null);

  const flashSaleSchedule = getFlashSaleSchedule(overrideFlashSaleSimulation);
  const isFlashSaleActive = flashSaleSchedule.isActive;

  useEffect(() => {
    if (!flashSaleToast) return;
    const timer = setTimeout(() => {
      setFlashSaleToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [flashSaleToast]);

  const handleToggleReminder = (productId: string, productName?: string) => {
    setRemindedProductIds(prev => {
      const exists = prev.includes(productId);
      if (exists) {
        setFlashSaleToast({
          message: `Pengingat untuk ${productName || 'produk'} dinonaktifkan.`,
          type: 'warning'
        });
        return prev.filter(id => id !== productId);
      } else {
        setFlashSaleToast({
          message: `Pengingat aktif! Kami akan mengingatkan Anda saat Flash Sale ${productName ? '"' + productName + '"' : ''} dimulai hari Jumat pukul 08:00 WIB.`,
          type: 'success'
        });
        return [...prev, productId];
      }
    });
  };

  const handleBlockedFlashSaleAdd = () => {
    setFlashSaleToast({
      message: 'Penawaran terbatas Flash Sale dimulai pada Jumat 8:00 AM (08:00 - 20:00 WIB). Sebelum itu produk belum bisa ditambahkan ke keranjang.',
      type: 'warning'
    });
  };

  // Cart operations
  const handleAddToCart = (product: Product, quantity = 1) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { id: 'c_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9), product, quantity }];
    });
  };

  const handleUpdateCartQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveCartItem(id);
      return;
    }
    setCart(prev => prev.map(item => item.id === id ? { ...item, quantity } : item));
  };

  const handleRemoveCartItem = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  // Switch viewing product details
  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setScreen(ScreenType.PRODUCT_DETAIL);
  };

  // Place order from Checkout screen
  const handlePlaceOrder = async (details: {
    orderId?: string;
    address: string;
    recipientName: string;
    phone: string;
    paymentMethod: string;
    deliveryFee: number;
  }) => {
    const subtotal = cart.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
    const orderTotal = subtotal + details.deliveryFee;

    const newOrder: Order = {
      id: details.orderId || ('KM-' + Math.floor(100000 + Math.random() * 900000)),
      customerName: details.recipientName,
      items: cart.map(item => ({
        productName: item.product.name,
        quantity: item.quantity,
        price: item.product.price,
        costPrice: item.product.costPrice ?? 0,
        image: item.product.image
      })),
      subtotal,
      deliveryFee: details.deliveryFee,
      total: orderTotal,
      status: 'Diproses',
      statusDescription: 'Pesanan sedang disiapkan',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      address: details.address,
      phone: details.phone,
      paymentMethod: details.paymentMethod,
      time: new Date().toLocaleTimeString('id-US', { hour: '2-digit', minute: '2-digit' }),
      createdAt: new Date().toISOString()
    };

    try {
      await supabase.from('orders').insert({
        id: newOrder.id,
        customer_name: newOrder.customerName,
        items: newOrder.items,
        subtotal: newOrder.subtotal,
        delivery_fee: newOrder.deliveryFee,
        total: newOrder.total,
        status: newOrder.status,
        status_description: newOrder.statusDescription,
        date: newOrder.date,
        address: newOrder.address,
        phone: newOrder.phone,
        payment_method: newOrder.paymentMethod
      });
    } catch (e) {
      console.error('Supabase error placing order:', e);
    }

    try {
      const normalizedPhone = normalizePhone(details.phone);
      const residentId = 'res_' + normalizedPhone;
      const { data: existingRes } = await supabase.from('residents').select('*').eq('phone', normalizedPhone).maybeSingle();
      
      if (existingRes) {
        await supabase.from('residents').update({
          total_spent: Number(existingRes.total_spent || 0) + orderTotal,
          transactions: Number(existingRes.transactions || 0) + 1,
          name: details.recipientName,
          block: details.address
        }).eq('id', existingRes.id);
      } else {
        await supabase.from('residents').insert({
          id: residentId,
          name: details.recipientName,
          block: details.address,
          phone: normalizedPhone,
          total_spent: orderTotal,
          transactions: 1,
          status: 'Aktif'
        });
      }
      await refreshResidents();
    } catch (e) {
      console.error('Supabase error saving resident:', e);
    }

    setOrders(prev => [newOrder, ...prev]);
    setActiveOrder(newOrder);
    setCart([]); // Clear cart
    setScreen(ScreenType.RECEIPT);
  };

  // Manager admin actions
  const handleUpdateOrderStatus = async (orderId: string, nextStatus: 'Diproses' | 'Diantar' | 'Selesai') => {
    let desc = '';
    if (nextStatus === 'Diproses') desc = 'Pesanan sedang disiapkan';
    else if (nextStatus === 'Diantar') desc = 'Driver sedang menuju lokasi';
    else desc = 'Pesanan telah selesai diterima';

    try {
      await supabase.from('orders').update({
        status: nextStatus,
        status_description: desc
      }).eq('id', orderId);
    } catch (e) {
      console.error('Supabase error updating order status:', e);
    }

    setOrders(prev => prev.map(ord => 
      ord.id === orderId 
        ? { ...ord, status: nextStatus, statusDescription: desc }
        : ord
    ));

    if (activeOrder && activeOrder.id === orderId) {
      setActiveOrder(prev => prev ? { ...prev, status: nextStatus, statusDescription: desc } : null);
    }
  };

  const handleAddNewProductFromFile = async (newProduct: Product) => {
    try {
      const payload = {
        id: newProduct.id,
        name: newProduct.name,
        price: newProduct.price,
        cost_price: newProduct.costPrice ?? 0,
        category: newProduct.category,
        image: newProduct.image,
        unit: newProduct.unit,
        rating: newProduct.rating,
        description: newProduct.description,
        left_stock: newProduct.left || 10,
        is_flash_sale: newProduct.isFlashSale || false,
        original_price: newProduct.originalPrice,
        barcode: newProduct.barcode || ''
      };
      const { error } = await supabase.from('products').insert(payload);
      if (error) {
        const { cost_price: _ignoredCost, barcode: _ignoredBarcode, ...fallbackPayload } = payload;
        await supabase.from('products').insert(fallbackPayload);
      }
      setProducts(prev => [newProduct, ...prev]);
    } catch (e) {
      console.error('Supabase error adding product:', e);
    }
    alert(`Produk Baru "${newProduct.name}" Berhasil ditambahkan ke katalog Toko!`);
  };

  const handleDeleteProduct = async (productId: string) => {
    setProducts(prev => prev.filter(p => p.id !== productId));
    setCart(prev => prev.filter(c => c.product.id !== productId));
    try {
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) {
        console.error('Supabase error deleting product:', error);
      }
    } catch (e) {
      console.error('Supabase error deleting product:', e);
    }
  };

  const handleUpdateProductStock = async (productId: string, newStock: number) => {
    const val = Math.max(0, newStock);
    try {
      await supabase.from('products').update({ left_stock: val }).eq('id', productId);
    } catch (e) {
      console.error('Supabase error updating stock:', e);
    }
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, left: val } : p));
  };

  const handleUpdateProductPrice = async (productId: string, newPrice: number) => {
    const val = Math.max(0, newPrice);
    
    setProducts(prev => prev.map(p => {
      if (p.id !== productId) return p;
      if (p.originalPrice !== undefined) {
        return { ...p, originalPrice: val };
      } else {
        return { ...p, price: val };
      }
    }));

    try {
      const p = products.find(prod => prod.id === productId);
      if (p && p.originalPrice !== undefined) {
        await supabase.from('products').update({ original_price: val }).eq('id', productId);
      } else {
        await supabase.from('products').update({ price: val }).eq('id', productId);
      }
    } catch (e) {
      console.error('Supabase error updating price:', e);
    }
  };

  const handleUpdateProductCostPrice = async (productId: string, newCostPrice: number) => {
    const val = Math.max(0, newCostPrice);
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, costPrice: val } : p));
    try {
      await supabase.from('products').update({ cost_price: val }).eq('id', productId);
    } catch (e) {
      console.error('Supabase error updating cost price:', e);
    }
  };

  const handleUpdateProductBarcode = async (productId: string, newBarcode: string) => {
    const clean = newBarcode.trim();
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, barcode: clean } : p));

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueBarcodeSync({ productId, barcode: clean });
      recomputePendingSyncCount();
      return;
    }

    try {
      const { error } = await supabase.from('products').update({ barcode: clean }).eq('id', productId);
      if (error) {
        enqueueBarcodeSync({ productId, barcode: clean });
        recomputePendingSyncCount();
      }
    } catch (e) {
      console.error('Supabase error updating barcode (queued offline):', e);
      enqueueBarcodeSync({ productId, barcode: clean });
      recomputePendingSyncCount();
    }
  };

  const handleCompletePosOrder = async (posData: {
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
  }): Promise<{ order: Order; synced: boolean } | null> => {
    const subtotal = posData.items.reduce((sum, it) => sum + Number(it.price) * Number(it.quantity), 0);
    const newOrder: Order = {
      id: 'POS-' + Math.floor(100000 + Math.random() * 900000),
      customerName: posData.customerName || 'Pelanggan Toko',
      items: posData.items.map(it => ({
        productName: it.productName,
        quantity: it.quantity,
        price: it.price,
        costPrice: it.costPrice,
        image: it.image
      })),
      subtotal,
      deliveryFee: 0,
      total: subtotal,
      status: 'Selesai',
      statusDescription: 'Transaksi langsung di Kasir POS',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      address: 'Beli Langsung di Toko (POS)',
      phone: posData.phone || '-',
      paymentMethod: posData.paymentMethod,
      time: new Date().toLocaleTimeString('id-US', { hour: '2-digit', minute: '2-digit' }),
      createdAt: new Date().toISOString()
    };

    const qtyByProductId = new Map<string, number>();
    posData.items.forEach(it => {
      qtyByProductId.set(it.productId, (qtyByProductId.get(it.productId) || 0) + it.quantity);
    });

    const stockAdjustments = Array.from(qtyByProductId.entries()).map(([productId, soldQty]) => ({
      productId,
      soldQty
    }));

    // Update local stock and orders immediately so UI & offline cache stay responsive
    setProducts(prev =>
      prev.map(p => {
        const soldQty = qtyByProductId.get(p.id);
        if (!soldQty) return p;
        return { ...p, left: Math.max(0, (p.left ?? 0) - soldQty) };
      })
    );
    setOrders(prev => [newOrder, ...prev]);

    const residentUpdate =
      posData.phone && posData.phone !== '-' && normalizePhone(posData.phone).length >= 8
        ? {
            phone: posData.phone,
            customerName: newOrder.customerName,
            spentDelta: subtotal
          }
        : undefined;

    const queueFallback = () => {
      enqueuePosSync({
        id: newOrder.id,
        order: newOrder,
        stockAdjustments,
        residentUpdate,
        createdAt: new Date().toISOString()
      });
      recomputePendingSyncCount();
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      queueFallback();
      return { order: newOrder, synced: false };
    }

    try {
      const { error: insertErr } = await supabase.from('orders').insert({
        id: newOrder.id,
        customer_name: newOrder.customerName,
        items: newOrder.items,
        subtotal: newOrder.subtotal,
        delivery_fee: newOrder.deliveryFee,
        total: newOrder.total,
        status: newOrder.status,
        status_description: newOrder.statusDescription,
        date: newOrder.date,
        address: newOrder.address,
        phone: newOrder.phone,
        payment_method: newOrder.paymentMethod
      });

      if (insertErr && insertErr.code !== '23505') {
        throw insertErr;
      }

      for (const adj of stockAdjustments) {
        const targetProd = products.find(p => p.id === adj.productId);
        if (targetProd) {
          const nextStock = Math.max(0, (targetProd.left ?? 0) - adj.soldQty);
          await supabase.from('products').update({ left_stock: nextStock }).eq('id', adj.productId);
        }
      }

      if (residentUpdate) {
        const normalizedPhone = normalizePhone(residentUpdate.phone);
        const residentId = 'res_' + normalizedPhone;
        const { data: existingRes } = await supabase
          .from('residents')
          .select('*')
          .eq('phone', normalizedPhone)
          .maybeSingle();

        if (existingRes) {
          await supabase
            .from('residents')
            .update({
              total_spent: Number(existingRes.total_spent || 0) + subtotal,
              transactions: Number(existingRes.transactions || 0) + 1,
              name: newOrder.customerName
            })
            .eq('id', existingRes.id);
        } else {
          await supabase.from('residents').insert({
            id: residentId,
            name: newOrder.customerName,
            block: 'Pelanggan Toko (POS)',
            phone: normalizedPhone,
            total_spent: subtotal,
            transactions: 1,
            status: 'Aktif'
          });
        }
        await refreshResidents();
      }

      return { order: newOrder, synced: true };
    } catch (e) {
      console.error('Supabase error saving POS order (queued offline):', e);
      queueFallback();
      return { order: newOrder, synced: false };
    }
  };


  const handleUpdateProductFlashSale = async (productId: string, isFlashSale: boolean, flashSalePrice?: number) => {
    let updatedPrice = 0;
    let origPrice: number | undefined = undefined;

    setProducts(prev => prev.map(p => {
      if (p.id !== productId) return p;
      if (isFlashSale) {
        origPrice = p.originalPrice || p.price;
        updatedPrice = (flashSalePrice !== undefined && !isNaN(flashSalePrice) && flashSalePrice > 0) ? flashSalePrice : p.price;
        return {
          ...p,
          isFlashSale: true,
          originalPrice: origPrice,
          price: updatedPrice
        };
      } else {
        updatedPrice = p.originalPrice || p.price;
        return {
          ...p,
          isFlashSale: false,
          price: updatedPrice,
          originalPrice: undefined
        };
      }
    }));

    try {
      const currentProduct = products.find(p => p.id === productId);
      const finalPrice = isFlashSale 
        ? ((flashSalePrice !== undefined && !isNaN(flashSalePrice) && flashSalePrice > 0) ? flashSalePrice : (currentProduct?.price || currentProduct?.originalPrice || 1000))
        : (currentProduct?.originalPrice || currentProduct?.price || 1000);

      const dbUpdate: any = { is_flash_sale: isFlashSale, price: finalPrice };
      if (isFlashSale && currentProduct) {
        dbUpdate.original_price = currentProduct.originalPrice || currentProduct.price;
      } else {
        dbUpdate.original_price = null;
      }

      await supabase.from('products').update(dbUpdate).eq('id', productId);
    } catch (e) {
      console.error('Supabase error updating flash sale:', e);
    }
  };

  const handleUpdateProductFastDelivery = async (productId: string, isFastDelivery: boolean) => {
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, isFastDelivery } : p));
    try {
      await supabase.from('products').update({ is_fast_delivery: isFastDelivery }).eq('id', productId);
    } catch (e) {
      console.error('Supabase error updating fast delivery:', e);
    }
  };
  const handleUpdateOrderItemPrice = async (orderId: string, itemIndex: number, newPrice: number) => {
    const cleanPrice = Math.max(0, newPrice);
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder) return;

    const updatedItems = targetOrder.items.map((it, idx) =>
      idx === itemIndex ? { ...it, price: cleanPrice } : it
    );
    const newSubtotal = updatedItems.reduce((sum, it) => sum + Number(it.price) * Number(it.quantity), 0);
    const newTotal = newSubtotal + Number(targetOrder.deliveryFee || 0);
    const oldTotal = Number(targetOrder.total || 0);

    setOrders(prev =>
      prev.map(ord =>
        ord.id === orderId
          ? { ...ord, items: updatedItems, subtotal: newSubtotal, total: newTotal }
          : ord
      )
    );

    if (activeOrder && activeOrder.id === orderId) {
      setActiveOrder(prev =>
        prev ? { ...prev, items: updatedItems, subtotal: newSubtotal, total: newTotal } : null
      );
    }

    try {
      await supabase
        .from('orders')
        .update({
          items: updatedItems,
          subtotal: newSubtotal,
          total: newTotal
        })
        .eq('id', orderId);

      const diff = newTotal - oldTotal;
      if (diff !== 0 && targetOrder.phone) {
        const normalizedPhone = normalizePhone(targetOrder.phone);
        const { data: existingRes } = await supabase
          .from('residents')
          .select('*')
          .eq('phone', normalizedPhone)
          .maybeSingle();
        if (existingRes) {
          await supabase
            .from('residents')
            .update({
              total_spent: Math.max(0, Number(existingRes.total_spent || 0) + diff)
            })
            .eq('id', existingRes.id);
          await refreshResidents();
        }
      }
    } catch (e) {
      console.error('Supabase error updating order item price:', e);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await supabase.from('orders').delete().eq('id', orderId);
    } catch (e) {
      console.error('Supabase error deleting order:', e);
    }
    setOrders(prev => prev.filter(o => o.id !== orderId));
  };

  const handleTriggerReStock = (idx: number, newStock: number) => {
    // re-stock trigger callback
  };

  const handleLogoutFlow = async () => {
    await logoutAccount();
    setUser(null);
    setIsAdmin(false);
    setScreen(ScreenType.LOGIN);
    setCart([]);
  };

  const handleLoginSuccess = (profile: UserProfile) => {
    setUser(profile);
    setIsAdmin(false);
    setScreen(ScreenType.HOME);
    refreshResidents();
  };

  const handleUpdateUser = async (updated: UserProfile) => {
    setUser(updated);
    const { user: syncedUser } = await updateProfileInDb(updated);
    if (syncedUser) {
      setUser(syncedUser);
    }
    refreshResidents();
  };

  const handleNotificationsClear = () => {
    const currentKeys = visibleNotifications.map((n) => n.id);
    if (currentKeys.length === 0) return;
    setDismissedNotificationKeys((prev) => {
      const next = Array.from(new Set([...prev, ...currentKeys]));
      if (notifStorageKey) {
        try {
          localStorage.setItem(notifStorageKey, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  // Filter recommendations based on active product being viewed or choose defaults
  const getRecommendedProducts = () => {
    if (!selectedProduct) return [];
    return products.filter(p => p.id !== selectedProduct.id).slice(0, 2);
  };

  return (
    <div className="bg-[#f8f9ff] text-[#0b1c30] min-h-screen font-sans flex flex-col antialiased relative">
      
      {/* Global Flash Sale Toast Popup */}
      <AnimatePresence>
        {flashSaleToast && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-lg w-[92%] p-4 rounded-2xl shadow-2xl flex items-center gap-3 border text-xs font-bold ${
              flashSaleToast.type === 'success'
                ? 'bg-slate-900 text-white border-emerald-500/50'
                : 'bg-slate-900 text-white border-[#ff2d88]/60'
            }`}
          >
            <span className="text-base flex-shrink-0">
              {flashSaleToast.type === 'success' ? '🔔' : '⚠️'}
            </span>
            <p className="flex-grow leading-relaxed">{flashSaleToast.message}</p>
            <button
              onClick={() => setFlashSaleToast(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Dynamic Header Tool Bar display based on user role and logged in details */}
      {screen !== ScreenType.LOGIN && (
        <header className="fixed top-0 left-0 w-full z-40 bg-white/90 backdrop-blur-md border-b border-slate-100 flex justify-between items-center h-16 px-6 shadow-sm">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-pink-50 rounded-xl flex items-center justify-center text-[#ff2d88]">
              <MapPin className="w-5 h-5 stroke-[2.2]" />
            </div>
            {isAdmin && isManager ? (
              <div className="flex flex-col">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none mb-1">PANEL ADMIN</span>
                <span className="text-sm font-black text-[#ff2d88]">KomplekMart Admin</span>
              </div>
            ) : (
              <div className="flex flex-col">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none mb-1">
                  {user ? 'Kirim ke' : 'KomplekMart'}
                </span>
                <span className="text-xs font-black text-slate-800 tracking-tight block max-w-[160px] truncate">
                  {user ? user.address || 'Alamat belum diatur' : 'Belanja Sembako Komplek'}
                </span>
              </div>
            )}
          </div>

          {user ? (
            <div className="flex items-center gap-2.5 relative">
              <PWAInstallButton />
              {/* Notifications Trigger */}
              <button 
                onClick={() => setShowNotifications(true)}
                className="relative w-10 h-10 rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-center border border-slate-100 cursor-pointer text-slate-600"
              >
                <Bell className="w-5 h-5 stroke-[2]" />
                {visibleNotifications.length > 0 && (
                  <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-[#ff2d88] rounded-full animate-ping" />
                )}
              </button>

              {/* Profile Avatar Trigger which shows screen switcher directly for quick access */}
              <button 
                id="btn_account_menu_header"
                onClick={() => setShowAccountDropdown(!showAccountDropdown)}
                className="w-10 h-10 rounded-xl overflow-hidden border-2 border-[#ff6b05]/20 shadow-md cursor-pointer hover:border-[#ff2d88]/50 active:scale-95 transition-all outline-none"
              >
                <img 
                  src={isAdmin && isManager ? "https://lh3.googleusercontent.com/aida-public/AB6AXuDZI-JHFBIi-tGwHP75KlSKnP57JzXzrLtWnKgEURAb4LN-LyQHZisrV6HT9IerSVAWk6dfbTRBXVDz2IDFn3CYoaZSlCXdHq52r_f4sn0Jd96SK3i4AFzJYweuRyaG1IiW-I-MVS8g5L7SkgDuYGJ1a0-DIrJIvLvbadryV6pGfXnOELw37cEvvH-nq1oP1CMSGoL3gb8pMKUgdu0qo7CgSZdIbhSreFvtZlpcOzHTWjJEVPTh9b4MvJ3HsZYm6seeexCbPfWhkiYN" : user.avatar} 
                  alt="Profile Avatar"
                  className="w-full h-full object-cover"
                />
              </button>

              {/* Dropdown Menu Account */}
              {showAccountDropdown && (
                <>
                  {/* Click outside backdrop spacer */}
                  <div 
                    className="fixed inset-0 z-40 bg-zinc-900/10 cursor-default" 
                    onClick={() => setShowAccountDropdown(false)} 
                  />
                  
                  <div 
                    id="dropdown_account_menu" 
                    className="absolute right-0 top-12 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-4 z-50 flex flex-col gap-3 text-left animate-in fade-in slide-in-from-top-2 duration-150"
                  >
                    {/* Avatar & Name Header inside dropdown */}
                    <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100">
                      <div className="w-10 h-10 rounded-full overflow-hidden border border-[#ff2d88]/20 bg-slate-50 flex-shrink-0">
                        <img 
                          src={isAdmin && isManager ? "https://lh3.googleusercontent.com/aida-public/AB6AXuDZI-JHFBIi-tGwHP75KlSKnP57JzXzrLtWnKgEURAb4LN-LyQHZisrV6HT9IerSVAWk6dfbTRBXVDz2IDFn3CYoaZSlCXdHq52r_f4sn0Jd96SK3i4AFzJYweuRyaG1IiW-I-MVS8g5L7SkgDuYGJ1a0-DIrJIvLvbadryV6pGfXnOELw37cEvvH-nq1oP1CMSGoL3gb8pMKUgdu0qo7CgSZdIbhSreFvtZlpcOzHTWjJEVPTh9b4MvJ3HsZYm6seeexCbPfWhkiYN" : user.avatar} 
                          className="w-full h-full object-cover"
                          alt="Avatar User"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-800 truncate">
                          {isAdmin && isManager ? "Admin KomplekMart" : user.name}
                        </p>
                        <p className="text-[10px] font-bold text-slate-400 truncate">
                          {isAdmin && isManager ? "Sistem Pengelola Toko" : (user.address || user.phone)}
                        </p>
                      </div>
                    </div>

                    {/* Menu Options */}
                    <div className="flex flex-col text-xs font-bold text-slate-600 gap-1 divide-y divide-slate-50">
                      {/* Manager-only toggle between Admin and Customer Storefront */}
                      {isManager && (
                        <button
                          id="btn_dropdown_toggle_role"
                          onClick={() => {
                            setIsAdmin(!isAdmin);
                            setShowAccountDropdown(false);
                            if (isAdmin) {
                              setScreen(ScreenType.HOME);
                            }
                          }}
                          className="w-full py-2.5 px-3 flex items-center gap-2.5 hover:bg-pink-50 rounded-xl hover:text-[#ff2d88] active:scale-95 transition-all text-left cursor-pointer"
                        >
                          {isAdmin ? (
                            <>
                              <ShoppingCart className="w-4.5 h-4.5 text-[#ff2d88]" />
                              <span>🛒 Toko Pelanggan</span>
                            </>
                          ) : (
                            <>
                              <Sliders className="w-4.5 h-4.5 text-[#ff2d88]" />
                              <span>🔧 Dashboard Admin</span>
                            </>
                          )}
                        </button>
                      )}

                      {/* Customer Account Page option if we are in customer view */}
                      {!isAdmin && (
                        <button
                          onClick={() => {
                            setScreen(ScreenType.ACCOUNT);
                            setShowAccountDropdown(false);
                          }}
                          className="w-full py-2.5 px-3 flex items-center gap-2.5 hover:bg-slate-50 rounded-xl hover:text-slate-850 active:scale-95 transition-all text-left cursor-pointer pt-2"
                        >
                          <UserIcon className="w-4.5 h-4.5 text-slate-400" />
                          <span>👤 Buka Halaman Akun</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setShowAccountDropdown(false);
                          handleLogoutFlow();
                        }}
                        className="w-full py-2.5 px-3 flex items-center gap-2.5 hover:bg-rose-50 rounded-xl hover:text-rose-600 active:scale-95 transition-all text-left cursor-pointer pt-2"
                      >
                        <LogOut className="w-4.5 h-4.5 text-rose-550" />
                        <span>🚪 Keluar Akun</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : isRestoringSession ? (
            <div className="flex items-center gap-2">
              <PWAInstallButton />
              <div className="w-24 h-9 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <PWAInstallButton />
              <button
                onClick={() => setScreen(ScreenType.LOGIN)}
                className="px-4 py-2 bg-[#ff2d88] hover:bg-[#e05e00] text-white text-xs font-extrabold rounded-xl shadow-sm active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk / Daftar</span>
              </button>
            </div>
          )}
        </header>
      )}

      <OfflineIndicator />

      {/* Main Container Stage viewport */}
      <main className={`flex-grow px-6 ${screen !== ScreenType.LOGIN ? 'pt-24' : 'pt-6'}`}>
        <AnimatePresence mode="wait">
          {screen === ScreenType.LOGIN ? (
            <LoginScreen
              onLoginSuccess={handleLoginSuccess}
              onContinueAsGuest={() => setScreen(ScreenType.HOME)}
            />
          ) : !(isAdmin && isManager) ? (
            // CUSTOMER VIEW WORKFLOWS
            <>
              {screen === ScreenType.HOME && (
                <CustomerHome 
                  products={products}
                  cartCount={cart.length}
                  cart={cart}
                  onSelectProduct={handleSelectProduct}
                  onAddToCart={handleAddToCart}
                  onSwitchScreen={(sc) => setScreen(sc as any)}
                />
              )}

              {screen === ScreenType.PRODUCT_DETAIL && selectedProduct && (
                <ProductDetail 
                  product={selectedProduct}
                  onBack={() => setScreen(ScreenType.HOME)}
                  onAddToCart={handleAddToCart}
                  onSelectRecommendedProduct={handleSelectProduct}
                  recommendedProducts={getRecommendedProducts()}
                />
              )}

              {screen === ScreenType.CART && (
                <CartScreen 
                  cartItems={cart}
                  user={user}
                  onAuthSuccess={(profile) => {
                    setUser(profile);
                    setIsAdmin(false);
                    refreshResidents();
                  }}
                  onUpdateQuantity={handleUpdateCartQuantity}
                  onRemoveItem={handleRemoveCartItem}
                  onPlaceOrder={handlePlaceOrder}
                  onStartShopping={() => setScreen(ScreenType.HOME)}
                  defaultUserName={user?.name || ''}
                  defaultPhone={user?.phone || ''}
                  defaultAddress={user?.address || ''}
                />
              )}

              {screen === ScreenType.CHECKOUT && (
                <CheckoutScreen 
                  cartItems={cart}
                  onBack={() => setScreen(ScreenType.CART)}
                  onPlaceOrder={handlePlaceOrder}
                  defaultUserName={user?.name || ''}
                  defaultPhone={user?.phone || ''}
                  defaultAddress={user?.address || ''}
                />
              )}

              {screen === ScreenType.RECEIPT && (
                <ReceiptScreen 
                  order={activeOrder}
                  onBackToHome={() => {
                    setActiveOrder(null);
                    setScreen(ScreenType.HOME);
                  }}
                  onContactCS={() => {
                    const message = user
                      ? `Halo Admin KomplekMart, saya ${user.name} (${user.address || user.phone}) ingin bertanya terkait pesanan.`
                      : 'Halo Admin KomplekMart, saya ingin bertanya terkait pesanan.';
                    window.open(`https://wa.me/6282371068831?text=${encodeURIComponent(message)}`, '_blank');
                  }}
                />
              )}

              {screen === ScreenType.ACCOUNT && (
                <AccountScreen 
                  user={user}
                  isRestoringSession={isRestoringSession}
                  orders={orders}
                  onAuthSuccess={(profile) => {
                    setUser(profile);
                    setIsAdmin(false);
                    refreshResidents();
                  }}
                  onUpdateUser={handleUpdateUser}
                  onLogout={handleLogoutFlow}
                  onSwitchScreen={(sc) => {
                    if (sc === 'admin') {
                      if (isManager) {
                        setIsAdmin(true);
                      }
                    } else {
                      setScreen(sc as any);
                    }
                  }}
                />
              )}
            </>
          ) : (
            // MERCHANT / ADMIN workflow view (Manager role only)
            <AdminDashboard residents={residents} 
              orders={orders}
              products={products}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onAddNewProduct={handleAddNewProductFromFile}
              onAddStockAlert={handleTriggerReStock}
              chatMessages={chatMessages}
              onAdminReplyChat={handleAdminReplyChatMessage}
              customerName={user?.name || 'Warga Kompleks'}
              onDeleteProduct={handleDeleteProduct}
              onUpdateProductStock={handleUpdateProductStock}
              onUpdateProductPrice={handleUpdateProductPrice}
              onUpdateProductCostPrice={handleUpdateProductCostPrice}
              onUpdateProductFlashSale={handleUpdateProductFlashSale}
              onUpdateProductFastDelivery={handleUpdateProductFastDelivery}
              onUpdateProductBarcode={handleUpdateProductBarcode}
              onCompletePosOrder={handleCompletePosOrder}
              pendingSyncCount={pendingSyncCount}
              isSyncingOfflineQueue={isSyncingOfflineQueue}
              lastSyncMessage={lastSyncMessage}
              onSyncOfflineQueue={syncOfflineQueueNow}
              onUpdateOrderItemPrice={handleUpdateOrderItemPrice}
              onDeleteOrder={handleDeleteOrder}
            />
          )}

        </AnimatePresence>
      </main>

      {/* Dynamic bottom Navigation Bar, hidden on Login, and switches status highlights correctly */}
      {screen !== ScreenType.LOGIN && screen !== ScreenType.CHECKOUT && !isAdmin && (
        <nav className="fixed bottom-0 left-0 w-full z-45 flex justify-around items-center h-20 pb-safe bg-white border-t border-slate-100 shadow-[0_-8px_24px_rgba(0,0,0,0.04)] rounded-t-3xl">
          {/* Back to Home tab */}
          <button 
            onClick={() => setScreen(ScreenType.HOME)}
            className={`flex flex-col items-center justify-center px-5 py-2 rounded-2xl transition-all cursor-pointer ${
              screen === ScreenType.HOME || screen === ScreenType.PRODUCT_DETAIL
                ? 'bg-pink-50 text-[#ff2d88] scale-95 font-bold' 
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <HomeIcon className="w-5 h-5 stroke-[2.2]" />
            <span className="text-[10px] uppercase font-black tracking-wider mt-1">Beranda</span>
          </button>

          {/* Cart items tab switcher */}
          <button 
            onClick={() => setScreen(ScreenType.CART)}
            className={`flex flex-col items-center justify-center px-5 py-2 rounded-2xl transition-all cursor-pointer relative ${
              screen === ScreenType.CART || screen === ScreenType.CHECKOUT
                ? 'bg-pink-50 text-[#ff2d88] scale-95 font-bold' 
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <ShoppingCart className="w-5 h-5 stroke-[2.2]" />
            <span className="text-[10px] uppercase font-black tracking-wider mt-1">Keranjang</span>
            {cart.length > 0 && (
              <span className="absolute top-1 right-4 bg-[#ff2d88] text-white text-[9px] font-black w-4.5 h-4.5 flex items-center justify-center rounded-full shadow-sm animate-bounce">
                {cart.length}
              </span>
            )}
          </button>

          {/* Account profile tab switcher */}
          <button 
            onClick={() => setScreen(ScreenType.ACCOUNT)}
            className={`flex flex-col items-center justify-center px-5 py-2 rounded-2xl transition-all cursor-pointer ${
              screen === ScreenType.ACCOUNT 
                ? 'bg-pink-50 text-[#ff2d88] scale-95 font-bold' 
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <UserIcon className="w-5 h-5 stroke-[2.2]" />
            <span className="text-[10px] uppercase font-black tracking-wider mt-1">Akun</span>
          </button>
        </nav>
      )}

      {/* Notifications Drawer overlay dialog */}
      <AnimatePresence>
        {showNotifications && (
          <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop color filter */}
            <div onClick={() => setShowNotifications(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" />
            
            <motion.div 
              initial={{ x: 280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 280, opacity: 0 }}
              className="bg-white max-w-sm w-full h-full relative z-10 shadow-2xl flex flex-col p-6 space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="text-base font-extrabold text-[#0b1c30]">Notifikasi</h3>
                <button 
                  onClick={() => setShowNotifications(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {visibleNotifications.length === 0 ? (
                <div className="flex-grow flex flex-col items-center justify-center text-slate-300 font-bold text-sm">
                  Tidak ada notifikasi baru
                </div>
              ) : (
                <div className="flex-grow divide-y divide-slate-50 overflow-y-auto space-y-3">
                  {visibleNotifications.map((not) => (
                    <div key={not.id} className="pt-3 space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-slate-800">{not.title}</span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">{not.time}</span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 leading-normal">{not.body}</p>
                    </div>
                  ))}
                </div>
              )}

              <button 
                onClick={handleNotificationsClear}
                className="w-full py-3 border-2 border-slate-200 hover:border-slate-300 text-slate-500 text-xs font-bold rounded-xl active:scale-95 transition-transform cursor-pointer pt-3.5"
              >
                Hapus Semua Notifikasi
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Direct WhatsApp Floating Button */}
      {screen !== ScreenType.LOGIN && !isAdmin && (
        <FloatingChat user={user} />
      )}

    </div>

  );
}
