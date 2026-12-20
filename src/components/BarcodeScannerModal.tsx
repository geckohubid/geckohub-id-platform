import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  Image as ImageIcon,
  Keyboard,
  QrCode,
  ScanLine,
  Upload,
  X
} from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetected: (decodedValue: string) => void;
  title?: string;
  subtitle?: string;
}

let prewarmedStreamPromise: Promise<MediaStream> | null = null;

async function requestCameraStreamProgressive(): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('MEDIA_DEVICES_UNAVAILABLE');
  }
  const constraintAttempts: MediaStreamConstraints[] = [
    {
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    },
    { video: { facingMode: 'environment' }, audio: false },
    { video: true, audio: false }
  ];
  let lastError: unknown = null;
  for (const constraints of constraintAttempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

export function prewarmCameraStream(): void {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
  if (prewarmedStreamPromise) return;
  const promise = requestCameraStreamProgressive().catch((err) => {
    if (prewarmedStreamPromise === promise) {
      prewarmedStreamPromise = null;
    }
    throw err;
  });
  prewarmedStreamPromise = promise;
}

function clearPrewarmedCameraStream(): void {
  const pending = prewarmedStreamPromise;
  prewarmedStreamPromise = null;
  if (pending) {
    pending
      .then((stream) => {
        stream.getTracks().forEach((track) => track.stop());
      })
      .catch(() => {});
  }
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onDetected,
  title = 'Scan Barcode / QR Code',
  subtitle = ''
}) => {
  const [scanMode, setScanMode] = useState<'camera' | 'image' | 'manual'>('camera');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraRetryTick, setCameraRetryTick] = useState(0);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDecodingImage, setIsDecodingImage] = useState(false);
  const [manualInput, setManualInput] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const handledRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const handleSuccessDecode = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.trim();
      if (!cleaned || handledRef.current) return;
      handledRef.current = true;
      stopCamera();
      clearPrewarmedCameraStream();
      onDetected(cleaned);
    },
    [onDetected, stopCamera]
  );

  useEffect(() => {
    if (!isOpen) {
      handledRef.current = false;
      stopCamera();
      clearPrewarmedCameraStream();
      setCameraError(null);
      setImageError(null);
      setManualInput('');
      return;
    }
    handledRef.current = false;
    setScanMode('camera');
    setCameraError(null);
    setImageError(null);
  }, [isOpen, stopCamera]);

  useEffect(() => {
    if (!isOpen || scanMode !== 'camera') {
      stopCamera();
      return;
    }

    let cancelled = false;
    let permissionStatus: PermissionStatus | null = null;
    setCameraError(null);
    setIsCameraActive(false);

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Kamera langsung tidak tersedia pada browser ini. Gunakan tombol "Buka Kamera HP" atau tab "Upload Foto".'
        );
        return;
      }
      try {
        const pendingPrewarm = prewarmedStreamPromise;
        prewarmedStreamPromise = null;
        const stream = pendingPrewarm
          ? await pendingPrewarm.catch(() => requestCameraStreamProgressive())
          : await requestCameraStreamProgressive();
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setIsCameraActive(true);

          const BarcodeDetectorCtor = (window as any).BarcodeDetector;
          const barcodeDetector = BarcodeDetectorCtor
            ? new BarcodeDetectorCtor({
                formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8']
              })
            : null;
          let isDetecting = false;

          const tick = () => {
            if (cancelled || handledRef.current) return;
            const video = videoRef.current;
            const canvas = canvasRef.current;
            if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height, {
                  inversionAttempts: 'attemptBoth'
                });
                if (code && code.data) {
                  handleSuccessDecode(code.data);
                  return;
                }
                if (barcodeDetector && !isDetecting) {
                  isDetecting = true;
                  barcodeDetector
                    .detect(canvas)
                    .then((barcodes: Array<{ rawValue?: string }>) => {
                      if (!cancelled && !handledRef.current && barcodes?.length > 0 && barcodes[0]?.rawValue) {
                        handleSuccessDecode(barcodes[0].rawValue);
                      }
                    })
                    .catch(() => {})
                    .finally(() => {
                      isDetecting = false;
                    });
                }
              }
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch (err: any) {
        if (!cancelled) {
          const isDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
          setCameraError(
            isDenied
              ? 'Izin kamera belum diaktifkan di browser. Klik "Aktifkan Kamera" lalu izinkan akses kamera, atau gunakan "Buka Kamera HP" / tab "Upload Foto".'
              : 'Kamera tidak ditemukan atau sedang digunakan aplikasi lain. Silakan coba lagi atau gunakan "Buka Kamera HP" / tab "Upload Foto".'
          );
        }
      }
    };

    const handlePermissionGrantedRetry = () => {
      if (!cancelled && !streamRef.current && !handledRef.current) {
        setCameraError(null);
        setCameraRetryTick((prev) => prev + 1);
      }
    };

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          permissionStatus = status;
          status.onchange = () => {
            if (status.state === 'granted') {
              handlePermissionGrantedRetry();
            }
          };
        })
        .catch(() => {});
    }

    const handleWindowFocus = () => {
      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'camera' as PermissionName })
          .then((status) => {
            if (status.state === 'granted') {
              handlePermissionGrantedRetry();
            }
          })
          .catch(() => {});
      }
    };

    window.addEventListener('focus', handleWindowFocus);
    startCamera();

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleWindowFocus);
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
      stopCamera();
    };
  }, [cameraRetryTick, handleSuccessDecode, isOpen, scanMode, stopCamera]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageError(null);
    setIsDecodingImage(true);

    const reader = new FileReader();
    reader.onerror = () => {
      setIsDecodingImage(false);
      setImageError('Gagal membaca file gambar.');
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setIsDecodingImage(false);
        setImageError('Format gambar tidak valid.');
      };
      img.onload = async () => {
        try {
          const scales = [1, 1.5, 0.75, 0.5];
          let foundData: string | null = null;
          const BarcodeDetectorCtor = (window as any).BarcodeDetector;
          const barcodeDetector = BarcodeDetectorCtor
            ? new BarcodeDetectorCtor({
                formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8']
              })
            : null;

          for (const scale of scales) {
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) continue;
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'attemptBoth'
            });
            if (decoded && decoded.data) {
              foundData = decoded.data;
              break;
            }
            if (barcodeDetector) {
              try {
                const barcodes = await barcodeDetector.detect(canvas);
                if (barcodes?.length > 0 && barcodes[0]?.rawValue) {
                  foundData = barcodes[0].rawValue;
                  break;
                }
              } catch {
                // ignore
              }
            }
          }

          setIsDecodingImage(false);
          if (foundData) {
            handleSuccessDecode(foundData);
          } else {
            setScanMode('image');
            setImageError(
              'QR Code / Barcode tidak terdeteksi pada gambar tersebut. Pastikan QR terlihat jelas atau gunakan file PNG E-Ticket asli.'
            );
          }
        } catch {
          setIsDecodingImage(false);
          setScanMode('image');
          setImageError('Terjadi kesalahan saat memindai gambar.');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleSuccessDecode(manualInput.trim());
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-70 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-neutral-900 border border-emerald-500/40 rounded-2xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">{title}</h3>
              {subtitle && <p className="text-[11px] text-neutral-400 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="min-h-[38px] min-w-[38px] rounded-full bg-neutral-900 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 border-b border-neutral-800 bg-neutral-950/60 text-xs font-bold">
          <button
            type="button"
            onClick={() => setScanMode('camera')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              scanMode === 'camera'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Kamera</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('image')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              scanMode === 'image'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Upload Foto</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('manual')}
            className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 cursor-pointer transition-colors ${
              scanMode === 'manual'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10'
                : 'border-transparent text-neutral-400 hover:text-white'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Input Kode</span>
          </button>
        </div>

        {/* Scanner Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {scanMode === 'camera' && (
            <div className="space-y-3">
              {cameraError ? (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{cameraError}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        prewarmCameraStream();
                        setCameraError(null);
                        setCameraRetryTick((prev) => prev + 1);
                      }}
                      className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Aktifkan Kamera</span>
                    </button>
                    <label className="flex-1 py-2 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-emerald-300 border border-emerald-500/40 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Buka Kamera HP</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setScanMode('image')}
                      className="flex-1 py-2 px-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 font-bold text-xs cursor-pointer"
                    >
                      Buka Upload Foto / PNG
                    </button>
                  </div>
                </div>
              ) : (
                <div className="relative rounded-2xl overflow-hidden bg-black border border-neutral-800 aspect-[4/3] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-48 h-48 border-2 border-emerald-400/80 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex items-center justify-center">
                      <ScanLine className="w-8 h-8 text-emerald-400/80 animate-pulse" />
                    </div>
                  </div>
                  {!isCameraActive && (
                    <div className="absolute inset-0 bg-neutral-950/90 flex items-center justify-center text-xs text-neutral-400">
                      Menghubungkan kamera...
                    </div>
                  )}
                </div>
              )}
              <p className="text-[11px] text-neutral-400 text-center">
                Arahkan kamera ke QR Code pada E-Ticket peserta.
              </p>
            </div>
          )}

          {scanMode === 'image' && (
            <div className="space-y-3">
              <label className="w-full py-8 px-4 rounded-2xl bg-neutral-950 hover:bg-neutral-900 border-2 border-dashed border-emerald-500/40 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer transition-colors">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <Upload className="w-5 h-5 text-emerald-400" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-white">
                    {isDecodingImage
                      ? 'Memindai Barcode / QR Code...'
                      : 'Pilih Gambar E-Ticket (PNG / JPG / Screenshot)'}
                  </div>
                  <div className="text-[11px] text-neutral-400">
                    Mendukung file E-Ticket PNG maupun foto QR Code peserta
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              {imageError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
              )}
            </div>
          )}

          {scanMode === 'manual' && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Kode E-Ticket / No. Registrasi
                </label>
                <input
                  type="text"
                  required
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Contoh: G97/REG-20261117-2XVCL"
                  className="w-full min-h-[42px] px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs cursor-pointer"
              >
                Verifikasi Sekarang
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
