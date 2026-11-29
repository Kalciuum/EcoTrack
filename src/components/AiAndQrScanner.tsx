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
  Vendor,
} from '../types';
import { computeVendorMetrics } from '../utils/ecoPoints';
import { StatusBadge } from './StatusBadge';

interface AiAndQrScannerProps {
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
  vendors,
  inventory,
  onSaveScannedItem,
  onLogScanActivity,
}: AiAndQrScannerProps) {
  const [activeTab, setActiveTab] = useState<'ai' | 'qr'>('ai');

  // --- AI Plastic Scanner State ---
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [description, setDescription] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState<string>(vendors[0]?.id || '');
  const [monthlyUnitsInput, setMonthlyUnitsInput] = useState<string>('5000');
  const [categoryInput, setCategoryInput] = useState<ProductCategory>('Beverage Cups');
  const [scanning, setScanning] = useState(false);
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
        sublabel: `Product SKU · ${item.resinCode}`,
      })),
      ...vendors.slice(0, 2).map((v) => ({
        code: `ECO:VENDOR:${v.id}`,
        label: v.name,
        sublabel: `Vendor Badge · ${v.location}`,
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
          `Scanned QR for ${product.name} (${product.sku}) — ${product.complianceStatus}`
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
          `Verified vendor QR for ${vm.vendor.name} (${vm.complianceRate}% compliant)`
        );
        return;
      }
    }

    // Fallback: direct SKU or Vendor name match
    const directProduct = inventory.find(
      (i) => i.sku.toUpperCase() === trimmed.toUpperCase()
    );
    if (directProduct) {
      const vendor = vendors.find((v) => v.id === directProduct.vendorId);
      setQrResult({ rawCode: trimmed, kind: 'product', product: directProduct, vendor });
      onLogScanActivity(
        'QR Scan',
        `Scanned SKU ${directProduct.sku} — ${directProduct.complianceStatus}`
      );
      return;
    }

    setQrResult({ rawCode: trimmed, kind: 'unknown' });
    setQrError(
      `QR code "${trimmed}" was decoded, but did not match a registered campus SKU or vendor badge.`
    );
  };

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

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        scanTimerRef.current = window.setInterval(() => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState !== 4) return;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height);
          if (decoded?.data) {
            stopCamera();
            setQrInputCode(decoded.data);
            resolveQrPayload(decoded.data);
          }
        }, 350);
      }, 150);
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
            'No QR code could be detected in the uploaded image. Try a clearer crop or enter the SKU directly.'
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

  // --- AI Scanner Handlers ---
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be under 10 MB.');
      return;
    }

    setError(null);
    setResult(null);
    setSavedNotice(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPreviewUrl(dataUrl);
      setImageBase64(dataUrl);
      setImageMimeType(file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = async (sample: (typeof SAMPLE_SCAN_ITEMS)[number]) => {
    setError(null);
    setResult(null);
    setSavedNotice(null);
    setDescription(sample.description);
    setPreviewUrl(sample.imageUrl);

    try {
      const resp = await fetch(sample.imageUrl);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageBase64(reader.result as string);
        setImageMimeType(blob.type || 'image/jpeg');
      };
      reader.readAsDataURL(blob);
    } catch {
      setImageBase64(null);
    }
  };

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
      const vendor = vendors.find((v) => v.id === selectedVendorId);
      const scanData = await scanProductWithAi({
        imageBase64: imageBase64 || undefined,
        mimeType: imageMimeType,
        description: description.trim() || undefined,
        vendorName: vendor?.name,
      });
      setResult(scanData);
      onLogScanActivity(
        'AI Scan',
        `Identified "${scanData.productName}" (${scanData.resinCode}) — ${scanData.complianceStatus}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to scan packaging item with Gemini AI.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleAddToInventory = () => {
    if (!result) return;
    const units = Number(monthlyUnitsInput);
    if (!Number.isFinite(units) || units <= 0) {
      setError('Enter a valid monthly unit estimate (> 0) before adding to inventory.');
      return;
    }

    const vendor = vendors.find((v) => v.id === selectedVendorId);
    const today = new Date().toISOString().slice(0, 10);
    const skuPrefix = (vendor?.name || 'ECO')
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3);
    const skuRand = Math.floor(100 + Math.random() * 900);

    onSaveScannedItem({
      vendorId: selectedVendorId || vendors[0]?.id || 'v-1',
      sku: `${skuPrefix}-SCN-${skuRand}`,
      name: result.productName,
      category: categoryInput,
      material: result.detectedMaterial,
      resinCode: result.resinCode,
      isSingleUsePlastic: result.isSingleUsePlastic,
      monthlyUnits: Math.round(units),
      unitWeightGrams: Math.max(1, Number(result.estimatedPlasticGramsPerUnit) || 10),
      unitCostUsd: 0.1,
      complianceStatus: result.complianceStatus,
      auditNotes: `AI Scan (${result.confidence}% confidence): ${result.policyAnalysis}`,
      lastChecked: today,
    });

    setSavedNotice(
      `Added "${result.productName}" to ${vendor?.name || 'vendor'} inventory.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switch */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            AI Plastic & QR Code Scanner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Identify packaging materials with Gemini AI vision or scan product & vendor
            QR codes for instant compliance verification.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg bg-slate-100 p-1 sm:inline-flex sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setActiveTab('ai');
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3.5 ${
              activeTab === 'ai'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI Scanner</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('qr')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:px-3.5 ${
              activeTab === 'qr'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>QR Scanner</span>
          </button>
        </div>
      </div>

      {activeTab === 'ai' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: AI Scanner Form */}
          <form
            onSubmit={handleRunAiScan}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5"
            noValidate
          >
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                1. Packaging Image Upload
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
                id="scanner-file-input"
              />

              {previewUrl ? (
                <div className="relative mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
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
                    <div className="flex h-52 flex-col items-center justify-center bg-emerald-50/50 text-slate-500">
                      <ImageIcon className="h-8 w-8 text-emerald-700" />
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
                    className="absolute right-2.5 top-2.5 rounded-lg border border-slate-200 bg-white/95 p-1.5 text-slate-700 shadow-xs hover:bg-white"
                    aria-label="Remove image"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="scanner-file-input"
                  className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-7 text-center transition-colors hover:border-emerald-600 hover:bg-emerald-50/30"
                >
                  <Upload className="h-7 w-7 text-emerald-700" />
                  <span className="mt-2 text-sm font-medium text-slate-900">
                    Upload packaging photo
                  </span>
                  <span className="mt-1 text-xs text-slate-500">
                    PNG, JPG, or WebP up to 10 MB
                  </span>
                </label>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">
                Or test with a campus sample item:
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {SAMPLE_SCAN_ITEMS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample)}
                    className={`overflow-hidden rounded-lg border text-left transition-colors ${
                      previewUrl === sample.imageUrl
                        ? 'border-emerald-700 bg-emerald-50/60'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="h-16 w-full overflow-hidden bg-slate-100">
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
                          <Camera className="h-4 w-4 text-slate-400" />
                        </div>
                      )}
                    </div>
                    <div className="p-2">
                      <p className="truncate text-[11px] font-medium text-slate-900">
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
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                2. Item Description / Stamp Notes
              </label>
              <textarea
                id="scanner-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the item, resin stamp (#1 PET, #6 PS, PLA), or SKU label..."
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="scanner-vendor"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                3. Target Vendor Context
              </label>
              <select
                id="scanner-vendor"
                value={selectedVendorId}
                onChange={(e) => setSelectedVendorId(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.location})
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={scanning}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {scanning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ScanLine className="h-4 w-4" />
              )}
              <span>
                {scanning
                  ? 'Analyzing Packaging with Gemini AI...'
                  : 'Scan & Identify Material'}
              </span>
            </button>
          </form>

          {/* Right: Structured AI Scan Results */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
            {scanning ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-700" />
                <p className="mt-3 text-sm font-medium text-slate-900">
                  Inspecting polymer composition & campus compliance...
                </p>
              </div>
            ) : !result ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <ScanLine className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  Ready for Packaging Identification
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Select a sample item or upload a packaging photo to identify resin codes
                  and receive certified sustainable alternatives.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800">
                        {result.resinCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{result.confidence}% confidence</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        ~{result.estimatedPlasticGramsPerUnit}g/unit
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">
                      {result.productName}
                    </h2>
                    <p className="text-sm text-slate-600">{result.detectedMaterial}</p>
                  </div>
                  <StatusBadge status={result.complianceStatus} />
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Campus Policy Assessment
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {result.policyAnalysis}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Recommended Sustainable Alternatives
                  </h3>
                  <div className="mt-2.5 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {result.recommendations.map((rec, idx) => (
                      <div key={idx} className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {rec.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {rec.material} · {rec.certification}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                              ${rec.estimatedUnitCostUsd.toFixed(3)}/unit
                            </span>
                            <p className="text-[11px] text-slate-500">{rec.costDeltaNote}</p>
                          </div>
                        </div>
                        <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-700">
                          <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          <span>{rec.environmentalBenefit}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-semibold text-slate-800">
                    Log Scanned Packaging to Vendor Inventory
                  </p>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Category
                      </label>
                      <select
                        value={categoryInput}
                        onChange={(e) =>
                          setCategoryInput(e.target.value as ProductCategory)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-700 focus:outline-none"
                      >
                        <option value="Beverage Cups">Beverage Cups</option>
                        <option value="Food Containers">Food Containers</option>
                        <option value="Cutlery & Straws">Cutlery & Straws</option>
                        <option value="Bags & Wrap">Bags & Wrap</option>
                        <option value="Condiments & Lids">Condiments & Lids</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Est. Monthly Units
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={monthlyUnitsInput}
                        onChange={(e) => setMonthlyUnitsInput(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={handleAddToInventory}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add to Inventory</span>
                      </button>
                    </div>
                  </div>
                  {savedNotice && (
                    <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      <span>{savedNotice}</span>
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* --- QR Code Scanner Tab --- */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Camera / File QR Decoder & Manual Lookup */}
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Scan Product or Vendor QR Code
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Use your device camera, upload a QR image, or enter a QR code payload.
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
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Upload QR Image</span>
              </label>
            </div>

            {cameraActive && (
              <div className="overflow-hidden rounded-xl border border-emerald-200 bg-slate-900">
                <video
                  ref={videoRef}
                  playsInline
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
              className="space-y-2 border-t border-slate-100 pt-4"
            >
              <label
                htmlFor="manual-qr-input"
                className="block text-xs font-medium text-slate-700"
              >
                Manual QR Payload / SKU Lookup
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-qr-input"
                  type="text"
                  value={qrInputCode}
                  onChange={(e) => setQrInputCode(e.target.value)}
                  placeholder="e.g. ECO:SKU:BLC-PET-16"
                  className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Check
                </button>
              </div>
            </form>

            {qrError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>{qrError}</span>
              </div>
            )}

            {/* Quick Scannable Campus QR Labels */}
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-700">
                Campus Product & Vendor QR Codes (Click to Scan)
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {generatedQrs.map((qr) => (
                  <div
                    key={qr.code}
                    className="flex items-center gap-3 rounded-lg border border-slate-200 p-2.5 hover:border-emerald-300"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setQrInputCode(qr.code);
                        resolveQrPayload(qr.code);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <img
                        src={qr.dataUrl}
                        alt={`QR code for ${qr.label}`}
                        className="h-12 w-12 rounded border border-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {qr.label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {qr.sublabel}
                        </p>
                      </div>
                    </button>
                    <a
                      href={qr.dataUrl}
                      download={`${qr.code.replace(/:/g, '-')}.png`}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={`Download QR code for ${qr.label}`}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: QR Compliance Verification Result */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            {!qrResult || qrResult.kind === 'unknown' ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <QrCode className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  Scan a Campus Packaging or Vendor QR Code
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Click any campus QR badge on the left, upload a QR code photo, or use
                  your camera to inspect plastic compliance in real time.
                </p>
              </div>
            ) : qrResult.kind === 'product' && qrResult.product ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-mono text-xs text-slate-500">
                      QR Verified · {qrResult.rawCode}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      {qrResult.product.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {qrResult.vendor?.name || 'Campus Vendor'} ·{' '}
                      {qrResult.product.category}
                    </p>
                  </div>
                  <StatusBadge status={qrResult.product.complianceStatus} />
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">Resin Code</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-900">
                      {qrResult.product.resinCode}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">
                      Single-Use Plastic
                    </span>
                    <span
                      className={`mt-0.5 block text-sm font-semibold ${
                        qrResult.product.isSingleUsePlastic
                          ? 'text-red-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {qrResult.product.isSingleUsePlastic ? 'Yes (Flagged)' : 'No'}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">
                      Monthly Volume
                    </span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {qrResult.product.monthlyUnits.toLocaleString()}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">Last Audit</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {qrResult.product.lastChecked}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Material & Compliance Notes
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-700">
                    <strong>{qrResult.product.material}:</strong>{' '}
                    {qrResult.product.auditNotes}
                  </p>
                </div>
              </div>
            ) : qrResult.kind === 'vendor' && qrResult.vendor && qrResult.vendorStats ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-mono text-xs text-slate-500">
                      Vendor QR Badge · {qrResult.rawCode}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      {qrResult.vendor.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {qrResult.vendor.location} · {qrResult.vendor.department}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                      {qrResult.vendorStats.totalEcoPoints} pts
                    </span>
                    <p className="text-xs text-slate-500">Total EcoPoints</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">
                      Compliance Rate
                    </span>
                    <span className="mt-0.5 block font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {qrResult.vendorStats.complianceRate}%
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">Active SKUs</span>
                    <span className="mt-0.5 block font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {qrResult.vendorStats.items.length}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <span className="block text-[11px] text-slate-500">
                      Flagged Items
                    </span>
                    <span className="mt-0.5 block font-mono text-base font-semibold text-red-700 tabular-nums">
                      {qrResult.vendorStats.nonCompliantCount}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Vendor Packaging Roster
                  </h3>
                  <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {qrResult.vendorStats.items.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-3 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {it.name}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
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
