import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  LayoutDashboard,
  Leaf,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Package,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  deleteManagedAccount,
  fetchManagedAccounts,
  reviewManagedAccount,
  setApiAuthToken,
} from './api/ecotrackApi';
import { AdminAccountApprovals } from './components/AdminAccountApprovals';
import { AiAndQrScanner } from './components/AiAndQrScanner';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { ChallengesAndLeaderboard } from './components/ChallengesAndLeaderboard';
import { ComplianceChecker } from './components/ComplianceChecker';
import { EcoAlternatives } from './components/EcoAlternatives';
import { InventoryManager } from './components/InventoryManager';
import { LoginScreen } from './components/LoginScreen';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { ReportsAndHistory } from './components/ReportsAndHistory';
import { WasteReportingView } from './components/WasteReportingView';
import {
  CAMPUS_POLICIES,
  DEFAULT_USER_PREFERENCES,
  ECO_ALTERNATIVES_CATALOG,
  INITIAL_ACTIVITY_LOG,
  INITIAL_CHALLENGES,
  INITIAL_INVENTORY,
  INITIAL_LOCATION_PROPOSALS,
  INITIAL_NOTIFICATIONS,
  INITIAL_STUDENT_INCENTIVES,
  INITIAL_VENDORS,
  INITIAL_WASTE_REPORTS,
  OFFICER_AVATAR_URL,
  STUDENT_PERKS_CATALOG,
} from './data/sampleData';
import { getStatusDisplayLabel } from './components/StatusBadge';
import {
  ActivityEntry,
  ActivityType,
  AppNotification,
  AuthSession,
  ComplianceStatus,
  InventoryItem,
  LocationProposal,
  ManagedAccount,
  MonthlyChallenge,
  NavView,
  StudentIncentivesState,
  UserPreferences,
  UserRole,
  Vendor,
  WasteReport,
  WasteReportStatus,
} from './types';

const STORAGE_KEY = 'ecotrack_platform_state_v3';
const PREFERENCES_STORAGE_KEY = 'ecotrack_preferences_v1';

function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_USER_PREFERENCES, ...parsed };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_USER_PREFERENCES };
}

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    id: 'account-approvals',
    label: 'Approvals',
    icon: ShieldCheck,
    adminOnly: true,
  },
  { id: 'inventory', label: 'Shop Eligibility', icon: Package },
  { id: 'scanner', label: 'Scan Item', icon: ScanLine },
  { id: 'compliance', label: 'Rules', icon: ClipboardCheck },
  { id: 'alternatives', label: 'Green Swaps', icon: Sparkles },
  { id: 'waste-reports', label: 'Waste Reports', icon: Flag },
  { id: 'challenges', label: 'Rewards', icon: Trophy },
  { id: 'reports', label: 'History', icon: BarChart3 },
];

const MOBILE_TAB_ITEMS: Array<{
  id: NavView;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'scanner', shortLabel: 'Scan', icon: ScanLine },
  { id: 'waste-reports', shortLabel: 'Report', icon: Flag },
  { id: 'alternatives', shortLabel: 'Swaps', icon: Sparkles },
];

const ROLE_PROFILES: Record<
  UserRole,
  { label: string; userName: string; title: string; badgeClass: string }
