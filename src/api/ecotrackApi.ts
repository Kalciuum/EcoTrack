import {
  AiAlternativeReport,
  AuthStatusInfo,
  ComplianceCheckResult,
  InventoryAuditResult,
  InventoryItem,
  ManagedAccount,
  ScanResult,
  SustainabilityBrief,
  UserRole,
} from '../types';

// Held strictly in JS memory — never persisted to localStorage or sessionStorage
let activeBearerToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  activeBearerToken = token;
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (activeBearerToken) {
    headers.Authorization = `Bearer ${activeBearerToken}`;
  }
  return headers;
}

async function requestJson<T>(
  url: string,
  method: 'GET' | 'POST' | 'DELETE',
  body?: unknown,
  timeoutMs = 45000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: authHeaders(
        body !== undefined ? { 'Content-Type': 'application/json' } : undefined
      ),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string })?.error || `Request failed with status ${res.status}`
      );
    }
    return (data && typeof data === 'object' ? data : {}) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The request took too long. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  return requestJson<T>(url, 'POST', body, 45000);
}

export async function fetchAuthStatus(): Promise<AuthStatusInfo> {
  return requestJson<AuthStatusInfo>('/api/auth/status', 'GET', undefined, 10000);
}

export async function bootstrapAdminAccount(payload: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: ManagedAccount }> {
  return requestJson('/api/auth/bootstrap-admin', 'POST', payload, 15000);
}

export async function registerAccount(payload: {
  fullName: string;
  email: string;
  password: string;
  role: Exclude<UserRole, 'superadmin'>;
  organization: string;
  applicationReason: string;
}): Promise<{
  status: 'Pending' | 'Approved';
  message: string;
  token?: string;
  user?: ManagedAccount;
  account?: ManagedAccount;
}> {
  return requestJson('/api/auth/register', 'POST', payload, 15000);
}

export async function loginAccount(payload: {
  identifier: string;
  password: string;
  expectedRole?: UserRole;
  loginAsAdmin?: boolean;
}): Promise<{ token: string; user: ManagedAccount }> {
  return requestJson('/api/auth/login', 'POST', payload, 15000);
}

export async function fetchManagedAccounts(): Promise<{
  accounts: ManagedAccount[];
}> {
  return requestJson('/api/admin/accounts', 'GET', undefined, 15000);
}

export async function reviewManagedAccount(
  accountId: string,
  decision: 'Approved' | 'Declined',
  reviewNotes?: string
): Promise<{ account: ManagedAccount }> {
  return requestJson(
    `/api/admin/accounts/${encodeURIComponent(accountId)}/review`,
    'POST',
    { decision, reviewNotes },
    15000
  );
}

export async function deleteManagedAccount(
  accountId: string
): Promise<{ deleted: boolean; id: string }> {
  return requestJson(
    `/api/admin/accounts/${encodeURIComponent(accountId)}`,
    'DELETE',
    undefined,
    15000
  );
}

function asArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

function asNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export async function scanProductWithAi(payload: {
  imageBase64?: string;
  mimeType?: string;
  description?: string;
  vendorName?: string;
}): Promise<ScanResult> {
  const raw = await postJson<Partial<ScanResult>>('/api/ai/scan-product', payload);
  return {
    productName: raw.productName || payload.description || 'Identified Packaging Item',
    detectedMaterial: raw.detectedMaterial || 'Unspecified Material',
    resinCode: raw.resinCode || 'Unspecified',
    isSingleUsePlastic:
      typeof raw.isSingleUsePlastic === 'boolean' ? raw.isSingleUsePlastic : true,
    complianceStatus: raw.complianceStatus || 'Non-Compliant',
    confidence: asNum(raw.confidence, 80),
    policyAnalysis:
      raw.policyAnalysis ||
      'Checked against campus plastic-free rules.',
    estimatedPlasticGramsPerUnit: asNum(raw.estimatedPlasticGramsPerUnit, 10),
    recommendations: asArray<ScanResult['recommendations'][number]>(
      raw.recommendations
    ).map((rec) => ({
      name: rec?.name || 'Sustainable Alternative',
      material: rec?.material || 'Certified Fiber / Reusable',
      estimatedUnitCostUsd: asNum(rec?.estimatedUnitCostUsd, 0),
      costDeltaNote: rec?.costDeltaNote || 'Campus pricing',
      certification: rec?.certification || 'Certified Plastic-Free',
      environmentalBenefit:
        rec?.environmentalBenefit || 'Reduces single-use plastic waste.',
    })),
  };
}

