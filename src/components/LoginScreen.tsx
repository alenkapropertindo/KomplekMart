import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronRight,
  User,
  Phone,
  MapPin,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { UserProfile } from '../types';
import { loginWithNameAndPhone, registerWithNameAndPhone } from '../lib/auth';

interface LoginScreenProps {
  onLoginSuccess: (profile: UserProfile) => void;
  onContinueAsGuest: () => void;
}

export default function LoginScreen({
  onLoginSuccess,
  onContinueAsGuest,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === 'login') {
      setIsLoading(true);
      const { user, error } = await loginWithNameAndPhone(name, phone);
      setIsLoading(false);

      if (error || !user) {
        setErrorMsg(error || 'Nama atau nomor telepon tidak ditemukan.');
        return;
      }

      onLoginSuccess(user);
      return;
    }

    setIsLoading(true);
    const { user, error } = await registerWithNameAndPhone({
      name,
      phone,
      address,
    });
    setIsLoading(false);

    if (error || !user) {
      setErrorMsg(error || 'Gagal mendaftarkan akun. Silakan coba lagi.');
      return;
    }

    onLoginSuccess(user);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="flex-grow flex flex-col items-center justify-center px-6 py-8 max-w-md mx-auto w-full bg-white border border-slate-200 rounded-3xl shadow-sm mt-4 mb-10"
    >
      <div className="w-full flex flex-col items-center">
        {/* Illustration */}
        <div className="mb-5 w-full max-w-[180px] aspect-square relative overflow-hidden rounded-2xl bg-pink-50/60 border border-pink-100 p-4 flex items-center justify-center">
          <img
            alt="Grocery delivery illustration"
            className="w-full h-full object-contain"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuA2wA9zbcpY19xE7YcPEHvxn5_cIcdCvpMVVp3OFP7pSn70IvaXb2sXZsgAg0uywRYLy9WyDWDwUxohDgGPUdoCoD_wH7SJlQvOCh3UwrtOOFFG4VsFSPrdlHu-lI_XC5io5hamABTgDloEgVY6_fGMDghupkjRpxXvk02Jd4BGxAph0W_39C13kSm05KOyfLygfAxxb5rhCa7RX1MG_-1PzD6NKZlH5dxUxFHhNa1rcQujpb1KVum-ZHthyj8uccOtdrYm1k3VAZ8_"
          />
        </div>

        {/* Brand */}
        <div className="text-center mb-5">
          <h1 className="text-3xl font-black text-slate-950 tracking-tight mb-1">
            KomplekMart
          </h1>
          <p className="text-xs font-semibold text-slate-500 max-w-xs leading-relaxed">
            Masuk atau daftar hanya dengan nama dan nomor telepon Anda.
          </p>
        </div>

        {/* Masuk / Daftar Tabs */}
        <div className="w-full grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl mb-5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-[#ff2d88] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-[#ff2d88] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="w-full mb-4 p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 text-rose-700 text-xs font-bold">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="w-full space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-1">
              Nama Lengkap
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <User className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-1">
              Nomor Telepon / WhatsApp
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                <Phone className="w-4 h-4" />
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 08123456789"
                required
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 ml-1">
                Alamat / Blok Rumah
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                  <MapPin className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Contoh: Blok B4 No. 12"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 focus:border-[#ff2d88] rounded-2xl font-bold text-xs text-slate-800 outline-none transition-all"
                />
              </div>
            </div>
          )}

          <button
            className="w-full h-13 bg-[#ff2d88] text-white hover:bg-[#e05e00] font-black text-sm rounded-2xl flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 transition-all disabled:opacity-60 mt-2"
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <span>{mode === 'login' ? 'Masuk ke KomplekMart' : 'Daftar Akun Baru'}</span>
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </>
            )}
          </button>
        </form>

        {/* Continue browsing as guest */}
        <button
          type="button"
          onClick={onContinueAsGuest}
          className="mt-5 text-xs font-bold text-slate-500 hover:text-[#ff2d88] flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali Belanja Tanpa Masuk</span>
        </button>
      </div>
    </motion.div>
  );
}
