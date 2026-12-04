import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Suppress button when already running in standalone installed PWA mode
  if (isInstalled) {
    return null;
  }

  // Native Android / Chrome install prompt available
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1.5 rounded-xl bg-pink-50 hover:bg-[#ff2d88] text-[#ff2d88] hover:text-white border border-pink-200 px-3 py-2 text-[11px] font-black shadow-xs transition-all cursor-pointer active:scale-95"
        title="Instal Aplikasi KomplekMart di HP"
      >
        <Download className="w-3.5 h-3.5 stroke-[2.5]" />
        <span className="hidden sm:inline">Instal App</span>
      </button>
    );
  }

  // iOS Safari or Android Chrome fallback guide when beforeinstallprompt hasn't fired yet
  const isMobile =
    isIOS || (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent));

  if (!isMobile) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        className="flex items-center gap-1.5 rounded-xl bg-pink-50 hover:bg-[#ff2d88] text-[#ff2d88] hover:text-white border border-pink-200 px-2.5 py-2 text-[11px] font-black shadow-xs transition-all cursor-pointer active:scale-95"
        title="Cara Instal Aplikasi di HP"
      >
        <Smartphone className="w-3.5 h-3.5 stroke-[2.3]" />
        <span className="hidden sm:inline">Instal App</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-pink-100 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-pink-50 text-[#ff2d88] flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-black text-slate-800">
                  {isIOS ? 'Instal di iPhone / iPad' : 'Instal di Android'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs font-semibold text-slate-600 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah (Add)</strong> untuk menyimpan ikon KomplekMart.
                </li>
              </ol>
            ) : (
              <ol className="text-xs font-semibold text-slate-600 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Buka aplikasi ini langsung di browser <strong>Google Chrome</strong> Android (di luar mode pratinjau).
                </li>
                <li>
                  Ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas Chrome.
                </li>
                <li>
                  Pilih <strong>Tambahkan ke Layar Utama</strong> atau <strong>Instal Aplikasi</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#ff2d88] hover:bg-[#e02670] text-white text-xs font-black cursor-pointer transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
