import { InventoryItem, Vendor } from '../types';

export interface VendorEcoMetrics {
  vendor: Vendor;
  itemCount: number;
  compliantCount: number;
  nonCompliantCount: number;
  complianceRate: number;
  divertedKg: number;
  plasticKg: number;
  packagingEcoPoints: number;
  totalEcoPoints: number;
}

export interface DepartmentEcoMetrics {
  department: string;
  vendorCount: number;
  complianceRate: number;
  divertedKg: number;
  plasticKg: number;
  totalEcoPoints: number;
}

export function computeVendorMetrics(
  vendors: Vendor[],
  inventory: InventoryItem[]
): VendorEcoMetrics[] {
  return vendors.map((vendor) => {
    const items = inventory.filter((i) => i.vendorId === vendor.id);
    const totalUnits = items.reduce((s, i) => s + i.monthlyUnits, 0);
    const compliantItems = items.filter((i) => i.complianceStatus === 'Compliant');
    const compliantUnits = compliantItems.reduce((s, i) => s + i.monthlyUnits, 0);

    const divertedKg = compliantItems.reduce(
      (s, i) => s + (i.monthlyUnits * i.unitWeightGrams) / 1000,
      0
    );
    const plasticKg = items
      .filter((i) => i.isSingleUsePlastic)
      .reduce((s, i) => s + (i.monthlyUnits * i.unitWeightGrams) / 1000, 0);

    const complianceRate =
      totalUnits > 0 ? Math.round((compliantUnits / totalUnits) * 100) : 100;

    // 100 pts per compliant SKU + 1 pt per 2kg plastic-free volume + compliance bonus
    const packagingEcoPoints =
      compliantItems.length * 100 +
      Math.round(divertedKg * 0.5) +
      (complianceRate >= 80 ? 200 : complianceRate >= 50 ? 75 : 0);

    return {
      vendor,
      itemCount: items.length,
      compliantCount: compliantItems.length,
      nonCompliantCount: items.filter((i) => i.complianceStatus === 'Non-Compliant')
        .length,
      complianceRate,
      divertedKg,
      plasticKg,
      packagingEcoPoints,
      totalEcoPoints: packagingEcoPoints + vendor.bonusEcoPoints,
    };
  });
}

export function computeDepartmentMetrics(
  vendorMetrics: VendorEcoMetrics[]
): DepartmentEcoMetrics[] {
  const deptMap = new Map<
    string,
    {
      vendorCount: number;
      rateSum: number;
      divertedKg: number;
      plasticKg: number;
      totalEcoPoints: number;
    }
  >();

  for (const vm of vendorMetrics) {
    const dept = vm.vendor.department;
    const prev = deptMap.get(dept) || {
      vendorCount: 0,
      rateSum: 0,
      divertedKg: 0,
      plasticKg: 0,
      totalEcoPoints: 0,
    };
    deptMap.set(dept, {
      vendorCount: prev.vendorCount + 1,
      rateSum: prev.rateSum + vm.complianceRate,
      divertedKg: prev.divertedKg + vm.divertedKg,
      plasticKg: prev.plasticKg + vm.plasticKg,
      totalEcoPoints: prev.totalEcoPoints + vm.totalEcoPoints,
    });
  }

  return Array.from(deptMap.entries())
    .map(([department, stats]) => ({
      department,
      vendorCount: stats.vendorCount,
      complianceRate: Math.round(stats.rateSum / Math.max(stats.vendorCount, 1)),
      divertedKg: stats.divertedKg,
      plasticKg: stats.plasticKg,
      totalEcoPoints: stats.totalEcoPoints,
    }))
    .sort((a, b) => b.totalEcoPoints - a.totalEcoPoints);
}