export async function analyzeInventoryWithAi(payload: {
  scopeLabel: string;
  items: InventoryItem[];
}): Promise<InventoryAuditResult> {
  const raw = await postJson<Partial<InventoryAuditResult>>(
    '/api/ai/analyze-inventory',
    payload
  );
  return {
    overallSummary:
      raw.overallSummary || 'Inventory audit completed for selected campus scope.',
    priorityRisks: asArray<InventoryAuditResult['priorityRisks'][number]>(
      raw.priorityRisks
    ).map((risk) => ({
      itemName: risk?.itemName || 'Supply Item',
      issue: risk?.issue || 'Made with throwaway plastic',
      severity: risk?.severity || 'Medium',
      recommendedAction: risk?.recommendedAction || 'Switch to a plastic-free option',
    })),
    quickWins: asArray<string>(raw.quickWins),
    projectedMonthlyPlasticReductionKg: asNum(
      raw.projectedMonthlyPlasticReductionKg,
      0
    ),
    projectedAnnualCostNote:
      raw.projectedAnnualCostNote || 'Cost projection summary unavailable.',
  };
}

export async function checkComplianceWithAi(payload: {
  itemName: string;
  material: string;
  resinCode: string;
  category: string;
  vendorName: string;
  usageContext?: string;
}): Promise<ComplianceCheckResult> {
  const raw = await postJson<Partial<ComplianceCheckResult>>(
    '/api/ai/check-compliance',
    payload
  );
  return {
    status: raw.status || 'Non-Compliant',
    violatedPolicies: asArray<string>(raw.violatedPolicies),
    passedPolicies: asArray<string>(raw.passedPolicies),
    remediationSteps: asArray<string>(raw.remediationSteps),
    deadlineGuidance:
      raw.deadlineGuidance || 'Verify timeline with Sustainability Office.',
  };
}

export async function recommendAlternativesWithAi(payload: {
  itemName: string;
  currentMaterial: string;
  monthlyUnits: number;
  currentUnitCost: number;
  budgetPriority?: string;
}): Promise<AiAlternativeReport> {
  const raw = await postJson<Partial<AiAlternativeReport>>(
    '/api/ai/recommend-alternatives',
    payload
  );
  return {
    analysisSummary:
      raw.analysisSummary || 'Generated sustainable packaging alternatives.',
    alternatives: asArray<AiAlternativeReport['alternatives'][number]>(
      raw.alternatives
    ).map((alt) => ({
      name: alt?.name || 'Sustainable Alternative',
      material: alt?.material || 'Certified Compostable / Reusable',
      certification: alt?.certification || 'BPI / FSC Certified',
      estimatedUnitCostUsd: asNum(alt?.estimatedUnitCostUsd, 0),
      monthlyCostDifferenceUsd: asNum(alt?.monthlyCostDifferenceUsd, 0),
      monthlyPlasticEliminatedKg: asNum(alt?.monthlyPlasticEliminatedKg, 0),
      transitionTimeline: alt?.transitionTimeline || '2-4 weeks',
      rationale: alt?.rationale || 'Eliminates single-use plastic packaging.',
    })),
  };
}

export async function generateReportWithAi(payload: {
  timeframe: string;
  focusArea: string;
  metrics: Record<string, unknown>;
}): Promise<SustainabilityBrief> {
  const raw = await postJson<Partial<SustainabilityBrief>>(
    '/api/ai/generate-report',
    payload
  );
  return {
    executiveSummary:
      raw.executiveSummary || 'Campus sustainability summary generated.',
    keyAchievements: asArray<string>(raw.keyAchievements),
    criticalBottlenecks: asArray<string>(raw.criticalBottlenecks),
    nextQuarterTargets: asArray<string>(raw.nextQuarterTargets),
  };
}

export async function askSustainabilityAssistant(payload: {
  message: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  campusContext: string;
}): Promise<{ reply: string }> {
  const raw = await postJson<{ reply?: string }>('/api/ai/assistant', payload);
  return {
    reply:
      raw.reply ||
      'I could not generate a response right now. Please try asking again.',
  };
}
