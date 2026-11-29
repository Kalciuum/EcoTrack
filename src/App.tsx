import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Flag,
  LayoutDashboard,
  Leaf,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Package,
  ScanLine,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { AiAndQrScanner } from './components/AiAndQrScanner';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { ChallengesAndLeaderboard } from './components/ChallengesAndLeaderboard';
import { ComplianceChecker } from './components/ComplianceChecker';
import { EcoAlternatives } from './components/EcoAlternatives';
import { InventoryManager } from './components/InventoryManager';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ReportsAndHistory } from './components/ReportsAndHistory';
import { WasteReportingView } from './components/WasteReportingView';
import {
  CAMPUS_POLICIES,
  ECO_ALTERNATIVES_CATALOG,
  INITIAL_ACTIVITY_LOG,
  INITIAL_CHALLENGES,
  INITIAL_INVENTORY,
  INITIAL_NOTIFICATIONS,
  INITIAL_VENDORS,
  INITIAL_WASTE_REPORTS,
  MONTHLY_TREND_DATA,
  OFFICER_AVATAR_URL,
} from './data/sampleData';
import {
  ActivityEntry,
  ActivityType,
  AppNotification,
  ComplianceStatus,
  InventoryItem,
  MonthlyChallenge,
  NavView,
  UserRole,
  Vendor,
  WasteReport,
  WasteReportStatus,
} from './types';

const STORAGE_KEY = 'ecotrack_platform_state_v2';

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Vendors & Inventory', icon: Package },
  { id: 'scanner', label: 'AI & QR Scanner', icon: ScanLine },
  { id: 'compliance', label: 'Compliance Checker', icon: ClipboardCheck },
  { id: 'alternatives', label: 'Eco Alternatives', icon: Sparkles },
  { id: 'waste-reports', label: 'Waste Reporting', icon: Flag },
  { id: 'challenges', label: 'EcoPoints & Challenges', icon: Trophy },
  { id: 'reports', label: 'Reports & History', icon: BarChart3 },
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
  { label: string; userName: string; title: string }
> = {
  officer: {
    label: 'Sustainability Officer',
    userName: 'Elena Vance',
    title: 'Director of Campus Sustainability',
  },
  admin: {
    label: 'Campus Administrator',
    userName: 'Marcus Chen',
    title: 'VP Auxiliary & Dining Services',
  },
  vendor: {
    label: 'Campus Vendor',
    userName: 'Hannah Park',
    title: 'Bean & Leaf Commons Manager',
  },
  student: {
    label: 'Student / Staff',
    userName: 'Maya Lin',
    title: 'Campus Eco Ambassador',
  },
};

function nowStamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [role, setRole] = useState<UserRole>('officer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [preselectedAltItemId, setPreselectedAltItemId] = useState<string | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const loadPersisted = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, T>;
        if (parsed[key] !== undefined) return parsed[key];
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
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [vendors, inventory, wasteReports, challenges, notifications, activityLog]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const activeProfile = ROLE_PROFILES[role];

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

  const handleAddVendor = (vendorData: Omit<Vendor, 'id' | 'bonusEcoPoints'>) => {
    const newVendor: Vendor = {
      ...vendorData,
      id: `v-${Date.now()}`,
      bonusEcoPoints: 50,
    };
    setVendors((prev) => [...prev, newVendor]);
    appendActivity(
      'Inventory',
      `Registered vendor ${newVendor.name}`,
      `${newVendor.location} · ${newVendor.department}`
    );
    setToastMessage(`Registered vendor "${newVendor.name}".`);
  };

  const handleAddProduct = (itemData: Omit<InventoryItem, 'id'>) => {
    const newItem: InventoryItem = {
      ...itemData,
      id: `i-${Date.now()}`,
    };
    setInventory((prev) => [newItem, ...prev]);
    const vendor = vendors.find((v) => v.id === newItem.vendorId);
    appendActivity(
      'Inventory',
      `Added SKU ${newItem.sku}`,
      `${newItem.name} (${newItem.complianceStatus}) for ${vendor?.name || 'Vendor'}`
    );
    if (newItem.complianceStatus === 'Non-Compliant') {
      pushNotification({
        title: `Non-Compliant Product Logged: ${newItem.sku}`,
        message: `${newItem.name} at ${vendor?.name || 'vendor'} requires plastic replacement.`,
        category: 'Compliance Alert',
        severity: 'warning',
        targetVendorId: newItem.vendorId,
      });
    }
    setToastMessage(`Added "${newItem.name}" to inventory.`);
  };

  const handleUpdateProduct = (updated: InventoryItem) => {
    setInventory((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    appendActivity(
      'Inventory',
      `Updated SKU ${updated.sku}`,
      `${updated.name} · ${updated.complianceStatus}`
    );
    setToastMessage(`Updated "${updated.name}".`);
  };

  const handleDeleteProduct = (itemId: string) => {
    const target = inventory.find((i) => i.id === itemId);
    setInventory((prev) => prev.filter((item) => item.id !== itemId));
    if (target) {
      appendActivity(
        'Inventory',
        `Removed SKU ${target.sku}`,
        `${target.name} removed from active inventory`
      );
      setToastMessage(`Removed "${target.name}" from inventory.`);
    }
  };

  const handleUpdateComplianceStatus = (
    itemId: string,
    status: ComplianceStatus,
    auditNotes?: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const target = inventory.find((i) => i.id === itemId);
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
        `Marked ${target.sku} as ${status}`,
        `${target.name}${auditNotes ? ` — ${auditNotes}` : ''}`
      );
      if (status === 'Non-Compliant') {
        const vendor = vendors.find((v) => v.id === target.vendorId);
        pushNotification({
          title: `Compliance Alert: ${target.name}`,
          message: `${vendor?.name || 'Vendor'} SKU ${target.sku} was flagged Non-Compliant during audit.`,
          category: 'Compliance Alert',
          severity: 'critical',
          targetVendorId: target.vendorId,
        });
      }
    }
    setToastMessage(`Updated compliance status to ${status}.`);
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
        `Adopted eco-alternative & awarded +120 pts`,
        `Replaced ${target.name} with ${replacement.name}`
      );
    }
    setToastMessage(`Adopted "${replacement.name}" (+120 EcoPoints awarded).`);
  };

  const handleSendVendorAlert = (
    vendorId: string,
    itemName: string,
    sku: string
  ) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    pushNotification({
      title: `Action Required: ${vendor?.name || 'Vendor'}`,
      message: `Sustainability Office sent a compliance reminder for ${itemName} (${sku}).`,
      category: 'Compliance Alert',
      severity: 'warning',
      targetVendorId: vendorId,
    });
    appendActivity(
      'Compliance',
      `Sent alert to ${vendor?.name || 'Vendor'}`,
      `Compliance reminder issued for ${itemName} (${sku})`
    );
    setToastMessage(`Compliance alert sent to ${vendor?.name || 'vendor'}.`);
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
    pushNotification({
      title: 'New Campus Waste Report',
      message: `${newReport.reportedBy} reported "${newReport.title}" at ${newReport.location}.`,
      category: 'Waste Report',
      severity: newReport.severity === 'High' ? 'critical' : 'warning',
    });
    appendActivity(
      'Waste Report',
      `Submitted waste report`,
      `${newReport.title} (${newReport.location})`,
      `${newReport.reportedBy} (${newReport.reporterRole})`
    );
    setToastMessage('Waste report submitted to the Sustainability Office.');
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

  const campusContextSummary = `Vendors: ${vendors.length}, Total SKUs: ${
    inventory.length
  }, Non-Compliant SKUs: ${nonCompliantCount}, Open Waste Reports: ${
    wasteReports.filter((r) => r.status !== 'Resolved').length
  }. Top flagged items: ${inventory
    .filter((i) => i.complianceStatus === 'Non-Compliant')
    .slice(0, 4)
    .map((i) => `${i.name} (${i.resinCode})`)
    .join(', ')}.`;

  const activeNavMeta =
    NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="overflow-y-auto">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white shrink-0">
            <Leaf className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            EcoTrack
          </span>
        </div>

        <nav className="space-y-1 px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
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
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'compliance' && nonCompliantCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">
                    {nonCompliantCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Role Switcher & Profile */}
      <div className="border-t border-slate-200 p-4 space-y-3">
        <div>
          <label
            htmlFor="role-switcher"
            className="block text-[11px] font-medium text-slate-500"
          >
            Workspace Role
          </label>
          <select
            id="role-switcher"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
          >
            <option value="officer">Sustainability Officer</option>
            <option value="admin">Campus Administrator</option>
            <option value="vendor">Campus Vendor</option>
            <option value="student">Student / Staff</option>
          </select>
        </div>

        <div className="flex items-center gap-3 pt-1">
          {!avatarBroken ? (
            <img
              src={OFFICER_AVATAR_URL}
              alt={activeProfile.userName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarBroken(true)}
              className="h-9 w-9 rounded-full border border-slate-200 object-cover shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 shrink-0">
              {activeProfile.userName
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">
              {activeProfile.userName}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {activeProfile.title}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAF9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block no-print">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-[100dvh] w-72 max-w-[84vw] border-r border-slate-200 bg-white pb-safe">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-2.5 top-2.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-md px-3 sm:px-6 lg:h-16 lg:px-8 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 whitespace-nowrap hidden sm:inline">
                EcoTrack
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3"
              aria-label="Open notifications"
            >
              <Bell className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadNotificationsCount > 0 && (
                <span className="rounded bg-red-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700 tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 sm:px-3.5"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">AI Assistant</span>
              <span className="xs:hidden sm:hidden">AI</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-3.5 pt-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          {activeView === 'dashboard' && (
            <OverviewDashboard
              role={role}
              vendors={vendors}
              inventory={inventory}
              trendData={MONTHLY_TREND_DATA}
              wasteReports={wasteReports}
              onNavigate={handleNavigate}
              onInspectItemForAlternatives={(itemId) => {
                setPreselectedAltItemId(itemId);
                handleNavigate('alternatives');
              }}
            />
          )}

          {activeView === 'inventory' && (
            <InventoryManager
              role={role}
              vendors={vendors}
              inventory={inventory}
              onAddVendor={handleAddVendor}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onInspectItemForAlternatives={(itemId) => {
                setPreselectedAltItemId(itemId);
                handleNavigate('alternatives');
              }}
              onSendVendorAlert={handleSendVendorAlert}
            />
          )}

          {activeView === 'scanner' && (
            <AiAndQrScanner
              vendors={vendors}
              inventory={inventory}
              onSaveScannedItem={handleAddProduct}
              onLogScanActivity={(type, summary) =>
                appendActivity(type, summary, 'Verified via EcoTrack Scanner')
              }
            />
          )}

          {activeView === 'compliance' && (
            <ComplianceChecker
              policies={CAMPUS_POLICIES}
              vendors={vendors}
              inventory={inventory}
              onUpdateStatus={handleUpdateComplianceStatus}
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
              onAwardEcoPoints={handleAwardEcoPoints}
              onCreateChallenge={handleCreateChallenge}
              onLogChallengeProgress={handleLogChallengeProgress}
            />
          )}

          {activeView === 'reports' && (
            <ReportsAndHistory
              vendors={vendors}
              inventory={inventory}
              trendData={MONTHLY_TREND_DATA}
              wasteReports={wasteReports}
              activityLog={activityLog}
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
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden no-print"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {MOBILE_TAB_ITEMS.map((tab) => {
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
                    ? 'text-emerald-700'
                    : 'text-slate-500 hover:text-slate-800'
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
              !MOBILE_TAB_ITEMS.some((t) => t.id === activeView)
                ? 'text-emerald-700'
                : 'text-slate-500 hover:text-slate-800'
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
          className="fixed bottom-20 left-3 right-3 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-lg sm:left-auto sm:bottom-5 sm:right-5 sm:max-w-sm no-print"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
