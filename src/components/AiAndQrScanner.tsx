import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Leaf,
  Loader2,
  Plus,
  QrCode,
  ScanLine,
  Upload,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { scanProductWithAi } from '../api/ecotrackApi';
import { SAMPLE_SCAN_ITEMS } from '../data/sampleData';
import {
  InventoryItem,
  ProductCategory,
  ScanResult,
  UserRole,
  Vendor,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';
import { getStatusDisplayLabel, StatusBadge } from './StatusBadge';

interface AiAndQrScannerProps {
  role?: UserRole;
  vendors: Vendor[];
  inventory: InventoryItem[];
  onSaveScannedItem: (item: Omit<InventoryItem, 'id'>) => void;
  onLogScanActivity: (type: 'AI Scan' | 'QR Scan', summary: string) => void;
}

interface QrLookupResult {
  rawCode: string;
  kind: 'product' | 'vendor' | 'unknown';
  product?: InventoryItem;
  vendor?: Vendor;
  vendorStats?: {
    complianceRate: number;
    totalEcoPoints: number;
    nonCompliantCount: number;
    items: InventoryItem[];
  };
}

export function AiAndQrScanner({
  role,
  vendors,
  inventory,
  onSaveScannedItem,
  onLogScanActivity,
}: AiAndQrScannerProps) {
  const [activeTab, setActiveTab] = useState<'ai' | 'qr'>('ai');

  // --- AI Plastic Scanner State ---
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [description, setDescription] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState<string>(vendors[0]?.id || '');
  const [monthlyUnitsInput, setMonthlyUnitsInput] = useState<string>('5000');
  const [categoryInput, setCategoryInput] = useState<ProductCategory>('Beverage Cups');
  const [scanning, setScanning] = useState(false);
  const [preparingImage, setPreparingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // --- QR Code Scanner State ---
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [qrInputCode, setQrInputCode] = useState('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrResult, setQrResult] = useState<QrLookupResult | null>(null);
  const [generatedQrs, setGeneratedQrs] = useState<
    Array<{ code: string; label: string; sublabel: string; dataUrl: string }>
  >([]);

  const vendorMetrics = computeVendorMetrics(vendors, inventory);

  // Generate sample QR codes for quick testing & downloading
  useEffect(() => {
    const targets = [
      ...inventory.slice(0, 3).map((item) => ({
        code: `ECO:SKU:${item.sku}`,
        label: item.name,
        sublabel: `Item · ${item.resinCode}`,
      })),
      ...vendors.slice(0, 2).map((v) => ({
        code: `ECO:VENDOR:${v.id}`,
        label: v.name,
        sublabel: `Shop Badge · ${v.location}`,
      })),
    ];

    Promise.all(
      targets.map(async (t) => ({
        ...t,
        dataUrl: await QRCode.toDataURL(t.code, {
          width: 180,
          margin: 1,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        }),
      }))
    )
      .then(setGeneratedQrs)
      .catch(() => {
        // ignore QR generation errors
      });
  }, [inventory, vendors]);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const resolveQrPayload = (rawPayload: string) => {
    const trimmed = rawPayload.trim();
    if (!trimmed) {
      setQrError('Enter or scan a valid EcoTrack QR code.');
      return;
    }
    setQrError(null);

    if (trimmed.toUpperCase().startsWith('ECO:SKU:')) {
      const sku = trimmed.slice(8).trim().toUpperCase();
      const product = inventory.find((i) => i.sku.toUpperCase() === sku);
      const vendor = product
        ? vendors.find((v) => v.id === product.vendorId)
        : undefined;
      if (product) {
        setQrResult({ rawCode: trimmed, kind: 'product', product, vendor });
        onLogScanActivity(
          'QR Scan',
          `Scanned QR for ${product.name} (${product.sku}) — ${getStatusDisplayLabel(product.complianceStatus)}`
        );
        return;
      }
    }

    if (trimmed.toUpperCase().startsWith('ECO:VENDOR:')) {
      const vendorId = trimmed.slice(11).trim();
      const vm = vendorMetrics.find(
        (m) =>
          m.vendor.id.toLowerCase() === vendorId.toLowerCase() ||
          m.vendor.name.toLowerCase() === vendorId.toLowerCase()
      );
      if (vm) {
        const items = inventory.filter((i) => i.vendorId === vm.vendor.id);
        setQrResult({
          rawCode: trimmed,
          kind: 'vendor',
          vendor: vm.vendor,
          vendorStats: {
            complianceRate: vm.complianceRate,
            totalEcoPoints: vm.totalEcoPoints,
            nonCompliantCount: vm.nonCompliantCount,
            items,
          },
        });
        onLogScanActivity(
          'QR Scan',
          `Checked shop QR for ${vm.vendor.name} (${vm.complianceRate}% plastic-free)`
        );
        return;
      }
    }

    // Fallback: direct item ID match
    const directProduct = inventory.find(
      (i) => i.sku.toUpperCase() === trimmed.toUpperCase()
    );
    if (directProduct) {
      const vendor = vendors.find((v) => v.id === directProduct.vendorId);
      setQrResult({ rawCode: trimmed, kind: 'product', product: directProduct, vendor });
      onLogScanActivity(
        'QR Scan',
        `Scanned item ${directProduct.sku} — ${getStatusDisplayLabel(directProduct.complianceStatus)}`
      );
      return;
    }

    setQrResult({ rawCode: trimmed, kind: 'unknown' });
    setQrError(
      `QR code "${trimmed}" was read, but it did not match a saved campus item or shop badge.`
    );
  };

  useEffect(() => {
    if (!cameraActive || !streamRef.current) return;
    const video = videoRef.current;
    if (video) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }

    scanTimerRef.current = window.setInterval(() => {
      const currentVideo = videoRef.current;
      const canvas = canvasRef.current;
      if (!currentVideo || !canvas || currentVideo.readyState < 2) return;
      if (!currentVideo.videoWidth || !currentVideo.videoHeight) return;
      canvas.width = currentVideo.videoWidth;
      canvas.height = currentVideo.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(currentVideo, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);
      if (decoded?.data) {
        stopCamera();
        setQrInputCode(decoded.data);
        resolveQrPayload(decoded.data);
      }
    }, 350);

    return () => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
        scanTimerRef.current = null;
      }
    };
  }, [cameraActive]);

  const handleStartCamera = async () => {
    setQrError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrError(
        'Camera access is unavailable in this browser. Upload a QR image or test with the campus QR codes below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setQrError(
        'Camera permission was denied or no camera was found. Upload a QR code image or click any sample QR card.'
      );
      stopCamera();
    }
  };

  const handleQrImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrError(null);

    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data) {
          setQrInputCode(decoded.data);
          resolveQrPayload(decoded.data);
        } else {
          setQrError(
            'No QR code was found in that photo. Try a closer picture or type the item code below.'
          );
        }
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setQrError('Failed to decode the uploaded image file.');
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const readBlobAsDataUrl = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Unable to read image file.'));
      reader.readAsDataURL(blob);
    });

  const normalizeImageToJpeg = async (
    file: Blob,
    fallbackMime: string
  ): Promise<{ dataUrl: string; mimeType: string }> => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Unsupported image format.'));
        el.src = objectUrl;
      });
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return {
          dataUrl: canvas.toDataURL('image/jpeg', 0.85),
          mimeType: 'image/jpeg',
        };
      }
    } catch {
      // Fallback to raw data URL for standard formats if canvas fails
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
    const rawDataUrl = await readBlobAsDataUrl(file);
    const mime = fallbackMime.startsWith('image/') ? fallbackMime : 'image/jpeg';
    return { dataUrl: rawDataUrl, mimeType: mime };
  };

  // --- AI Scanner Handlers ---
  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif|bmp|avif)$/i.test(file.name);
    if (!looksLikeImage) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('Image size must be under 15 MB.');
      return;
    }

    setError(null);
    setResult(null);
    setSavedNotice(null);
    setPreparingImage(true);

    try {
      const normalized = await normalizeImageToJpeg(file, file.type || 'image/jpeg');
      setPreviewUrl(normalized.dataUrl);
      setImageBase64(normalized.dataUrl);
      setImageMimeType(normalized.mimeType);
    } catch {
      setError('Could not load this image file. Try a JPG or PNG photo.');
    } finally {
      setPreparingImage(false);
    }
  };

  const handleLoadSample = async (sample: (typeof SAMPLE_SCAN_ITEMS)[number]) => {
    setError(null);
    setResult(null);
    setSavedNotice(null);
    setDescription(sample.description);
    setPreviewUrl(sample.imageUrl);
    setImageBase64(null);
    setPreparingImage(true);

    try {
      const resp = await fetch(sample.imageUrl);
      if (!resp.ok) throw new Error('Sample image unavailable');
      const blob = await resp.blob();
      const dataUrl = await readBlobAsDataUrl(blob);
      setImageBase64(dataUrl);
      setImageMimeType(
        blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg'
      );
    } catch {
      setImageBase64(null);
    } finally {
      setPreparingImage(false);
    }
  };

  const effectiveVendorId = vendors.some((v) => v.id === selectedVendorId)
    ? selectedVendorId
    : vendors[0]?.id || '';

  const handleRunAiScan = async (e: FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);

    if (!imageBase64 && description.trim().length < 3) {
      setError(
        'Upload a packaging photo, select a sample item, or enter a product description.'
      );
      return;
    }

    setScanning(true);
    setError(null);

    try {
      const vendor = vendors.find((v) => v.id === effectiveVendorId);
      const scanData = await scanProductWithAi({
        imageBase64: imageBase64 || undefined,
        mimeType: imageMimeType,
        description: description.trim() || undefined,
        vendorName: vendor?.name,
      });
      setResult(scanData);
      onLogScanActivity(
        'AI Scan',
        `Checked "${scanData.productName}" (${scanData.resinCode}) — ${getStatusDisplayLabel(scanData.complianceStatus)}`
      );
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to check that item right now. Please try again.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleAddToInventory = () => {
    if (!result) return;
    const vendor = vendors.find((v) => v.id === effectiveVendorId);
    if (!effectiveVendorId || !vendor) {
      setError(
        'Approve at least one campus shop first (via Shop Proposals) before saving items to a shop list.'
      );
      return;
    }
    const units = Number(monthlyUnitsInput);
    if (!Number.isFinite(units) || units <= 0) {
      setError('Enter how many are used per month (more than 0) before saving.');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const skuPrefix = vendor.name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3);
    const skuRand = Math.floor(100 + Math.random() * 900);

    onSaveScannedItem({
      vendorId: vendor.id,
      sku: `${skuPrefix}-SCN-${skuRand}`,
      name: result.productName,
      category: categoryInput,
      material: result.detectedMaterial,
      resinCode: result.resinCode,
      isSingleUsePlastic: result.isSingleUsePlastic,
      monthlyUnits: Math.round(units),
      unitWeightGrams: Math.max(1, Number(result.estimatedPlasticGramsPerUnit) || 10),
      unitCostUsd: 4.5,
      complianceStatus: result.complianceStatus,
      auditNotes: `Photo Check (${result.confidence}% sure): ${result.policyAnalysis}`,
      lastChecked: today,
    });

    setSavedNotice(
      `Saved "${result.productName}" to ${vendor.name} eligibility list.`
    );
  };

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header + Mode Switch */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Photo & QR Code Scanner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload a photo of a cup, box, or bag to see what it is made of, or scan a
            QR sticker to check if an item is eligible.
          </p>
        </div>

        <div
          className="grid w-full grid-cols-2 items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800 sm:inline-flex sm:w-auto shrink-0"
          role="tablist"
          aria-label="Scanner mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai'}
            onClick={() => {
              stopCamera();
              setActiveTab('ai');
            }}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-3.5 ${
              activeTab === 'ai'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Photo Check</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'qr'}
            onClick={() => setActiveTab('qr')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-3.5 ${
              activeTab === 'qr'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>QR Scan</span>
          </button>
        </div>
      </div>

      {activeTab === 'ai' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: AI Scanner Form */}
          <form
            onSubmit={handleRunAiScan}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-5"
            noValidate
          >
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                1. Photo of Cup, Box, or Bag
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
                id="scanner-file-input"
              />

              {previewUrl ? (
                <div className="relative mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                  {!brokenImages[previewUrl] ? (
                    <img
                      src={previewUrl}
                      alt="Selected packaging preview"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [previewUrl]: true }))
                      }
                      className="h-52 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-52 flex-col items-center justify-center bg-emerald-50/50 text-slate-500 dark:bg-emerald-950/30 dark:text-slate-400">
                      <ImageIcon className="h-8 w-8 text-emerald-700 dark:text-emerald-400" />
                      <span className="mt-2 text-xs">Image preview loaded</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewUrl(null);
                      setImageBase64(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="absolute right-2 top-2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-700 shadow-xs hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800 sm:min-h-[36px] sm:min-w-[36px]"
                    aria-label="Remove image"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="scanner-file-input"
                  className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-7 text-center transition-colors hover:border-emerald-600 hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30"
                >
                  <Upload className="h-7 w-7 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    Upload a photo
                  </span>
                  <span className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    PNG, JPG, or WebP up to 10 MB
                  </span>
                </label>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Or try a sample item:
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {SAMPLE_SCAN_ITEMS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample)}
                    className={`overflow-hidden rounded-lg border text-left transition-colors ${
                      previewUrl === sample.imageUrl
                        ? 'border-emerald-700 bg-emerald-50/60 dark:border-emerald-500 dark:bg-emerald-950/50'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="h-16 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                      {!brokenImages[sample.imageUrl] ? (
                        <img
                          src={sample.imageUrl}
                          alt={sample.label}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [sample.imageUrl]: true,
                            }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Camera className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="p-2">
                      <p className="truncate text-[11px] font-medium text-slate-900 dark:text-slate-100">
                        {sample.label}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="scanner-description"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                2. Describe the Item or Stamp (Optional)
              </label>
              <textarea
                id="scanner-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="For example: white styro cup, clear plastic cup #1, or brown paper box..."
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="scanner-vendor"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
              >
                3. Which Campus Shop?
              </label>
              <select
                id="scanner-vendor"
                value={effectiveVendorId}
                onChange={(e) => setSelectedVendorId(e.target.value)}
                className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {vendors.length === 0 ? (
                  <option value="">No approved campus shops yet (scan still works)</option>
                ) : (
                  vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.location})
                    </option>
                  ))
                )}
              </select>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={scanning || preparingImage}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {scanning || preparingImage ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ScanLine className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {preparingImage
                  ? 'Getting Photo Ready...'
                  : scanning
                    ? 'Checking Item with AI...'
                    : 'Scan & Check Material'}
              </span>
            </button>
          </form>

          {/* Right: Structured AI Scan Results */}
          <div
            ref={resultsRef}
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-7"
          >
            {scanning ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                  Checking what this is made of & campus rules...
                </p>
              </div>
            ) : !result ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400">
                  <ScanLine className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ready to Check an Item
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
                  Pick a sample item or upload a photo to see if it uses throwaway
                  plastic and get easy plastic-free swaps.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {result.resinCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{result.confidence}% match</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        ~{result.estimatedPlasticGramsPerUnit}g each
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                      {result.productName}
                    </h2>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {result.detectedMaterial}
                    </p>
                  </div>
                  <StatusBadge status={result.complianceStatus} />
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Campus Rule Check
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {result.policyAnalysis}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Plastic-Free Alternatives
                  </h3>
                  {(result.recommendations ?? []).length === 0 ? (
                    <p className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                      No replacement suggestions came back for this item. Try adding a
                      short note or check the Green Swaps page.
                    </p>
                  ) : (
                    <div className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {(result.recommendations ?? []).map((rec, idx) => (
                        <div key={idx} className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {rec.name}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-400">
                                {rec.material} · {rec.certification}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="font-mono text-sm font-semibold text-emerald-800 dark:text-emerald-400 tabular-nums">
                                ₱{Number(rec.estimatedUnitCostUsd || 0).toFixed(2)} each
                              </span>
                              <p className="text-xs text-slate-600 dark:text-slate-400">
                                {rec.costDeltaNote}
                              </p>
                            </div>
                          </div>
                          <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                            <Leaf
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                            <span>{rec.environmentalBenefit}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {role !== 'student' && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Save to Shop Eligibility Checklist
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="scanner-item-category"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Item Type
                        </label>
                        <select
                          id="scanner-item-category"
                          value={categoryInput}
                          onChange={(e) =>
                            setCategoryInput(e.target.value as ProductCategory)
                          }
                          className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="Beverage Cups">Beverage Cups</option>
                          <option value="Food Containers">Food Containers</option>
                          <option value="Cutlery & Straws">Cutlery & Straws</option>
                          <option value="Bags & Wrap">Bags & Wrap</option>
                          <option value="Condiments & Lids">Condiments & Lids</option>
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="scanner-monthly-units"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Monthly Amount
                        </label>
                        <input
                          id="scanner-monthly-units"
                          type="number"
                          min="1"
                          value={monthlyUnitsInput}
                          onChange={(e) => setMonthlyUnitsInput(e.target.value)}
                          className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          disabled={vendors.length === 0}
                          onClick={handleAddToInventory}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Save Item</span>
                        </button>
                      </div>
                    </div>
                    {vendors.length === 0 && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                        To save this item into a shop checklist, a Shop Manager must apply and
                        be accepted by a Campus Manager first.
                      </p>
                    )}
                    {savedNotice && (
                      <p
                        role="status"
                        className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        <span>{savedNotice}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* --- QR Code Scanner Tab --- */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Camera / File QR Decoder & Manual Lookup */}
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Scan an Item or Shop QR Code
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Use your camera, upload a QR photo, or type an item code below.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={handleStartCamera}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  <span>Start Camera Scan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                >
                  <VideoOff className="h-4 w-4" aria-hidden="true" />
                  <span>Stop Camera</span>
                </button>
              )}

              <input
                ref={qrFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleQrImageUpload}
                className="sr-only"
                id="qr-upload-input"
              />
              <label
                htmlFor="qr-upload-input"
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                <span>Upload QR Photo</span>
              </label>
            </div>

            {cameraActive && (
              <div className="overflow-hidden rounded-xl border border-emerald-200 bg-slate-900 dark:border-emerald-800">
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className="h-52 w-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                resolveQrPayload(qrInputCode);
              }}
              className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800"
            >
              <label
                htmlFor="manual-qr-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Type Item Code or QR Text
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-qr-input"
                  type="text"
                  value={qrInputCode}
                  onChange={(e) => setQrInputCode(e.target.value)}
                  placeholder="e.g. ECO:SKU:BLC-CUP-16"
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-700 dark:hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  Check
                </button>
              </div>
            </form>

            {qrError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
                <span>{qrError}</span>
              </div>
            )}

            {/* Quick Scannable Campus QR Labels */}
            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Campus QR Stickers (Click to Test)
              </p>
              {generatedQrs.length === 0 ? (
                <p className="mt-2.5 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
                  QR stickers will appear here once shops are approved and eligibility checks are saved.
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {generatedQrs.map((qr) => (
                    <div
                      key={qr.code}
                      className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5 hover:border-emerald-300 dark:border-slate-800 dark:hover:border-emerald-700"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setQrInputCode(qr.code);
                          resolveQrPayload(qr.code);
                        }}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <img
                          src={qr.dataUrl}
                          alt={`QR code for ${qr.label}`}
                          className="h-12 w-12 rounded border border-slate-100 bg-white dark:border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {qr.label}
                          </p>
                          <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                            {qr.sublabel}
                          </p>
                        </div>
                      </button>
                      <a
                        href={qr.dataUrl}
                        download={`${qr.code.replace(/:/g, '-')}.png`}
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        aria-label={`Download QR sticker for ${qr.label}`}
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: QR Compliance Verification Result */}
          <div
            aria-live="polite"
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-7"
          >
            {!qrResult || qrResult.kind === 'unknown' ? (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center sm:min-h-[360px]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400">
                  <QrCode className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                  Scan a Campus Item or Shop QR Sticker
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
                  Click any QR sticker on the left, upload a QR photo, or use your
                  camera to see right away if an item is eligible.
                </p>
              </div>
            ) : qrResult.kind === 'product' && qrResult.product ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                      QR Matched · {qrResult.rawCode}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {qrResult.product.name}
                    </h2>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {qrResult.vendor?.name || 'Campus Shop'} ·{' '}
                      {qrResult.product.category}
                    </p>
                  </div>
                  <StatusBadge status={qrResult.product.complianceStatus} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">Label</span>
                    <span className="mt-0.5 block text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {qrResult.product.resinCode}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">
                      Throwaway Plastic?
                    </span>
                    <span
                      className={`mt-0.5 block text-sm font-semibold ${
                        qrResult.product.isSingleUsePlastic
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-emerald-800 dark:text-emerald-400'
                      }`}
                    >
                      {qrResult.product.isSingleUsePlastic ? 'Yes (Needs Swap)' : 'No'}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">
                      Used Per Month
                    </span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {qrResult.product.monthlyUnits.toLocaleString()}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">Last Checked</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {qrResult.product.lastChecked}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Material & Notes
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                    <strong>{qrResult.product.material}:</strong>{' '}
                    {qrResult.product.auditNotes}
                  </p>
                </div>
              </div>
            ) : qrResult.kind === 'vendor' && qrResult.vendor && qrResult.vendorStats ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                      Shop QR Badge · {qrResult.rawCode}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {qrResult.vendor.name}
                    </h2>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {qrResult.vendor.location} · {qrResult.vendor.department}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-xl font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                      {qrResult.vendorStats.totalEcoPoints} pts
                    </span>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Total EcoPoints</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">
                      Eligible Share
                    </span>
                    <span className="mt-0.5 block font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {qrResult.vendorStats.complianceRate}%
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">Checked Items</span>
                    <span className="mt-0.5 block font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {qrResult.vendorStats.items.length}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <span className="block text-xs text-slate-600 dark:text-slate-400">
                      Items Needing Swap
                    </span>
                    <span className="mt-0.5 block font-mono text-base font-semibold text-red-700 dark:text-red-400 tabular-nums">
                      {qrResult.vendorStats.nonCompliantCount}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Shop Eligibility List
                  </h3>
                  <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {(qrResult.vendorStats?.items ?? []).map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-3 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {it.name}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {it.sku} · {it.resinCode}
                          </p>
                        </div>
                        <StatusBadge status={it.complianceStatus} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
