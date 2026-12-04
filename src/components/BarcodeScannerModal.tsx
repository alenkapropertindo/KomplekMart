import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { X, ScanBarcode, Camera, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => { matched?: boolean; label?: string } | void;
  continuous?: boolean;
  title?: string;
  subtitle?: string;
}

const SCANNER_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE,
];

function playBeepSound() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Ignore audio context restriction errors
  }
}

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  continuous = false,
  title = 'Scan Barcode Produk',
  subtitle = 'Arahkan kamera ke barcode pada kemasan barang'
}: BarcodeScannerModalProps) {
  const scannerRegionId = useRef(`km-barcode-reader-${Math.random().toString(36).substring(2, 8)}`);
  const html5QrRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);
  const [lastFeedback, setLastFeedback] = useState<{ code: string; label?: string; matched?: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onScan, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setCameraError(null);
    setIsStarting(true);
    setLastFeedback(null);

    const startScanner = async () => {
      await new Promise(resolve => setTimeout(resolve, 120));
      if (cancelled) return;

      const el = document.getElementById(scannerRegionId.current);
      if (!el) return;

      const scanner = new Html5Qrcode(scannerRegionId.current, {
        formatsToSupport: SCANNER_FORMATS,
        verbose: false,
      });
      html5QrRef.current = scanner;

      const handleDecoded = (decodedText: string) => {
        const cleanCode = decodedText.trim();
        if (!cleanCode) return;

        const now = Date.now();
        if (lastScanRef.current.code === cleanCode && now - lastScanRef.current.time < 1600) {
          return;
        }
        lastScanRef.current = { code: cleanCode, time: now };

        playBeepSound();
        const result = onScanRef.current(cleanCode);
        setLastFeedback({
          code: cleanCode,
          matched: result?.matched,
          label: result?.label,
        });

        if (!continuous) {
          onCloseRef.current();
        }
      };

      const scanConfig = {
        fps: 10,
        qrbox: { width: 260, height: 150 },
        aspectRatio: 1.333,
      };

      try {
        await scanner.start(
          { facingMode: 'environment' },
          scanConfig,
          handleDecoded,
          () => {}
        );
        if (!cancelled) setIsStarting(false);
      } catch {
        // Fallback to any available camera (useful on laptops/desktops)
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (cameras && cameras.length > 0 && !cancelled) {
            await scanner.start(
              cameras[cameras.length - 1].id,
              scanConfig,
              handleDecoded,
              () => {}
            );
            if (!cancelled) setIsStarting(false);
          } else if (!cancelled) {
            setIsStarting(false);
            setCameraError('Kamera tidak ditemukan. Pastikan izin kamera aktif atau unggah foto barcode.');
          }
        } catch (err) {
          if (!cancelled) {
            setIsStarting(false);
            setCameraError(
              err instanceof Error && err.message.toLowerCase().includes('permission')
                ? 'Izin kamera ditolak oleh browser. Aktifkan izin kamera atau gunakan foto barcode di bawah.'
                : 'Gagal mengakses kamera. Pastikan tidak ada aplikasi lain yang memakai kamera.'
            );
          }
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      const instance = html5QrRef.current;
      html5QrRef.current = null;
      if (instance) {
        try {
          if (instance.isScanning) {
            instance
              .stop()
              .then(() => {
                try {
                  instance.clear();
                } catch {
                  // ignore clear error
                }
              })
              .catch(() => {});
          } else {
            instance.clear();
          }
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, [isOpen, continuous]);

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    try {
      const targetInstance =
        html5QrRef.current ||
        new Html5Qrcode(scannerRegionId.current, { formatsToSupport: SCANNER_FORMATS, verbose: false });
      const decodedText = await targetInstance.scanFile(file, false);
      const cleanCode = decodedText.trim();
      if (cleanCode) {
        playBeepSound();
        const result = onScanRef.current(cleanCode);
        setLastFeedback({
          code: cleanCode,
          matched: result?.matched,
          label: result?.label,
        });
        if (!continuous) {
          onCloseRef.current();
        }
      }
    } catch {
      setCameraError('Barcode tidak terbaca dari gambar tersebut. Coba foto lebih dekat dan jelas.');
    } finally {
      e.target.value = '';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border border-slate-100 w-full max-w-md overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ff2d88] flex items-center justify-center">
              <ScanBarcode className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight">{title}</h3>
              <p className="text-[11px] font-medium text-slate-300">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
            title="Tutup Kamera"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 min-h-[240px] flex items-center justify-center">
            <div id={scannerRegionId.current} className="w-full" />

            {isStarting && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white bg-slate-950/85 z-10">
                <Camera className="w-7 h-7 text-[#ff2d88] animate-pulse" />
                <span className="text-xs font-bold">Menyalakan kamera HP...</span>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white z-10 space-y-3">
                <AlertCircle className="w-8 h-8 text-rose-400" />
                <p className="text-xs font-semibold text-slate-200 leading-relaxed">{cameraError}</p>
              </div>
            )}
          </div>

          {lastFeedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border flex items-center gap-2 text-xs font-bold ${
                lastFeedback.matched === false
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div className="min-w-0 flex-grow">
                <span className="block truncate">
                  {lastFeedback.label ? lastFeedback.label : `Kode terbaca: ${lastFeedback.code}`}
                </span>
                <span className="text-[10px] font-mono opacity-80">{lastFeedback.code}</span>
              </div>
            </div>
          )}

          {/* Fallback photo scan & close */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleScanImageFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#ff2d88]" />
              <span>Foto Barcode</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#ff2d88] hover:bg-[#e02670] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              {continuous ? 'Selesai Scan' : 'Batal'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
