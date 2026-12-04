import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShoppingBag, 
  Plus, 
  Minus, 
  ArrowRight, 
  MapPin, 
  Trash2,
  User,
  Phone,
  LogIn,
  X,
  AlertCircle
} from 'lucide-react';
import { CartItem, UserProfile } from '../types';
import { loginWithNameAndPhone, registerWithNameAndPhone } from '../lib/auth';
import { buildAdminOrderWhatsAppUrl, openAdminOrderWhatsApp } from '../lib/whatsappOrder';

interface CartScreenProps {
  cartItems: CartItem[];
  user: UserProfile | null;
  onAuthSuccess: (profile: UserProfile) => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemoveItem: (id: string) => void;
  onPlaceOrder: (details: {
    orderId?: string;
    address: string;
    recipientName: string;
    phone: string;
    paymentMethod: string;
    deliveryFee: number;
  }) => void;
  onStartShopping: () => void;
  defaultUserName: string;
  defaultPhone: string;
  defaultAddress: string;
}

export default function CartScreen({
  cartItems,
  user,
  onAuthSuccess,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder,
  onStartShopping,
  defaultUserName,
  defaultPhone,
  defaultAddress
}: CartScreenProps) {
  const [address, setAddress] = useState(defaultAddress);
  const [name, setName] = useState(defaultUserName);
  const [phone, setPhone] = useState(defaultPhone);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [isOrdering, setIsOrdering] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Guest auth modal state (default open if user is not logged in)
  const [modalMode, setModalMode] = useState<'login' | 'register'>('login');
  const [modalName, setModalName] = useState(defaultUserName);
  const [modalPhone, setModalPhone] = useState(defaultPhone);
  const [modalAddress, setModalAddress] = useState(defaultAddress);
  const [isModalLoading, setIsModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const subtotal = cartItems.reduce((acc, item) => acc + (item.product.price * item.quantity), 0);
  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!address.trim() || !name.trim() || !phone.trim()) {
      setFormError('Mohon lengkapi Nama, No. WhatsApp, dan Alamat pengiriman.');
      return;
    }

    const orderId = 'KM-' + Math.floor(100000 + Math.random() * 900000);
    const paymentLabel = paymentMethod === 'cod' ? 'COD (Bayar di Tempat)' : 'QRIS / Transfer';

    const waUrl = buildAdminOrderWhatsAppUrl({
      orderId,
      customerName: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      paymentMethod: paymentLabel,
      deliveryFee,
      items: cartItems.map((item) => ({
        productName: item.product.name,
        quantity: item.quantity,
        price: item.product.price
      }))
    });

    setIsOrdering(true);
    openAdminOrderWhatsApp(waUrl);

    onPlaceOrder({
      orderId,
      address: address.trim(),
      recipientName: name.trim(),
      phone: phone.trim(),
      paymentMethod: paymentLabel,
      deliveryFee
    });
    setIsOrdering(false);
  };

  const handleModalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!modalPhone || !modalName) {
      setModalError('Masukkan Nama Lengkap dan Nomor WhatsApp Anda.');
      return;
    }

    setIsModalLoading(true);
    const { user: loggedInUser, error } = await loginWithNameAndPhone(modalName, modalPhone);
    setIsModalLoading(false);

    if (error || !loggedInUser) {
      setModalError(error || 'Akun tidak ditemukan. Silakan buat akun baru di tab Register.');
      return;
    }

    onAuthSuccess(loggedInUser);
    setName(loggedInUser.name);
    setPhone(loggedInUser.phone);
    setAddress(loggedInUser.address || address);
  };

  const handleModalRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!modalName || !modalPhone || !modalAddress) {
      setModalError('Semua data wajib diisi untuk mendaftarkan akun.');
      return;
    }

    setIsModalLoading(true);
    const { user: registeredUser, error } = await registerWithNameAndPhone({
      name: modalName,
      phone: modalPhone,
      address: modalAddress,
    });
    setIsModalLoading(false);

    if (error || !registeredUser) {
      setModalError(error || 'Gagal mendaftarkan akun. Silakan coba lagi.');
      return;
    }

    onAuthSuccess(registeredUser);
    setName(registeredUser.name);
    setPhone(registeredUser.phone);
    setAddress(registeredUser.address || address);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-2xl mx-auto pb-48 relative"
    >
      <div className="flex items-center gap-3 mb-6 mt-2">
        <div className="w-10 h-10 bg-pink-50 rounded-2xl flex items-center justify-center text-[#e11d74]">
          <ShoppingBag className="w-5 h-5 stroke-[2.5]" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-slate-800">Keranjang &amp; Checkout</h1>
          <p className="text-xs font-semibold text-slate-400">Periksa belanjaan Anda dan isi data pengiriman di bawah.</p>
        </div>
      </div>

      {cartItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
          <div className="w-44 h-44 bg-slate-50 rounded-full flex items-center justify-center mb-4">
            <ShoppingBag className="w-20 h-20 text-slate-300" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Keranjangmu Kosong</h2>
            <p className="text-sm font-medium text-slate-500 max-w-xs mt-2 leading-relaxed">
              Sepertinya kamu belum menambahkan barang apapun ke dalam keranjang belanja.
            </p>
          </div>
          <button 
            onClick={onStartShopping}
            className="px-8 py-4 bg-[#e11d74] hover:bg-[#c4105c] text-white rounded-full font-bold text-base shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            Mulai Belanja
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmitOrder} className="space-y-6">
          {formError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-700 font-bold text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Customer & Delivery Form on Cart Page */}
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-pink-100/80 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-50">
              <MapPin className="w-5 h-5 text-[#e11d74]" />
              <h2 className="text-base font-bold text-slate-800">Informasi Pengiriman &amp; Akun</h2>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 ml-1">Nama Lengkap</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input 
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#e11d74]" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Budi Santoso" 
                    type="text"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 ml-1">No. WhatsApp</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input 
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-[#e11d74]" 
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 08123456789" 
                    type="text"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 ml-1">Alamat / Blok Pengiriman</label>
                <textarea 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-slate-800 outline-none focus:border-[#e11d74] resize-none" 
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Contoh: Komplek Hijau Blok C4 No. 12" 
                  rows={2}
                  required
                />
              </div>
            </div>
          </section>

          {/* Cart items list (after Informasi Pengiriman & Akun) */}
          <div className="space-y-4">
            <h2 className="text-sm font-black text-slate-800 uppercase tracking-wide">Daftar Item Belanja</h2>
            {cartItems.map((item) => (
              <div 
                key={item.id}
                className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex gap-4 items-center"
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-50 flex-shrink-0 border border-slate-100">
                  <img 
                    className="w-full h-full object-cover" 
                    src={item.product.image} 
                    alt={item.product.name}
                  />
                </div>

                <div className="flex-grow min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-800 truncate leading-snug">
                        {item.product.name}
                      </h3>
                      <p className="text-xs font-bold text-slate-400 mt-1">
                        {item.product.unit}
                      </p>
                    </div>
                    <button 
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-slate-300 hover:text-red-500 transition-colors p-1 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex justify-between items-center mt-3">
                    <span className="text-base font-extrabold text-[#006e2f]">
                      Rp {(item.product.price * item.quantity).toLocaleString('id-ID')}
                    </span>

                    <div className="flex items-center bg-slate-50 rounded-full p-0.5 border border-slate-200">
                      <button 
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-slate-900 active:scale-95 transition-transform cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <span className="w-7 text-center font-bold text-sm text-slate-800 select-none">
                        {item.quantity}
                      </span>
                      <button 
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-[#e11d74] active:scale-95 transition-transform cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Payment Method Section */}
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-pink-100/80 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-50">
              <span className="text-[#e11d74] font-bold">💳</span>
              <h2 className="text-base font-bold text-slate-800">Metode Pembayaran</h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className={`flex items-center gap-3 p-3.5 border-2 rounded-2xl cursor-pointer transition-all ${
                paymentMethod === 'cod' ? 'border-[#e11d74] bg-pink-50/50' : 'border-slate-150 bg-white'
              }`}>
                <input 
                  type="radio" 
                  name="payment" 
                  checked={paymentMethod === 'cod'} 
                  onChange={() => setPaymentMethod('cod')}
                  className="accent-[#e11d74]"
                />
                <div>
                  <p className="text-xs font-bold text-slate-800">COD (Bayar di Tempat)</p>
                  <p className="text-[10px] text-slate-400 font-semibold">Bayar saat kurir tiba</p>
                </div>
              </label>

              <label className={`flex items-center gap-3 p-3.5 border-2 rounded-2xl cursor-pointer transition-all ${
                paymentMethod === 'qris' ? 'border-[#e11d74] bg-pink-50/50' : 'border-slate-150 bg-white'
              }`}>
                <input 
                  type="radio" 
                  name="payment" 
                  checked={paymentMethod === 'qris'} 
                  onChange={() => setPaymentMethod('qris')}
                  className="accent-[#e11d74]"
                />
                <div>
                  <p className="text-xs font-bold text-slate-800">QRIS / Transfer</p>
                  <p className="text-[10px] text-slate-400 font-semibold">Scan otomatis</p>
                </div>
              </label>
            </div>
          </section>

          {/* Floating Bottom summary & Kirim Sekarang button */}
          <div className="fixed bottom-20 left-0 w-full bg-white/95 backdrop-blur-md border-t border-pink-100 p-6 shadow-[0_-8px_30px_rgb(225,29,116,0.06)] z-30">
            <div className="max-w-2xl mx-auto space-y-3">
              <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                <span>Total Belanja ({cartItems.reduce((a, c) => a + c.quantity, 0)} item + Ongkir Rp 0)</span>
                <span className="text-base font-extrabold text-[#e11d74]">Rp {total.toLocaleString('id-ID')}</span>
              </div>

              <button 
                type="submit"
                disabled={isOrdering}
                className="w-full bg-[#ff2d88] hover:bg-[#e05e00] text-white py-4 rounded-2xl font-extrabold text-sm shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isOrdering ? (
                  <>
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Memproses Pesanan...</span>
                  </>
                ) : (
                  <>
                    <span>Kirim Sekarang</span>
                    <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Mandatory Guest Login / Register Modal when !user */}
      <AnimatePresence>
        {!user && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white max-w-md w-full rounded-[32px] p-6 shadow-2xl relative z-10 space-y-5 border border-slate-100 max-h-[95vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-lg">📍</span>
                  <h3 className="text-sm font-black text-slate-900">Informasi Pengiriman &amp; Akun</h3>
                </div>
                <button
                  onClick={onStartShopping}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Kembali Belanja"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {modalError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2 text-rose-700 font-bold text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Tabs for Login vs Register inside modal */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => { setModalMode('login'); setModalError(null); }}
                  className={`py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    modalMode === 'login' ? 'bg-[#ff2d88] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => { setModalMode('register'); setModalError(null); }}
                  className={`py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    modalMode === 'register' ? 'bg-[#ff2d88] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              {modalMode === 'register' ? (
                <form onSubmit={handleModalRegister} className="space-y-3.5 text-left">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-1">Nama Lengkap</label>
                    <input
                      type="text"
                      value={modalName}
                      onChange={(e) => setModalName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      required
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-1">No. WhatsApp</label>
                    <input
                      type="tel"
                      value={modalPhone}
                      onChange={(e) => setModalPhone(e.target.value)}
                      placeholder="Contoh: 08123456789"
                      required
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-1">Alamat / Blok Pengiriman</label>
                    <textarea
                      value={modalAddress}
                      onChange={(e) => setModalAddress(e.target.value)}
                      placeholder="Contoh: Komplek Hijau Blok C4 No. 12"
                      rows={2}
                      required
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isModalLoading}
                    className="w-full bg-[#ff2d88] hover:bg-[#e05e00] text-white py-3.5 px-4 rounded-2xl font-black text-xs shadow-md active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
                  >
                    {isModalLoading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Mendaftarkan...</span>
                      </>
                    ) : (
                      <>
                        <span>Lanjut ke Pembayaran</span>
                        <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 bg-pink-50 text-[#ff2d88] rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                        <User className="w-4.5 h-4.5 stroke-[2.5]" />
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-slate-900">Sudah Punya Akun?</h4>
                        <p className="text-[10px] font-semibold text-slate-400 leading-snug mt-0.5">
                          Masuk dengan nomor WhatsApp, data pengiriman terisi otomatis.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleModalLogin} className="space-y-3 pt-1">
                      <div className="flex items-center gap-2">
                        <div className="w-18 px-2.5 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-black text-xs text-slate-700 flex items-center justify-center gap-1 select-none flex-shrink-0">
                          <span>🇮🇩</span>
                          <span>+62</span>
                        </div>
                        <input
                          type="text"
                          value={modalName}
                          onChange={(e) => setModalName(e.target.value)}
                          placeholder="Nama Lengkap"
                          required
                          className="w-full px-3 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="tel"
                          value={modalPhone}
                          onChange={(e) => setModalPhone(e.target.value)}
                          placeholder="812 3456 7890"
                          required
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isModalLoading}
                          className="bg-[#ff2d88] hover:bg-[#e05e00] text-white px-5 py-3 rounded-2xl font-black text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 flex-shrink-0"
                        >
                          {isModalLoading ? (
                            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <>
                              <LogIn className="w-3.5 h-3.5" />
                              <span>Masuk</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onStartShopping}
                className="w-full text-center text-xs font-bold text-slate-400 hover:text-slate-600 pt-1 cursor-pointer"
              >
                Kembali ke Beranda
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