> = {
  superadmin: {
    label: 'Website Admin',
    userName: 'ADMIN',
    title: 'Account Approvals Admin',
    badgeClass:
      'border-slate-300 bg-slate-900 text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
  },
  officer: {
    label: 'GreenTeam Leader',
    userName: 'GreenTeam Leader',
    title: 'Sustainability Leader',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  admin: {
    label: 'Campus Manager',
    userName: 'Campus Manager',
    title: 'Operations Manager',
    badgeClass:
      'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  vendor: {
    label: 'Shop Manager',
    userName: 'Shop Manager',
    title: 'Shop Owner',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  student: {
    label: 'Student / Staff',
    userName: 'Student / Staff',
    title: 'Campus Member',
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
  },
};

function nowStamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

export default function App() {
  // Held strictly in React memory — Bearer token is never saved to localStorage/sessionStorage
  const [session, setSession] = useState<AuthSession | null>(null);
  const [managedAccounts, setManagedAccounts] = useState<ManagedAccount[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [preselectedAltItemId, setPreselectedAltItemId] = useState<string | null>(
    null
  );
  const [inventorySection, setInventorySection] = useState<'supplies' | 'proposals'>(
    'supplies'
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences>(loadPreferences);

  const loadPersisted = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const value = parsed[key];
          if (value !== undefined) {
            if (Array.isArray(fallback)) {
              if (Array.isArray(value)) return value as T;
            } else {
              return value as T;
            }
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return fallback;
  };

  const [vendors, setVendors] = useState<Vendor[]>(() =>
    loadPersisted('vendors', INITIAL_VENDORS)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadPersisted('inventory', INITIAL_INVENTORY)
  );
  const [wasteReports, setWasteReports] = useState<WasteReport[]>(() =>
    loadPersisted('wasteReports', INITIAL_WASTE_REPORTS)
  );
  const [challenges, setChallenges] = useState<MonthlyChallenge[]>(() =>
    loadPersisted('challenges', INITIAL_CHALLENGES)
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    loadPersisted('notifications', INITIAL_NOTIFICATIONS)
  );
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>(() =>
    loadPersisted('activityLog', INITIAL_ACTIVITY_LOG)
  );
  const [locationProposals, setLocationProposals] = useState<LocationProposal[]>(() =>
    loadPersisted('locationProposals', INITIAL_LOCATION_PROPOSALS)
  );
  const [studentIncentives, setStudentIncentives] = useState<StudentIncentivesState>(
    () => {
      const saved = loadPersisted<Partial<StudentIncentivesState>>(
        'studentIncentives',
        INITIAL_STUDENT_INCENTIVES
      );
      return {
        ...INITIAL_STUDENT_INCENTIVES,
        ...saved,
        redeemedRewards: Array.isArray(saved?.redeemedRewards)
          ? saved.redeemedRewards
          : [],
      };
    }
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          vendors,
          inventory,
          wasteReports,
          challenges,
          notifications,
          activityLog,
          locationProposals,
          studentIncentives,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    vendors,
    inventory,
    wasteReports,
    challenges,
    notifications,
    activityLog,
    locationProposals,
    studentIncentives,
  ]);

  const loadManagedAccounts = async () => {
    setAccountsLoading(true);
    try {
      const res = await fetchManagedAccounts();
      setManagedAccounts(res.accounts);
    } catch (err: unknown) {
      setToastMessage(
        err instanceof Error ? err.message : 'Unable to load account applications.'
      );
    } finally {
      setAccountsLoading(false);
    }
  };

  useEffect(() => {
    setApiAuthToken(session?.token || null);
    if (session?.role === 'superadmin') {
      void loadManagedAccounts();
    } else {
      setManagedAccounts([]);
    }
  }, [session]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // ignore storage errors
    }
    const root = document.documentElement;
    root.classList.toggle('dark', Boolean(preferences.darkMode));
    root.classList.toggle('text-large', Boolean(preferences.largeText));
    root.classList.toggle('reduce-motion', Boolean(preferences.reduceMotion));
  }, [preferences]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const showActionToast = (msg: string) => {
    if (preferences.showPointsToasts) {
      setToastMessage(msg);
    }
  };

  const handleUpdatePreferences = (patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const handleResetPreferences = () => {
    setPreferences({ ...DEFAULT_USER_PREFERENCES });
    setToastMessage('Reset page settings to defaults.');
  };

  const role: UserRole = session?.role || 'student';
  const roleDefaults = ROLE_PROFILES[role];
  const baseUserName = session?.fullName || roleDefaults.userName;
  const activeProfile = {
    label: session?.roleLabel || roleDefaults.label,
    userName:
      role !== 'superadmin' && preferences.displayNameOverride.trim()
        ? preferences.displayNameOverride.trim()
        : baseUserName,
    email: session?.email || '',
    organization:
      preferences.departmentNote.trim() || session?.organization || '',
    title: roleDefaults.title,
    badgeClass: roleDefaults.badgeClass,
  };

  const handleLogin = (nextSession: AuthSession) => {
    setApiAuthToken(nextSession.token);
    setSession(nextSession);
    setActiveView(
      nextSession.role === 'superadmin'
        ? 'account-approvals'
        : preferences.defaultView || 'dashboard'
    );
    setInventorySection('supplies');
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    setAssistantOpen(false);
    showActionToast(
      `Signed in as ${nextSession.fullName} (${nextSession.roleLabel}).`
    );
  };

  const handleLogout = () => {
    setApiAuthToken(null);
    setSession(null);
    setManagedAccounts([]);
    setActiveView('dashboard');
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    setAssistantOpen(false);
    setToastMessage(null);
  };

  const handleReviewAccount = async (
    accountId: string,
    decision: 'Approved' | 'Declined',
    reviewNotes?: string
  ) => {
    const res = await reviewManagedAccount(accountId, decision, reviewNotes);
    setManagedAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? res.account : a))
    );
    setToastMessage(
      `${decision === 'Approved' ? 'Accepted' : 'Declined'} ${res.account.roleLabel} account for ${res.account.fullName}.`
    );
  };

  const handleDeleteAccount = async (accountId: string) => {
    const target = managedAccounts.find((a) => a.id === accountId);
    await deleteManagedAccount(accountId);
    setManagedAccounts((prev) => prev.filter((a) => a.id !== accountId));
    setToastMessage(
      target ? `Removed account for ${target.fullName}.` : 'Removed account.'
    );
  };

  const appendActivity = (
    type: ActivityType,
    action: string,
    details: string,
    actorOverride?: string
  ) => {
    const entry: ActivityEntry = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      actor: actorOverride || `${activeProfile.userName} (${activeProfile.label})`,
      action,
      details,
      timestamp: nowStamp(),
    };
    setActivityLog((prev) => [entry, ...prev].slice(0, 60));
  };

  const pushNotification = (
    notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>
  ) => {
    setNotifications((prev) => [
      {
        ...notif,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowStamp(),
        read: false,
      },
      ...prev,
    ]);
  };

  const handleNavigate = (view: NavView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleSubmitLocationProposal = (
    proposalData: Omit<LocationProposal, 'id' | 'submittedAt' | 'status'>
  ) => {
    if (role !== 'vendor') {
      setToastMessage('Only Shop Managers can apply for a new campus shop location.');
      return;
    }
    const newProposal: LocationProposal = {
      ...proposalData,
      id: `prop-${Date.now()}`,
      submittedAt: nowStamp(),
      status: 'Pending',
    };
    setLocationProposals((prev) => [newProposal, ...prev]);
    pushNotification({
      title: `New Shop Proposal: ${newProposal.shopName}`,
      message: `${newProposal.applicantName} applied to open ${newProposal.shopName} at ${newProposal.location}. Ready for Campus Manager review.`,
      category: 'Location Proposal',
      severity: 'info',
    });
    appendActivity(
      'Location Proposal',
      `Applied for new location: ${newProposal.shopName}`,
      `${newProposal.location} · ${newProposal.department}`,
      `${newProposal.applicantName} (Shop Manager)`
    );
    setToastMessage(
      `Application sent for "${newProposal.shopName}". Waiting for Campus Manager approval.`
    );
  };

  const handleReviewLocationProposal = (
    proposalId: string,
    decision: 'Approved' | 'Declined',
    reviewNotes?: string
  ) => {
    if (role !== 'admin') {
      setToastMessage('Only Campus Managers can accept or decline shop proposals.');
      return;
    }
    const proposal = locationProposals.find((p) => p.id === proposalId);
    if (!proposal || proposal.status !== 'Pending') return;

    const stamp = nowStamp();
    const today = new Date().toISOString().slice(0, 10);

    setLocationProposals((prev) =>
      prev.map((p) =>
        p.id === proposalId
          ? {
              ...p,
              status: decision,
              reviewedBy: activeProfile.userName,
              reviewedAt: stamp,
              reviewNotes: reviewNotes?.trim() || undefined,
            }
          : p
      )
    );

    if (decision === 'Approved') {
      const newVendor: Vendor = {
        id: `v-${Date.now()}`,
        name: proposal.shopName,
        location: proposal.location,
        department: proposal.department,
        category: proposal.category,
        contactName: proposal.applicantName,
        contactEmail: proposal.applicantEmail,
        targetDate: proposal.targetDate,
        lastAuditDate: today,
        bonusEcoPoints: 100,
      };
      setVendors((prev) => [...prev, newVendor]);
      pushNotification({
        title: `Location Approved: ${proposal.shopName}`,
        message: `Campus Manager ${activeProfile.userName} accepted ${proposal.shopName} at ${proposal.location} (+100 welcome EcoPoints).`,
        category: 'Location Proposal',
        severity: 'info',
        targetVendorId: newVendor.id,
      });
      appendActivity(
        'Location Proposal',
        `Accepted shop proposal: ${proposal.shopName}`,
        `${proposal.location} added to active campus locations`
      );
      setToastMessage(
        `Accepted "${proposal.shopName}" as a new campus location (+100 EcoPoints).`
      );
    } else {
      pushNotification({
        title: `Proposal Declined: ${proposal.shopName}`,
        message: `Campus Manager ${activeProfile.userName} declined ${proposal.shopName}${reviewNotes?.trim() ? `: ${reviewNotes.trim()}` : '.'}`,
        category: 'Location Proposal',
        severity: 'warning',
      });
      appendActivity(
        'Location Proposal',
        `Declined shop proposal: ${proposal.shopName}`,
        reviewNotes?.trim() || 'Reviewed by Campus Manager'
      );
      setToastMessage(`Declined proposal for "${proposal.shopName}".`);
    }
  };

  const handleAddProduct = (itemData: Omit<InventoryItem, 'id'>) => {
    const newItem: InventoryItem = {
      ...itemData,
      id: `i-${Date.now()}`,
    };
    setInventory((prev) => [newItem, ...prev]);
    const vendor = vendors.find((v) => v.id === newItem.vendorId);
    const statusText = getStatusDisplayLabel(newItem.complianceStatus);
    appendActivity(
      'Inventory',
      `Added item ${newItem.sku}`,
      `${newItem.name} (${statusText}) for ${vendor?.name || 'Shop'}`
    );
    if (newItem.complianceStatus === 'Non-Compliant') {
      pushNotification({
        title: `Item Needs Plastic-Free Swap: ${newItem.name}`,
        message: `${newItem.name} at ${vendor?.name || 'shop'} uses disposable plastic and needs a swap.`,
        category: 'Compliance Alert',
        severity: 'warning',
        targetVendorId: newItem.vendorId,
      });
    }
    setToastMessage(`Added "${newItem.name}" to supply list.`);
  };

  const handleUpdateProduct = (updated: InventoryItem) => {
    setInventory((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    appendActivity(
      'Inventory',
      `Updated item ${updated.sku}`,
      `${updated.name} · ${getStatusDisplayLabel(updated.complianceStatus)}`
    );
    setToastMessage(`Updated "${updated.name}".`);
  };

  const handleDeleteProduct = (itemId: string) => {
    const target = inventory.find((i) => i.id === itemId);
    setInventory((prev) => prev.filter((item) => item.id !== itemId));
    if (target) {
      appendActivity(
        'Inventory',
        `Removed item ${target.sku}`,
        `${target.name} removed from supply list`
      );
      setToastMessage(`Removed "${target.name}".`);
    }
  };

  const handleRemoveVendor = (vendorId: string) => {
    if (role === 'student') {
      setToastMessage('Students cannot remove campus shops.');
      return;
    }
    const target = vendors.find((v) => v.id === vendorId);
    if (!target) return;

    const removedItemsCount = inventory.filter((i) => i.vendorId === vendorId).length;
    setVendors((prev) => prev.filter((v) => v.id !== vendorId));
    setInventory((prev) => prev.filter((i) => i.vendorId !== vendorId));
    setChallenges((prev) =>
      prev.map((c) => ({
        ...c,
        participantVendors: c.participantVendors.filter((id) => id !== vendorId),
      }))
    );

    appendActivity(
      'Inventory',
      `Removed shop: ${target.name}`,
      `${target.location} (${removedItemsCount} supply ${
        removedItemsCount === 1 ? 'item' : 'items'
      } removed)`
    );
    pushNotification({
      title: `Shop Removed: ${target.name}`,
      message: `${activeProfile.userName} removed ${target.name} (${target.location}) from active campus shops.`,
      category: 'Location Proposal',
      severity: 'warning',
    });
    setToastMessage(
      `Removed "${target.name}"${
        removedItemsCount > 0 ? ` and ${removedItemsCount} supply item(s)` : ''
      }.`
    );
  };

  const handleUpdateComplianceStatus = (
    itemId: string,
    status: ComplianceStatus,
    auditNotes?: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const target = inventory.find((i) => i.id === itemId);
    const statusText = getStatusDisplayLabel(status);
    setInventory((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              complianceStatus: status,
              isSingleUsePlastic:
                status === 'Compliant' ? false : item.isSingleUsePlastic,
              auditNotes: auditNotes || item.auditNotes,
              lastChecked: today,
            }
          : item
      )
    );
    if (target) {
      appendActivity(
        'Compliance',
        `Marked ${target.name} as ${statusText}`,
        `${target.sku}${auditNotes ? ` — ${auditNotes}` : ''}`
      );
      if (status === 'Non-Compliant') {
        const vendor = vendors.find((v) => v.id === target.vendorId);
        pushNotification({
          title: `Swap Needed: ${target.name}`,
          message: `${vendor?.name || 'Shop'} item "${target.name}" was marked as Needs Swap.`,
          category: 'Compliance Alert',
          severity: 'critical',
          targetVendorId: target.vendorId,
        });
      }
    }
    setToastMessage(`Updated status to ${statusText}.`);
  };

  const handleAdoptAlternative = (
    itemId: string,
    replacement: {
      name: string;
      material: string;
      resinCode: string;
      unitCostUsd: number;
      auditNotes: string;
    }
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const target = inventory.find((i) => i.id === itemId);
    setInventory((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              name: replacement.name,
              material: replacement.material,
              resinCode: replacement.resinCode,
              unitCostUsd: replacement.unitCostUsd,
              isSingleUsePlastic: false,
              complianceStatus: 'Compliant',
              auditNotes: replacement.auditNotes,
              lastChecked: today,
            }
          : item
      )
    );
    if (target) {
      setVendors((prev) =>
        prev.map((v) =>
          v.id === target.vendorId
            ? { ...v, bonusEcoPoints: v.bonusEcoPoints + 120 }
            : v
        )
      );
      appendActivity(
        'EcoPoints',
        `Switched to plastic-free option (+120 pts)`,
        `Replaced ${target.name} with ${replacement.name}`
      );
    }
    setToastMessage(`Switched to "${replacement.name}" (+120 EcoPoints awarded).`);
  };

  const handleSendVendorAlert = (
    vendorId: string,
    itemName: string,
    sku: string
  ) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    pushNotification({
      title: `Swap Reminder: ${vendor?.name || 'Shop'}`,
      message: `Green Team sent a reminder to replace ${itemName} (${sku}).`,
      category: 'Compliance Alert',
      severity: 'warning',
      targetVendorId: vendorId,
    });
    appendActivity(
      'Compliance',
      `Sent reminder to ${vendor?.name || 'Shop'}`,
      `Reminder sent for ${itemName} (${sku})`
    );
    setToastMessage(`Reminder sent to ${vendor?.name || 'shop'}.`);
  };

  const awardStudentPoints = (
    points: number,
    source: 'reusable' | 'scan' | 'report' | 'rule'
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    setStudentIncentives((prev) => ({
      ...prev,
      points: prev.points + points,
      reusableCheckIns:
        source === 'reusable' ? prev.reusableCheckIns + 1 : prev.reusableCheckIns,
      scansCount: source === 'scan' ? prev.scansCount + 1 : prev.scansCount,
      reportsCount: source === 'report' ? prev.reportsCount + 1 : prev.reportsCount,
      rulesCheckedCount:
        source === 'rule' ? prev.rulesCheckedCount + 1 : prev.rulesCheckedCount,
      lastCheckInDate: source === 'reusable' ? today : prev.lastCheckInDate,
    }));
  };

  const handleStudentReusableCheckIn = () => {
    awardStudentPoints(20, 'reusable');
    appendActivity(
      'EcoPoints',
      `Used reusable cup or container (+20 Student Pts)`,
      'Checked in reusable item on campus'
    );
    showActionToast('+20 Student Pts earned for using a reusable cup or container!');
  };

  const handleRedeemStudentPerk = (perkId: string) => {
    const perk = STUDENT_PERKS_CATALOG.find((p) => p.id === perkId);
    if (!perk) return;
    if (studentIncentives.points < perk.costPoints) {
      setToastMessage(
        `Need ${perk.costPoints - studentIncentives.points} more points to redeem "${perk.title}".`
      );
      return;
    }
    const code = `ECO-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const redeemedAt = nowStamp();
    setStudentIncentives((prev) => ({
      ...prev,
      points: prev.points - perk.costPoints,
      redeemedRewards: [
        {
          id: `rew-${Date.now()}`,
          perkId: perk.id,
          title: perk.title,
          code,
          costPoints: perk.costPoints,
          redeemedAt,
          redeemedBy: activeProfile.userName,
        },
        ...prev.redeemedRewards,
      ],
    }));
    appendActivity(
      'EcoPoints',
      `Redeemed campus perk: ${perk.title}`,
      `Voucher code ${code} (-${perk.costPoints} pts)`
    );
    pushNotification({
      title: `Perk Redeemed: ${perk.title}`,
      message: `${activeProfile.userName} redeemed "${perk.title}" with voucher code ${code}.`,
      category: 'EcoPoints',
      severity: 'info',
    });
    setToastMessage(`Redeemed "${perk.title}"! Voucher code: ${code}`);
  };

  const handleSubmitWasteReport = (
    reportData: Omit<WasteReport, 'id' | 'reportedAt' | 'status'>
  ) => {
    const newReport: WasteReport = {
      ...reportData,
      id: `wr-${Date.now()}`,
      reportedAt: nowStamp(),
      status: 'Open',
    };
    setWasteReports((prev) => [newReport, ...prev]);
    awardStudentPoints(25, 'report');
    pushNotification({
      title: 'New Campus Waste Report',
      message: `${newReport.reportedBy} reported "${newReport.title}" at ${newReport.location}.`,
      category: 'Waste Report',
      severity: newReport.severity === 'High' ? 'critical' : 'warning',
    });
    appendActivity(
      'Waste Report',
      `Submitted waste report (+25 Student Pts)`,
      `${newReport.title} (${newReport.location})`,
      `${newReport.reportedBy} (${newReport.reporterRole})`
    );
    showActionToast('Waste report submitted (+25 Student Pts earned!).');
  };

  const handleUpdateWasteReportStatus = (
    reportId: string,
    status: WasteReportStatus
  ) => {
    const rep = wasteReports.find((r) => r.id === reportId);
    setWasteReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status } : r))
    );
    if (rep) {
      appendActivity(
        'Waste Report',
        `Updated report status to ${status}`,
        rep.title
      );
    }
    setToastMessage(`Waste report marked ${status}.`);
  };

  const handleAwardEcoPoints = (
    vendorId: string,
    points: number,
    reason: string
  ) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId ? { ...v, bonusEcoPoints: v.bonusEcoPoints + points } : v
      )
    );
    pushNotification({
      title: `+${points} EcoPoints Awarded`,
      message: `${vendor?.name || 'Vendor'} earned ${points} EcoPoints: ${reason}`,
      category: 'EcoPoints',
      severity: 'info',
      targetVendorId: vendorId,
    });
    appendActivity(
      'EcoPoints',
      `Awarded +${points} EcoPoints to ${vendor?.name || 'Vendor'}`,
      reason
    );
    setToastMessage(`Awarded +${points} EcoPoints to ${vendor?.name || 'vendor'}.`);
  };

  const handleCreateChallenge = (
    data: Omit<MonthlyChallenge, 'id' | 'currentReductionKg' | 'status'>
  ) => {
    const newChallenge: MonthlyChallenge = {
      ...data,
      id: `ch-${Date.now()}`,
      currentReductionKg: 0,
      status: 'Active',
    };
    setChallenges((prev) => [newChallenge, ...prev]);
    pushNotification({
      title: `New Monthly Challenge: ${newChallenge.title}`,
      message: `Target: ${newChallenge.targetReductionKg} kg reduction (${newChallenge.ecoPointsReward} EcoPoints reward).`,
      category: 'Challenge',
      severity: 'info',
    });
    appendActivity(
      'Challenge',
      `Created monthly challenge`,
      `${newChallenge.title} — Target ${newChallenge.targetReductionKg} kg`
    );
    setToastMessage(`Launched "${newChallenge.title}".`);
  };

  const handleLogChallengeProgress = (challengeId: string, addedKg: number) => {
    const target = challenges.find((c) => c.id === challengeId);
    if (!target) return;
    const nextKg = Math.min(
      target.targetReductionKg,
      target.currentReductionKg + addedKg
    );
    const completedNow =
      nextKg >= target.targetReductionKg && target.status !== 'Completed';

    setChallenges((prev) =>
      prev.map((c) =>
        c.id === challengeId
          ? {
              ...c,
              currentReductionKg: nextKg,
              status: nextKg >= c.targetReductionKg ? 'Completed' : 'Active',
            }
          : c
      )
    );

    if (completedNow) {
      setVendors((prev) =>
        prev.map((v) =>
          target.participantVendors.includes(v.id)
            ? { ...v, bonusEcoPoints: v.bonusEcoPoints + target.ecoPointsReward }
            : v
        )
      );
      pushNotification({
        title: `Challenge Completed: ${target.title}`,
        message: `Participating vendors earned +${target.ecoPointsReward} EcoPoints!`,
        category: 'Challenge',
        severity: 'info',
      });
    }

    appendActivity(
      'Challenge',
      `Logged +${addedKg} kg on ${target.title}`,
      `Progress: ${nextKg}/${target.targetReductionKg} kg`
    );
    setToastMessage(
      completedNow
        ? `Challenge completed! +${target.ecoPointsReward} EcoPoints awarded.`
        : `Logged +${addedKg} kg toward "${target.title}".`
    );
  };

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;
  const nonCompliantCount = inventory.filter(
    (i) => i.complianceStatus === 'Non-Compliant'
  ).length;
  const pendingProposalsCount = locationProposals.filter(
    (p) => p.status === 'Pending'
  ).length;

  // Live computed actual statistics derived directly from current supplies
  const totalMonthlyUnits = inventory.reduce((sum, i) => sum + i.monthlyUnits, 0);
  const compliantMonthlyUnits = inventory
    .filter((i) => i.complianceStatus === 'Compliant')
    .reduce((sum, i) => sum + i.monthlyUnits, 0);
  const actualDivertedKg = Math.round(
    inventory
      .filter((i) => i.complianceStatus === 'Compliant')
      .reduce((sum, i) => sum + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0)
  );
  const actualPlasticKg = Math.round(
    inventory
      .filter((i) => i.complianceStatus !== 'Compliant')
      .reduce((sum, i) => sum + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0)
  );
  const actualComplianceRate =
    totalMonthlyUnits > 0
      ? Math.round((compliantMonthlyUnits / totalMonthlyUnits) * 100)
      : 0;

  const liveTrendData =
    inventory.length > 0
      ? [
          {
            month: new Date().toLocaleDateString('en-US', {
              month: 'short',
              year: 'numeric',
            }),
            plasticWasteKg: actualPlasticKg,
            divertedWasteKg: actualDivertedKg,
            cumulativeReducedKg: actualDivertedKg,
            complianceRate: actualComplianceRate,
          },
        ]
      : [];

  const campusContextSummary = `Campus Shops: ${vendors.length} (${pendingProposalsCount} pending location proposals), Tracked Items: ${
    inventory.length
  }, Items Needing Swap: ${nonCompliantCount}, Plastic-Free Share: ${actualComplianceRate}%, Open Waste Reports: ${
    wasteReports.filter((r) => r.status !== 'Resolved').length
  }. Top items to replace: ${inventory
    .filter((i) => i.complianceStatus === 'Non-Compliant')
    .slice(0, 4)
    .map((i) => `${i.name} (${i.material})`)
    .join(', ')}.`;

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || role === 'superadmin'
  );
  const pendingAccountsCount = managedAccounts.filter(
    (a) => a.status === 'Pending'
  ).length;

  const activeNavMeta =
    activeView === 'settings'
      ? { id: 'settings' as NavView, label: 'Profile & Settings' }
      : visibleNavItems.find((n) => n.id === activeView) || visibleNavItems[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800 lg:h-16 lg:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white shrink-0">
              <Leaf className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              EcoTrack
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'account-approvals' && pendingAccountsCount > 0 && (
                  <span
                    aria-label={`${pendingAccountsCount} pending account applications`}
                    className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-400 tabular-nums"
                  >
                    {pendingAccountsCount}
                  </span>
                )}
                {item.id === 'compliance' && nonCompliantCount > 0 && (
                  <span
                    aria-label={`${nonCompliantCount} items need a swap`}
                    className="font-mono text-xs font-semibold text-red-700 dark:text-red-400 tabular-nums"
                  >
                    {nonCompliantCount}
                  </span>
                )}
                {item.id === 'inventory' && pendingProposalsCount > 0 && (
                  <span
                    aria-label={`${pendingProposalsCount} pending shop proposals`}
                    className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-400 tabular-nums"
                  >
                    {pendingProposalsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Signed-in Profile & Page Settings Button */}
      <div className="border-t border-slate-200 p-3.5 space-y-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleNavigate('settings')}
          aria-current={activeView === 'settings' ? 'page' : undefined}
          className={`flex w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
            activeView === 'settings'
              ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/60'
              : 'border-slate-200 bg-slate-50/60 hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700 dark:hover:bg-slate-800'
          }`}
          aria-label="Open profile and page settings"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {!avatarBroken ? (
              <img
                src={OFFICER_AVATAR_URL}
                alt={activeProfile.userName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="h-9 w-9 rounded-full border border-slate-200 object-cover dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
                {activeProfile.userName
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()}
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {activeProfile.userName}
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${activeProfile.badgeClass}`}
              >
                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                <span>{activeProfile.label}</span>
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <SlidersHorizontal
              className={`h-4 w-4 ${
                activeView === 'settings'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              Settings
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <LogOut className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  if (!session) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        pendingShopProposalsCount={pendingProposalsCount}
        approvedShopsCount={vendors.length}
      />
    );
  }

  return (
    <div className="flex min-h-dvh w-full max-w-full overflow-x-clip bg-[#F8FAF9] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-emerald-800 focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block no-print">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-[100dvh] w-72 max-w-[85vw] border-r border-slate-200 bg-white pb-safe shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 backdrop-blur-md px-3 dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 lg:h-16 lg:px-8 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap hidden sm:inline">
                EcoTrack
              </span>
              <span className="text-slate-400 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-3"
              aria-label={`Open alerts (${unreadNotificationsCount} unread)`}
            >
              <Bell className="h-4 w-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadNotificationsCount > 0 && (
                <span className="rounded bg-red-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700 dark:bg-red-950 dark:text-red-300 tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 sm:min-h-[40px] sm:px-3.5"
              aria-label="Open Ask EcoHelper chat"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Ask EcoHelper</span>
              <span className="sm:hidden">Help</span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-[1280px] flex-1 px-3.5 pt-4 pb-24 focus:outline-none sm:p-6 lg:p-8 lg:pb-8"
        >
          {activeView === 'account-approvals' && role === 'superadmin' && (
            <AdminAccountApprovals
              accounts={managedAccounts}
              loading={accountsLoading}
              onRefresh={() => void loadManagedAccounts()}
              onReviewAccount={handleReviewAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          )}

          {activeView === 'dashboard' && (
            <OverviewDashboard
              role={role}
              userName={activeProfile.userName}
              userEmail={activeProfile.email}
              vendors={vendors}
              inventory={inventory}
              challenges={challenges}
              wasteReports={wasteReports}
              locationProposals={locationProposals}
              studentIncentives={studentIncentives}
              perksCatalog={STUDENT_PERKS_CATALOG}
              onStudentReusableCheckIn={handleStudentReusableCheckIn}
              onNavigate={handleNavigate}
              onNavigateToProposals={() => {
                setInventorySection('proposals');
                handleNavigate('inventory');
              }}
              onSubmitLocationProposal={handleSubmitLocationProposal}
              onReviewLocationProposal={handleReviewLocationProposal}
              onInspectItemForAlternatives={(itemId) => {
                setPreselectedAltItemId(itemId);
                handleNavigate('alternatives');
              }}
            />
          )}

          {activeView === 'inventory' && (
            <InventoryManager
              role={role}
              userName={activeProfile.userName}
              userEmail={activeProfile.email}
              vendors={vendors}
              inventory={inventory}
              locationProposals={locationProposals}
              initialSection={inventorySection}
              onSectionHandled={() => setInventorySection('supplies')}
              onSubmitLocationProposal={handleSubmitLocationProposal}
              onReviewLocationProposal={handleReviewLocationProposal}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onRemoveVendor={handleRemoveVendor}
              onInspectItemForAlternatives={(itemId) => {
                setPreselectedAltItemId(itemId);
                handleNavigate('alternatives');
              }}
              onSendVendorAlert={handleSendVendorAlert}
            />
          )}

          {activeView === 'scanner' && (
            <AiAndQrScanner
              role={role}
              vendors={vendors}
              inventory={inventory}
              onSaveScannedItem={handleAddProduct}
              onLogScanActivity={(type, summary) => {
                awardStudentPoints(15, 'scan');
                appendActivity(
                  type,
                  `${summary} (+15 Student Pts)`,
                  'Verified via EcoTrack Scanner'
                );
                if (role === 'student') {
                  showActionToast('+15 Student Pts earned for scanning!');
                }
              }}
            />
          )}

          {activeView === 'compliance' && (
            <ComplianceChecker
              policies={CAMPUS_POLICIES}
              vendors={vendors}
              inventory={inventory}
              onUpdateStatus={handleUpdateComplianceStatus}
              onRuleChecked={() => {
                awardStudentPoints(10, 'rule');
                if (role === 'student') {
                  showActionToast('+10 Student Pts earned for checking campus rules!');
                }
              }}
            />
          )}

          {activeView === 'alternatives' && (
            <EcoAlternatives
              catalog={ECO_ALTERNATIVES_CATALOG}
              vendors={vendors}
              inventory={inventory}
              preselectedItemId={preselectedAltItemId}
              onAdoptAlternative={handleAdoptAlternative}
            />
          )}

          {activeView === 'waste-reports' && (
            <WasteReportingView
              role={role}
              currentUserName={activeProfile.userName}
              reports={wasteReports}
              onSubmitReport={handleSubmitWasteReport}
              onUpdateReportStatus={handleUpdateWasteReportStatus}
            />
          )}

          {activeView === 'challenges' && (
            <ChallengesAndLeaderboard
              role={role}
              vendors={vendors}
              inventory={inventory}
              challenges={challenges}
              studentIncentives={studentIncentives}
              perksCatalog={STUDENT_PERKS_CATALOG}
              onStudentReusableCheckIn={handleStudentReusableCheckIn}
              onRedeemStudentPerk={handleRedeemStudentPerk}
              onNavigate={handleNavigate}
              onAwardEcoPoints={handleAwardEcoPoints}
              onCreateChallenge={handleCreateChallenge}
              onLogChallengeProgress={handleLogChallengeProgress}
            />
          )}

          {activeView === 'reports' && (
            <ReportsAndHistory
              vendors={vendors}
              inventory={inventory}
              trendData={liveTrendData}
              wasteReports={wasteReports}
              activityLog={activityLog}
            />
          )}

          {activeView === 'settings' && (
            <ProfileSettingsView
              role={role}
              fullName={baseUserName}
              roleLabel={activeProfile.label}
              email={activeProfile.email}
              organization={session?.organization || ''}
              badgeClass={activeProfile.badgeClass}
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onResetPreferences={handleResetPreferences}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Drawers */}
      <NotificationsDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkRead={(id) =>
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          )
        }
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
      />

      <AiAssistantDrawer
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        campusContext={campusContextSummary}
      />

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95 lg:hidden no-print"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {(role === 'student'
            ? [
                MOBILE_TAB_ITEMS[0],
                MOBILE_TAB_ITEMS[1],
                MOBILE_TAB_ITEMS[2],
                { id: 'challenges' as NavView, shortLabel: 'Rewards', icon: Trophy },
              ]
            : MOBILE_TAB_ITEMS
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[10px] font-medium tracking-tight leading-none">
                  {tab.shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
              !(
                role === 'student'
                  ? ['dashboard', 'scanner', 'waste-reports', 'challenges']
                  : MOBILE_TAB_ITEMS.map((t) => t.id)
              ).includes(activeView)
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10px] font-medium tracking-tight leading-none">
              More
            </span>
          </button>
        </div>
      </nav>

      {/* Toast Confirmation */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-3 right-3 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100 sm:left-auto sm:bottom-5 sm:right-5 sm:max-w-sm no-print"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
