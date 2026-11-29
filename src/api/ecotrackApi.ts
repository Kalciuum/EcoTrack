import {
  AiAlternativeReport,
  ComplianceCheckResult,
  InventoryAuditResult,
  InventoryItem,
  ScanResult,
  SustainabilityBrief,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string })?.error || `Request failed with status ${res.status}`
    );
  }
  return data as T;
}

export function scanProductWithAi(payload: {
  imageBase64?: string;
  mimeType?: string;
  description?: string;
  vendorName?: string;
}): Promise<ScanResult> {
  return postJson<ScanResult>('/api/ai/scan-product', payload);
}

export function analyzeInventoryWithAi(payload: {
  scopeLabel: string;
  items: InventoryItem[];
}): Promise<InventoryAuditResult> {
  return postJson<InventoryAuditResult>('/api/ai/analyze-inventory', payload);
}

export function checkComplianceWithAi(payload: {
  itemName: string;
  material: string;
  resinCode: string;
  category: string;
  vendorName: string;
  usageContext?: string;
}): Promise<ComplianceCheckResult> {
  return postJson<ComplianceCheckResult>('/api/ai/check-compliance', payload);
}

export function recommendAlternativesWithAi(payload: {
  itemName: string;
  currentMaterial: string;
  monthlyUnits: number;
  currentUnitCost: number;
  budgetPriority?: string;
}): Promise<AiAlternativeReport> {
  return postJson<AiAlternativeReport>('/api/ai/recommend-alternatives', payload);
}

export function generateReportWithAi(payload: {
  timeframe: string;
  focusArea: string;
  metrics: Record<string, unknown>;
}): Promise<SustainabilityBrief> {
  return postJson<SustainabilityBrief>('/api/ai/generate-report', payload);
}

export function askSustainabilityAssistant(payload: {
  message: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  campusContext: string;
}): Promise<{ reply: string }> {
  return postJson<{ reply: string }>('/api/ai/assistant', payload);
}
