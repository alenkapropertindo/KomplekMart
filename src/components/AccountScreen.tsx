import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Edit2,
  LogOut,
  ChevronRight,
  Sliders,
  User,
  Phone,
  MapPin,
  Save,
  CheckCircle,
  LogIn,
  UserPlus,
  ShoppingBag,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { UserProfile, Order } from '../types';
import {
  loginWithNameAndPhone,
  registerWithNameAndPhone,
  normalizePhone,
} from '../lib/auth';

interface AccountScreenProps {
  user: UserProfile | null;
  isRestoringSession?: boolean;
  orders: Order[];
  onAuthSuccess: (profile: UserProfile) => void;
  onUpdateUser: (updated: UserProfile) => void;
  onLogout: () => void;
  onSwitchScreen: (screen: 'home' | 'cart' | 'account' | 'admin') => void;
}

export default function AccountScreen({
  user,
  isRestoringSession = false,
  orders,
  onAuthSuccess,
  onUpdateUser,
  onLogout,
  onSwitchScreen,
}: AccountScreenProps) {
  // Logged-in profile edit state
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editAddress, setEditAddress] = useState(user?.address || '');
  const [isSavedSuccessfully, setIsSavedSuccessfully] = useState(false);

  // Guest auth mode ('login' | 'register')
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setEditName(user.name);
      setEditPhone(user.phone);
      setEditAddress(user.address);
    }
  }, [user]);

  const handleSaveChanges = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    onUpdateUser({
      ...user,
      name: editName,
      phone: editPhone,
      address: editAddress,
    });
    setIsSavedSuccessfully(true);
    setTimeout(() => {
      setIsSavedSuccessfully(false);
    }, 3000);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthLoading(true);

    const { user: loggedInUser, error } = await loginWithNameAndPhone(
      nameInput,
      phoneInput
    );
    setIsAuthLoading(false);

    if (error || !loggedInUser) {
      setAuthError(error || 'Nama atau nomor WhatsApp tidak ditemukan. Silakan daftar terlebih dahulu.');
      return;
    }

    onAuthSuccess(loggedInUser);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthLoading(true);

    const { user: registeredUser, error } = await registerWithNameAndPhone({
      name: nameInput,
      phone: phoneInput,
      address: addressInput,
    });
    setIsAuthLoading(false);

    if (error || !registeredUser) {
      setAuthError(error || 'Gagal mendaftarkan akun. Silakan coba lagi.');
      return;
    }

    onAuthSuccess(registeredUser);
  };

  // Filter orders belonging to this user from Supabase orders state and sort newest first
  const normalizedUserPhone = user?.phone ? normalizePhone(user.phone) : '';
  const getOrderTimestamp = (ord: Order): number => {
    if (ord.createdAt) {
      const ts = Date.parse(ord.createdAt);
      if (!Number.isNaN(ts)) return ts;
    }
    if (ord.date) {
      const ts = Date.parse(ord.time ? `${ord.date} ${ord.time}` : ord.date);
      if (!Number.isNaN(ts)) return ts;
    }
    return 0;
  };

  const userOrders = orders
    .filter(
      (o) =>
        (user && o.customerName.toLowerCase() === user.name.toLowerCase()) ||
        (normalizedUserPhone && normalizePhone(o.phone) === normalizedUserPhone)
    )
    .sort((a, b) => getOrderTimestamp(b) - getOrderTimestamp(a));

  if (isRestoringSession && !user) {
    return (
      <div className="max-w-md mx-auto pb-28 px-4 pt-6">
        <div className="bg-white rounded-[32px] p-10 shadow-sm border border-slate-100 text-center space-y-4">
          <div className="w-10 h-10 border-4 border-[#ff2d88] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500">Memulihkan sesi akun...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-md mx-auto pb-28 px-4 pt-2"
      >
        <div className="bg-white rounded-[32px] p-7 shadow-sm border border-slate-100 text-center space-y-6">
          {/* Top Icon Badge */}
          <div className="w-16 h-16 bg-[#fff6ee] text-[#ff2d88] rounded-2xl flex items-center justify-center mx-auto shadow-xs border border-pink-100/60">
            <User className="w-8 h-8 stroke-[2.2]" />
          </div>

          {/* Title Header */}
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              Masuk ke Akun
            </h2>
            <p className="text-xs font-semibold text-slate-400">
              Masuk dengan nomor WhatsApp
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2 text-rose-700 font-bold text-xs text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* Main Card Box matching reference design */}
          <div className="bg-white rounded-3xl p-5 border border-slate-150 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5 text-left">
            <div className="text-center space-y-1">
              <h3 className="text-sm font-black text-slate-900 flex items-center justify-center gap-1.5">
                <span className="text-[#ff2d88]">👤</span>
                <span>{authMode === 'login' ? 'Sudah Punya Akun?' : 'Daftar Akun Warga'}</span>
              </h3>
              <p className="text-[11px] font-semibold text-slate-400 leading-relaxed px-2">
                {authMode === 'login'
                  ? 'Masuk dengan nomor WhatsApp, data pengiriman terisi otomatis.'
                  : 'Lengkapi nama, nomor WhatsApp, dan alamat untuk membuat akun baru.'}
              </p>
            </div>

            {authMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                    placeholder="Contoh: Budi Santoso"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">
                    Nomor WhatsApp
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="w-20 px-3 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-black text-xs text-slate-700 flex items-center justify-center gap-1 select-none">
                      <span className="text-[#ff2d88]">🇮🇩</span>
                      <span>+62</span>
                    </div>
                    <div className="relative flex-grow">
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        required
                        className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                        placeholder="812 3456 7890"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAuthLoading}
                  className="w-full bg-[#ff2d88] hover:bg-[#e02670] text-white py-3.5 rounded-2xl font-black text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 mt-2"
                >
                  {isAuthLoading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Masuk</span>
                      <ChevronRight className="w-4 h-4 stroke-[3]" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                    placeholder="Contoh: Budi Santoso"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                    placeholder="08123456789"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">
                    Alamat / Blok Kompleks
                  </label>
                  <input
                    type="text"
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-slate-50/80 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                    placeholder="Contoh: Blok A-5 Kompleks"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isAuthLoading}
                  className="w-full bg-[#ff2d88] hover:bg-[#e05e00] text-white py-3.5 px-4 rounded-2xl font-black text-xs shadow-md active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
                >
                  {isAuthLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Mendaftarkan...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Daftar Akun Baru</span>
                    </>
                  )}
                </button>
              </form>
            )}

            <p className="text-[11px] font-medium text-slate-400 text-center leading-relaxed pt-1 border-t border-slate-100">
              Belum punya akun? Lanjutkan isi data pengiriman di halaman pembayaran atau daftar langsung di sini.
            </p>
          </div>

          {/* Toggle Button at the bottom */}
          <button
            type="button"
            onClick={() => {
              setAuthMode(authMode === 'login' ? 'register' : 'login');
              setAuthError(null);
            }}
            className="w-full pt-2 pb-1 text-xs font-black text-[#ff2d88] hover:underline cursor-pointer tracking-tight"
          >
            {authMode === 'login' ? 'Belum punya akun? Buat Akun' : 'Sudah punya akun? Masuk'}
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-2xl mx-auto pb-28 space-y-6"
    >
      {/* Profile Hero section */}
      <section className="bg-white rounded-3xl p-6 shadow-sm flex flex-col items-center text-center border border-slate-100 relative mt-2">
        <div className="relative mb-4">
          <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#ff2d88] shadow-md bg-slate-100">
            <img
              alt="User profile avatar"
              className="w-full h-full object-cover"
              src={user.avatar}
            />
          </div>
        </div>
        <h2 className="text-xl font-extrabold text-[#0b1c30]">{user.name}</h2>
        <p className="text-sm font-semibold text-slate-500 mt-0.5">{user.phone}</p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
          <span className="text-xs font-bold text-[#ff2d88] tracking-tight bg-pink-50 px-3 py-1 rounded-full">
            {user.address || 'Alamat belum diatur'}
          </span>
          {user.role === 'manager' && (
            <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Manager</span>
            </span>
          )}
        </div>
      </section>

      {/* Edit Profile Section (Ubah Profil Warga) */}
      <section className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
        <h3 className="text-sm font-black text-slate-800 flex items-center gap-2 uppercase tracking-wide">
          <Edit2 className="w-4.5 h-4.5 text-[#ff2d88]" />
          <span>Ubah Profil Warga</span>
        </h3>

        <form onSubmit={handleSaveChanges} className="space-y-4">
          <div>
            <label className="block text-[10px] font-extrabold text-slate-400 mb-1.5 uppercase tracking-wide">
              Nama Lengkap
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <User className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88]/50 rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                placeholder="Masukkan nama baru Anda"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-slate-400 mb-1.5 uppercase tracking-wide">
              Nomor WhatsApp
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <Phone className="w-4 h-4" />
              </span>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88]/50 rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                placeholder="Contoh: 08123456789"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-slate-400 mb-1.5 uppercase tracking-wide">
              Alamat Blok Kompleks
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <MapPin className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88]/50 rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                placeholder="Contoh: Greenwood Residence, Blok A-5"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-[#ff2d88] hover:bg-[#e05e00] text-white py-3 px-4 rounded-2xl font-extrabold text-xs shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Perubahan</span>
          </button>
        </form>

        {isSavedSuccessfully && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 bg-emerald-50 border border-emerald-150 rounded-2xl flex items-center gap-2 text-emerald-800 font-bold text-xs mt-2"
          >
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Profil sukses diperbarui!</span>
          </motion.div>
        )}
      </section>

      {/* History orders section (Connected to Supabase DB) */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide">
            Riwayat Pesanan
          </h3>
          <span className="text-xs font-bold text-slate-400">
            {userOrders.length} Pesanan
          </span>
        </div>

        {userOrders.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-slate-100 space-y-3">
            <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-600">
              Belum ada riwayat pesanan.
            </p>
            <p className="text-[11px] text-slate-400">
              Pesanan yang Anda buat akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {userOrders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl p-4 flex flex-col gap-3 border border-slate-100 hover:shadow-sm transition-all"
              >
                <div className="flex justify-between items-center pb-2 border-b border-slate-50 text-xs">
                  <span className="font-extrabold text-slate-800">#{ord.id}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-black text-[10px] ${
                      ord.status === 'Selesai'
                        ? 'bg-emerald-50 text-emerald-700'
                        : ord.status === 'Diantar'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {ord.status} ({ord.statusDescription})
                  </span>
                </div>

                <div className="space-y-2">
                  {ord.items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="w-12 h-12 object-cover rounded-xl border border-slate-50"
                      />
                      <div className="flex-grow min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-slate-400 font-semibold">
                          {item.quantity}x @ Rp {item.price.toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-50 text-xs">
                  <span className="text-[11px] font-bold text-slate-400">
                    {ord.date} • {ord.paymentMethod}
                  </span>
                  <span className="font-black text-[#ff2d88]">
                    Total: Rp {ord.total.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* App Action Controls */}
      <section className="bg-white rounded-2xl overflow-hidden border border-slate-100 shadow-sm divide-y divide-slate-50">
        {/* Dashboard Admin ONLY accessible to users with role === 'manager' */}
        {user.role === 'manager' && (
          <button
            id="btn_switch_to_admin"
            onClick={() => onSwitchScreen('admin')}
            className="w-full p-4 flex items-center gap-4 hover:bg-pink-50/30 transition-colors text-left cursor-pointer group"
          >
            <Sliders className="w-5 h-5 text-[#ff2d88] stroke-[2.5]" />
            <span className="flex-grow text-sm font-semibold text-slate-700 group-hover:text-slate-950">
              Dashboard Admin
            </span>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:translate-x-1 transition-transform" />
          </button>
        )}

        <button
          onClick={onLogout}
          className="w-full p-4 flex items-center gap-4 hover:bg-red-50/50 transition-colors text-left cursor-pointer group"
        >
          <LogOut className="w-5 h-5 text-red-500 stroke-[2.5]" />
          <span className="flex-grow text-sm font-bold text-red-500">
            Keluar Akun
          </span>
          <ChevronRight className="w-5 h-5 text-red-200 group-hover:translate-x-1 transition-transform" />
        </button>
      </section>
    </motion.div>
  );
}
