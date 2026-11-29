export type UserRole = 'officer' | 'admin' | 'vendor' | 'student';

export type NavView =
  | 'dashboard'
  | 'inventory'
  | 'scanner'
  | 'compliance'
  | 'alternatives'
  | 'waste-reports'
  | 'challenges'
  | 'reports';

export type ComplianceStatus = 'Compliant' | 'Transitioning' | 'Non-Compliant';

export type ProductCategory =
  | 'Beverage Cups'
  | 'Food Containers'
  | 'Cutlery & Straws'
  | 'Bags & Wrap'
  | 'Condiments & Lids';

export interface Vendor {
  id: string;
  name: string;
  location: string;
  department: string;
  category: string;
  contactName: string;
  contactEmail: string;
  targetDate: string;
  lastAuditDate: string;
  bonusEcoPoints: number;
}

export interface InventoryItem {
  id: string;
  vendorId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  material: string;
  resinCode: string;
  isSingleUsePlastic: boolean;
  monthlyUnits: number;
  unitWeightGrams: number;
  unitCostUsd: number;
  complianceStatus: ComplianceStatus;
  auditNotes: string;
  lastChecked: string;
}

export interface PolicyRule {
  id: string;
  code: string;
  title: string;
  description: string;
  effectiveDate: string;
  prohibitedMaterials: string[];
  severity: 'Mandatory Ban' | 'Phase-Out Target';
}

export interface EcoAlternative {
  id: string;
  name: string;
  replacesCategory: ProductCategory;
  material: string;
  certification: string;
  unitCostUsd: number;
  plasticEliminatedGramsPerUnit: number;
  supplier: string;
  leadTimeDays: number;
  notes: string;
}

export interface MonthlyTrendPoint {
  month: string;
  plasticWasteKg: number;
  divertedWasteKg: number;
  cumulativeReducedKg: number;
  complianceRate: number;
}

export type WasteReportStatus = 'Open' | 'Under Review' | 'Resolved';
export type WasteReportSeverity = 'High' | 'Medium' | 'Low';

export interface WasteReport {
  id: string;
  title: string;
  location: string;
  department: string;
  category: ProductCategory;
  severity: WasteReportSeverity;
  description: string;
  reportedBy: string;
  reporterRole: string;
  reportedAt: string;
  status: WasteReportStatus;
  photoDataUrl?: string;
}

export interface MonthlyChallenge {
  id: string;
  title: string;
  description: string;
  month: string;
  targetReductionKg: number;
  currentReductionKg: number;
  ecoPointsReward: number;
  participantVendors: string[];
  status: 'Active' | 'Completed';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: 'Compliance Alert' | 'Waste Report' | 'Challenge' | 'EcoPoints';
  severity: 'critical' | 'warning' | 'info';
  timestamp: string;
  read: boolean;
  targetVendorId?: string;
}

export type ActivityType =
  | 'Inventory'
  | 'AI Scan'
  | 'QR Scan'
  | 'Compliance'
  | 'Waste Report'
  | 'EcoPoints'
  | 'Challenge';

export interface ActivityEntry {
  id: string;
  type: ActivityType;
  actor: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface ScanRecommendation {
  name: string;
  material: string;
  estimatedUnitCostUsd: number;
  costDeltaNote: string;
  certification: string;
  environmentalBenefit: string;
}

export interface ScanResult {
  productName: string;
  detectedMaterial: string;
  resinCode: string;
  isSingleUsePlastic: boolean;
  complianceStatus: ComplianceStatus;
  confidence: number;
  policyAnalysis: string;
  estimatedPlasticGramsPerUnit: number;
  recommendations: ScanRecommendation[];
}

export interface InventoryAuditResult {
  overallSummary: string;
  priorityRisks: Array<{
    itemName: string;
    issue: string;
    severity: 'High' | 'Medium' | 'Low';
    recommendedAction: string;
  }>;
  quickWins: string[];
  projectedMonthlyPlasticReductionKg: number;
  projectedAnnualCostNote: string;
}

export interface ComplianceCheckResult {
  status: ComplianceStatus;
  violatedPolicies: string[];
  passedPolicies: string[];
  remediationSteps: string[];
  deadlineGuidance: string;
}

export interface AiAlternativeReport {
  analysisSummary: string;
  alternatives: Array<{
    name: string;
    material: string;
    certification: string;
    estimatedUnitCostUsd: number;
    monthlyCostDifferenceUsd: number;
    monthlyPlasticEliminatedKg: number;
    transitionTimeline: string;
    rationale: string;
  }>;
}

export interface SustainabilityBrief {
  executiveSummary: string;
  keyAchievements: string[];
  criticalBottlenecks: string[];
  nextQuarterTargets: string[];
}
