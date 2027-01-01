import type {
  BusinessOS,
  ComputedBusinessOS,
  ComputedItemCost,
  ComputedSubMenu,
  MasterIngredient,
  RecipeIngredientLine,
} from '../types/business';
import type { SimulationState } from '../types/flow';
import { DEFAULT_SIMULATION } from '../types/flow';
import { roundPenny } from '../utils/format';

/** Converts recipe line qty into the same base scale as MasterIngredient.packSize. */
export function resolveIngredientLineCost(
  line: RecipeIngredientLine,
  ingredientMap: Map<string, MasterIngredient>,
  foodMult: number
): { cost: number; linked?: MasterIngredient } {
  const linked = line.ingredientId ? ingredientMap.get(line.ingredientId) : undefined;
  if (!linked || linked.packSize <= 0) {
    return { cost: roundPenny(line.batchCost * foodMult), linked };
  }

  let qtyInPackUnit = line.qty;
  // Simple unit normalization between g <-> kg and ml <-> L
  if (line.unit === 'kg' && linked.unit === 'g') qtyInPackUnit = line.qty * 1000;
  else if (line.unit === 'g' && linked.unit === 'kg') qtyInPackUnit = line.qty / 1000;
  else if (line.unit === 'L' && linked.unit === 'ml') qtyInPackUnit = line.qty * 1000;
  else if (line.unit === 'ml' && linked.unit === 'L') qtyInPackUnit = line.qty / 1000;

  const wastePct = line.wastePct > 0 ? line.wastePct : linked.wastePct;
  const effectivePackYield = Math.max(0.01, linked.packSize * (1 - Math.min(90, wastePct) / 100));
  const unitCost = linked.packPrice / effectivePackYield;
  const cost = roundPenny(qtyInPackUnit * unitCost * foodMult);
  return { cost, linked };
}

function qtyInMasterUnit(
  qty: number,
  fromUnit: string,
  masterUnit: string
): number {
  if (fromUnit === masterUnit) return qty;
  if (fromUnit === 'kg' && masterUnit === 'g') return qty * 1000;
  if (fromUnit === 'g' && masterUnit === 'kg') return qty / 1000;
  if (fromUnit === 'L' && masterUnit === 'ml') return qty * 1000;
  if (fromUnit === 'ml' && masterUnit === 'L') return qty / 1000;
  return qty;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeBusinessOS(
  biz: BusinessOS,
  simulation: SimulationState = DEFAULT_SIMULATION
): ComputedBusinessOS {
  const profile = biz.profile;
  const openDays = Math.max(1, profile.openDaysPerMonth || 30);
  const openHours = Math.max(1, profile.openHoursPerDay || 12);

  const volMult = Math.max(0.05, 1 + simulation.salesVolumePct / 100);
  const priceMult = Math.max(0.05, 1 + simulation.priceChangePct / 100);
  const foodMult = Math.max(0.05, 1 + simulation.foodCostPct / 100);
  const overheadMult = Math.max(0.05, 1 + simulation.overheadPct / 100);
  const extraWastePct = Math.max(0, simulation.wastePct);
  const totalWasteRate = Math.max(0, (profile.wastageAllowancePct || 0) + extraWastePct) / 100;

  const ingredientMap = new Map<string, MasterIngredient>();
  biz.ingredients.forEach((i) => ingredientMap.set(i.id, i));

  const subMenuMap = new Map(biz.subMenus.map((sm) => [sm.id, sm]));

  // 1. Payroll & Manpower pool
  const totalHeadcount = biz.staff.reduce((s, r) => s + Math.max(0, r.headcount), 0);
  const totalManpowerMonthly = roundPenny(
    biz.staff.reduce(
      (s, r) => s + Math.max(0, r.headcount) * Math.max(0, r.monthlySalaryPerPerson) * overheadMult,
      0
    )
  );
  const totalLaborHoursPerDay = roundPenny(
    biz.staff.reduce((s, r) => s + Math.max(0, r.headcount) * Math.max(0, r.hoursPerDay), 0)
  );

  // Allocate staff monthly cost across sub-menus (shared staff divided by sales share later)
  const dedicatedStaffBySubMenu: Record<string, number> = {};
  let sharedStaffPool = 0;
  for (const r of biz.staff) {
    const roleCost = Math.max(0, r.headcount) * Math.max(0, r.monthlySalaryPerPerson) * overheadMult;
    const targets = r.subMenuIds.filter((id) => subMenuMap.has(id));
    if (targets.length === 0) {
      sharedStaffPool += roleCost;
    } else {
      const share = roleCost / targets.length;
      targets.forEach((id) => {
        dedicatedStaffBySubMenu[id] = (dedicatedStaffBySubMenu[id] ?? 0) + share;
      });
    }
  }

  // 2. Preliminary item revenue / prep minutes for allocation weights
  const activeItems = biz.items.filter((it) => it.active !== false);
  const itemMonthlyQty: Record<string, number> = {};
  const itemMonthlyRev: Record<string, number> = {};
  const itemDailyPrepMins: Record<string, number> = {};
  const itemWeightedFactor: Record<string, number> = {};

  let grossSalesMonthly = 0;
  let dailyOrders = 0;
  let totalPrepMinsDay = 0;
  let totalFactorSum = 0;

  for (const it of activeItems) {
    const dailyQty = Math.max(0, it.dailyProjectedQty * volMult);
    const monthlyQty = dailyQty * openDays;
    const sellPrice = roundPenny(it.sellingPrice * priceMult);
    const rev = roundPenny(monthlyQty * sellPrice);

    const sellablePerBatch = Math.max(1, Math.floor(it.batchYieldCount / Math.max(1, it.piecesPerServing)));
    const dailyBatches = dailyQty > 0 ? dailyQty / sellablePerBatch : 0;
    const dailyPrep = dailyBatches * it.prepTimeBatchMins + dailyQty * it.cookTimePerOrderMins;

    itemMonthlyQty[it.id] = monthlyQty;
    itemMonthlyRev[it.id] = rev;
    itemDailyPrepMins[it.id] = dailyPrep;
    const factor = Math.max(0.1, it.overheadCountFactor || 1) * Math.max(1, monthlyQty);
    itemWeightedFactor[it.id] = factor;

    grossSalesMonthly += rev;
    dailyOrders += dailyQty;
    totalPrepMinsDay += dailyPrep;
    totalFactorSum += factor;
  }
  grossSalesMonthly = roundPenny(grossSalesMonthly);

  // 3. Expenses & Fixed Overhead pool
  let totalFixedOverheadMonthly = 0;
  let totalVariableExpensesMonthly = 0;
  for (const ex of biz.expenses) {
    if (ex.mode === 'percent_of_sales') {
      totalVariableExpensesMonthly += roundPenny(grossSalesMonthly * (Math.max(0, ex.percentOfSales) / 100));
    } else {
      totalFixedOverheadMonthly += roundPenny(Math.max(0, ex.monthlyAmount) * overheadMult);
    }
  }
  // Delivery commission on delivery share
  const deliveryFeesMonthly = roundPenny(
    grossSalesMonthly *
      (Math.max(0, profile.channels.deliveryPct) / 100) *
      (Math.max(0, profile.channels.deliveryCommissionPct) / 100)
  );
  const netSalesMonthly = roundPenny(Math.max(0, grossSalesMonthly - deliveryFeesMonthly));

  // Total allocatable overhead pool (fixed + variable expenses excluding delivery commission)
  const allocatableOverheadPool = roundPenny(totalFixedOverheadMonthly + totalVariableExpensesMonthly);
  const subMenuRevMap: Record<string, number> = {};
  for (const it of activeItems) {
    subMenuRevMap[it.subMenuId] = (subMenuRevMap[it.subMenuId] ?? 0) + (itemMonthlyRev[it.id] ?? 0);
  }

  // 4. Full per-item cost calculation
  const computedItems: ComputedItemCost[] = [];
  const itemsById: Record<string, ComputedItemCost> = {};
  const usageAgg: Record<
    string,
    { dailyQty: number; monthlySpend: number; usedIn: Set<string> }
  > = {};

  for (const it of biz.items) {
    const sm = subMenuMap.get(it.subMenuId);
    const sellablePerBatch = Math.max(1, Math.floor(it.batchYieldCount / Math.max(1, it.piecesPerServing)));
    const leftoverPieces = Math.max(0, it.batchYieldCount - sellablePerBatch * Math.max(1, it.piecesPerServing));

    // Ingredients cost
    const rawLines = it.ingredients.map((line) => {
      const { cost, linked } = resolveIngredientLineCost(line, ingredientMap, foodMult);
      return { line, resolvedCost: cost, linkedIngredient: linked };
    });
    const batchIngredientCost = roundPenny(rawLines.reduce((s, l) => s + l.resolvedCost, 0));
    const batchTotalCost = roundPenny(batchIngredientCost + Math.max(0, it.batchExtraFuelCost) * foodMult);
    const costPerPiece = roundPenny(batchTotalCost / Math.max(1, it.batchYieldCount));
    const foodMakingCostPerItem = roundPenny(batchTotalCost / sellablePerBatch);

    const ingredientLines = rawLines.map((l) => ({
      ...l,
      sharePct: batchIngredientCost > 0 ? roundPenny((l.resolvedCost / batchIngredientCost) * 100) : 0,
    }));

    // Packing cost per selling item
    const packingCostPerItem = roundPenny(
      it.packingItems.reduce((s, p) => s + Math.max(0, p.costPerItem) * foodMult, 0)
    );

    // Kitchen waste cost per item
    const wasteCostPerItem = roundPenny((foodMakingCostPerItem + packingCostPerItem) * totalWasteRate);

    const isActive = it.active !== false;
    const monthlyQty = isActive ? itemMonthlyQty[it.id] ?? 0 : 0;
    const monthlyRev = isActive ? itemMonthlyRev[it.id] ?? 0 : 0;
    const sellPrice = roundPenny(it.sellingPrice * priceMult);
    const dailyQty = isActive ? Math.max(0, it.dailyProjectedQty * volMult) : 0;
    const dailyBatchesNeeded = dailyQty > 0 ? dailyQty / sellablePerBatch : 0;
    const dailyPrepMins = isActive ? itemDailyPrepMins[it.id] ?? 0 : 0;

    // Labor allocation per item
    let laborCostPerItem = 0;
    if (it.manualLaborPerItem !== null && it.manualLaborPerItem >= 0) {
      laborCostPerItem = roundPenny(it.manualLaborPerItem * overheadMult);
    } else if (monthlyQty > 0) {
      const subRev = Math.max(1, subMenuRevMap[it.subMenuId] ?? 1);
      const itemShareInSub = monthlyRev / subRev;
      const dedicatedPool = dedicatedStaffBySubMenu[it.subMenuId] ?? 0;
      const sharedShare = grossSalesMonthly > 0 ? (monthlyRev / grossSalesMonthly) * sharedStaffPool : 0;
      laborCostPerItem = roundPenny((dedicatedPool * itemShareInSub + sharedShare) / monthlyQty);
    } else {
      // Fallback when qty=0 so Item Builder still shows meaningful estimate
      laborCostPerItem = roundPenny(
        ((it.prepTimeBatchMins / sellablePerBatch + it.cookTimePerOrderMins) / 60) *
          (totalLaborHoursPerDay > 0 ? totalManpowerMonthly / (totalLaborHoursPerDay * openDays) : 0)
      );
    }

    // Overhead allocation per item
    let overheadCostPerItem = 0;
    if (it.manualOverheadPerItem !== null && it.manualOverheadPerItem >= 0) {
      overheadCostPerItem = roundPenny(it.manualOverheadPerItem * overheadMult);
    } else if (monthlyQty > 0 && allocatableOverheadPool > 0) {
      if (profile.overheadMethod === 'equal_split') {
        const count = Math.max(1, activeItems.length);
        overheadCostPerItem = roundPenny((allocatableOverheadPool / count) / monthlyQty);
      } else if (profile.overheadMethod === 'prep_time' && totalPrepMinsDay > 0) {
        const share = dailyPrepMins / totalPrepMinsDay;
        overheadCostPerItem = roundPenny((allocatableOverheadPool * share) / monthlyQty);
      } else if (profile.overheadMethod === 'manual' && totalFactorSum > 0) {
        const share = (itemWeightedFactor[it.id] ?? 1) / totalFactorSum;
        overheadCostPerItem = roundPenny((allocatableOverheadPool * share) / monthlyQty);
      } else {
        // sales_share default
        const share = grossSalesMonthly > 0 ? monthlyRev / grossSalesMonthly : 0;
        overheadCostPerItem = roundPenny((allocatableOverheadPool * share) / monthlyQty);
      }
    }

    const fullMakingCostPerItem = roundPenny(
      foodMakingCostPerItem + packingCostPerItem + wasteCostPerItem + laborCostPerItem + overheadCostPerItem
    );
    const primeCostPerItem = roundPenny(foodMakingCostPerItem + packingCostPerItem + laborCostPerItem);

    // Pricing & Target Margin Engine (exact profit margin formula: Price = Cost / (1 - margin))
    const marginFrac = Math.min(0.95, Math.max(0.05, (it.targetMarginPct ?? 30) / 100));
    const suggestedPriceAtTargetMargin = roundPenny(fullMakingCostPerItem / (1 - marginFrac));
    const suggestedPrice30Margin = roundPenny(fullMakingCostPerItem / 0.7);
    const suggestedPriceFoodOnly30 = roundPenny((foodMakingCostPerItem + packingCostPerItem) / 0.3);

    const actualGrossProfitPerItem = roundPenny(sellPrice - foodMakingCostPerItem - packingCostPerItem);
    const actualProfitPerItem = roundPenny(sellPrice - fullMakingCostPerItem);
    const actualMarginPct = sellPrice > 0 ? roundPenny((actualProfitPerItem / sellPrice) * 100) : 0;
    const actualFoodCostPct = sellPrice > 0 ? roundPenny((foodMakingCostPerItem / sellPrice) * 100) : 0;
    const actualPrimeCostPct = sellPrice > 0 ? roundPenny((primeCostPerItem / sellPrice) * 100) : 0;

    // Track consolidated ingredient usage for active items
    if (isActive && dailyBatchesNeeded > 0) {
      for (const l of rawLines) {
        if (!l.linkedIngredient) continue;
        const mUnit = l.linkedIngredient.unit;
        const qtyPerBatch = qtyInMasterUnit(l.line.qty, l.line.unit, mUnit);
        if (!usageAgg[l.linkedIngredient.id]) {
          usageAgg[l.linkedIngredient.id] = { dailyQty: 0, monthlySpend: 0, usedIn: new Set() };
        }
        usageAgg[l.linkedIngredient.id].dailyQty += qtyPerBatch * dailyBatchesNeeded;
        usageAgg[l.linkedIngredient.id].monthlySpend += l.resolvedCost * dailyBatchesNeeded * openDays;
        usageAgg[l.linkedIngredient.id].usedIn.add(it.name);
      }
    }

    const computed: ComputedItemCost = {
      item: it,
      subMenuName: sm?.name ?? 'Unassigned',
      subMenuColor: sm?.color ?? '#64748B',
      ingredientLines,
      batchIngredientCost,
      batchTotalCost,
      sellablePlatesPerBatch: sellablePerBatch,
      leftoverPieces,
      costPerPiece,
      foodMakingCostPerItem,
      packingCostPerItem,
      laborCostPerItem,
      overheadCostPerItem,
      wasteCostPerItem,
      fullMakingCostPerItem,
      primeCostPerItem,
      suggestedPriceAtTargetMargin,
      suggestedPriceFoodOnly30,
      suggestedPrice30Margin,
      actualProfitPerItem,
      actualGrossProfitPerItem,
      actualMarginPct,
      actualFoodCostPct,
      actualPrimeCostPct,
      monthlyQty: Math.round(monthlyQty),
      dailyBatchesNeeded: roundPenny(dailyBatchesNeeded),
      dailyPrepMins: Math.round(dailyPrepMins),
      monthlyRevenue: monthlyRev,
      monthlyFoodCost: roundPenny(foodMakingCostPerItem * monthlyQty),
      monthlyPackingCost: roundPenny(packingCostPerItem * monthlyQty),
      monthlyLaborCost: roundPenny(laborCostPerItem * monthlyQty),
      monthlyOverheadCost: roundPenny(overheadCostPerItem * monthlyQty),
      monthlyProfit: roundPenny(actualProfitPerItem * monthlyQty),
      priceGapVsTarget: roundPenny(sellPrice - suggestedPriceAtTargetMargin),
      quadrant: 'Star',
    };
    computedItems.push(computed);
    itemsById[it.id] = computed;
  }

  // Classify BCG quadrants
  const activeComputed = computedItems.filter((c) => c.item.active !== false);
  const avgQty =
    activeComputed.length > 0
      ? activeComputed.reduce((s, c) => s + c.monthlyQty, 0) / activeComputed.length
      : 0;
  const avgMargin =
    activeComputed.length > 0
      ? activeComputed.reduce((s, c) => s + c.actualGrossProfitPerItem, 0) / activeComputed.length
      : 0;
  computedItems.forEach((c) => {
    const highPop = c.monthlyQty >= avgQty;
    const highProfit = c.actualGrossProfitPerItem >= avgMargin;
    c.quadrant =
      highPop && highProfit
        ? 'Star'
        : highPop && !highProfit
          ? 'Plowhorse'
          : !highPop && highProfit
            ? 'Puzzle'
            : 'Dog';
  });

  // 5. Sub-Menu Roll-ups
  const computedSubMenus: ComputedSubMenu[] = biz.subMenus.map((sm) => {
    const smItems = computedItems.filter((c) => c.item.subMenuId === sm.id);
    const totalMonthlySales = roundPenny(smItems.reduce((s, c) => s + c.monthlyRevenue, 0));
    const totalFoodCost = roundPenny(smItems.reduce((s, c) => s + c.monthlyFoodCost, 0));
    const totalPackingCost = roundPenny(smItems.reduce((s, c) => s + c.monthlyPackingCost, 0));
    const totalManpowerCost = roundPenny(smItems.reduce((s, c) => s + c.monthlyLaborCost, 0));
    const totalOverheadCost = roundPenny(smItems.reduce((s, c) => s + c.monthlyOverheadCost, 0));
    const totalMenuCost = roundPenny(totalFoodCost + totalPackingCost + totalManpowerCost + totalOverheadCost);
    const totalProfit = roundPenny(totalMonthlySales - totalMenuCost);
    const dailyPrepMins = Math.round(smItems.reduce((s, c) => s + c.dailyPrepMins, 0));
    const dailyQty = roundPenny(smItems.reduce((s, c) => s + (c.item.active !== false ? c.item.dailyProjectedQty * volMult : 0), 0));

    return {
      subMenu: sm,
      items: smItems,
      itemCount: smItems.length,
      totalMonthlySales,
      totalFoodCost,
      totalPackingCost,
      totalManpowerCost,
      totalOverheadCost,
      totalMenuCost,
      totalProfit,
      foodCostPct: totalMonthlySales > 0 ? roundPenny((totalFoodCost / totalMonthlySales) * 100) : 0,
      profitMarginPct: totalMonthlySales > 0 ? roundPenny((totalProfit / totalMonthlySales) * 100) : 0,
      dailyPrepMins,
      dailyQty,
      salesSharePct: grossSalesMonthly > 0 ? roundPenny((totalMonthlySales / grossSalesMonthly) * 100) : 0,
    };
  });

  // 6. Whole-Business Totals
  const totalFoodCostMonthly = roundPenny(activeComputed.reduce((s, c) => s + c.monthlyFoodCost, 0));
  const totalPackingCostMonthly = roundPenny(activeComputed.reduce((s, c) => s + c.monthlyPackingCost, 0));
  const totalWasteCostMonthly = roundPenny((totalFoodCostMonthly + totalPackingCostMonthly) * totalWasteRate);
  const totalExpensesMonthly = roundPenny(totalManpowerMonthly + totalFixedOverheadMonthly + totalVariableExpensesMonthly);
  const totalCostMonthly = roundPenny(
    totalFoodCostMonthly + totalPackingCostMonthly + totalWasteCostMonthly + totalExpensesMonthly
  );
  const primeCostMonthly = roundPenny(totalFoodCostMonthly + totalPackingCostMonthly + totalManpowerMonthly);
  const ebitdaMonthly = roundPenny(netSalesMonthly - totalCostMonthly);
  const depreciationMonthly = roundPenny(Math.max(0, profile.depreciationMonthly));
  const loanInterestMonthly = roundPenny(Math.max(0, profile.loanInterestMonthly));
  const ebt = roundPenny(ebitdaMonthly - depreciationMonthly - loanInterestMonthly);
  const taxMonthly = ebt > 0 ? roundPenny(ebt * (Math.max(0, profile.taxRatePct) / 100)) : 0;
  const netProfitMonthly = roundPenny(ebt - taxMonthly);

  const dailySales = roundPenny(grossSalesMonthly / openDays);
  const dailyOverheadBurn = roundPenny((totalFixedOverheadMonthly + totalManpowerMonthly) / openDays);
  const hourlyOverheadRate = roundPenny(dailyOverheadBurn / openHours);
  const overheadPerOrder = dailyOrders > 0 ? roundPenny(dailyOverheadBurn / dailyOrders) : 0;
  const kitchenUtilizationPct =
    totalLaborHoursPerDay > 0
      ? roundPenny((totalPrepMinsDay / (totalLaborHoursPerDay * 60)) * 100)
      : 0;

  // Break-even
  const variableTotal = totalFoodCostMonthly + totalPackingCostMonthly + totalWasteCostMonthly + totalVariableExpensesMonthly + deliveryFeesMonthly;
  const varRatio = grossSalesMonthly > 0 ? Math.min(0.98, variableTotal / grossSalesMonthly) : 0.35;
  const contribMarginRatio = Math.max(0.05, 1 - varRatio);
  const fixedMonthly = totalFixedOverheadMonthly + totalManpowerMonthly + depreciationMonthly + loanInterestMonthly;
  const breakEvenMonthlySales = roundPenny(fixedMonthly / contribMarginRatio);
  const avgTicket = dailyOrders > 0 ? dailySales / dailyOrders : Math.max(1, profile.avgTicketTarget);
  const breakEvenDailyOrders = roundPenny(breakEvenMonthlySales / openDays / Math.max(1, avgTicket));

  // ROI
  const annualProfit = roundPenny(netProfitMonthly * 12);
  const investment = Math.max(1, profile.initialInvestment || 1);
  const annualRoiPct = profile.initialInvestment > 0 ? roundPenny((annualProfit / investment) * 100) : 0;
  const paybackMonths =
    profile.initialInvestment > 0 && netProfitMonthly > 0
      ? roundPenny(profile.initialInvestment / netProfitMonthly)
      : null;

  // 7. Consolidated Ingredient Usage
  const ingredientUsage = biz.ingredients.map((ing) => {
    const agg = usageAgg[ing.id];
    const dailyQtyUsed = roundPenny(agg?.dailyQty ?? 0);
    const monthlyQtyUsed = roundPenny(dailyQtyUsed * openDays);
    const monthlySpend = roundPenny(agg?.monthlySpend ?? 0);
    const daysOfStockLeft =
      dailyQtyUsed > 0 ? roundPenny(ing.currentStockQty / dailyQtyUsed) : null;
    return {
      ingredient: ing,
      dailyQtyUsed,
      monthlyQtyUsed,
      monthlySpend,
      daysOfStockLeft,
      usedInItems: agg ? Array.from(agg.usedIn) : [],
      needsReorder: daysOfStockLeft !== null && daysOfStockLeft <= ing.reorderDays,
    };
  });

  // 8. 12-Month Sales Projection with compounding growth
  const gRate = (profile.monthlyGrowthPct || 0) / 100;
  const fixedAll = totalFixedOverheadMonthly + totalManpowerMonthly + depreciationMonthly + loanInterestMonthly;
  let cumulative = 0;
  const monthlyProjection = MONTH_LABELS.map((month, idx) => {
    const mult = Math.pow(1 + gRate, idx);
    const sales = roundPenny(netSalesMonthly * mult);
    const foodCost = roundPenny((totalFoodCostMonthly + totalPackingCostMonthly + totalWasteCostMonthly) * mult);
    const varExp = roundPenny(totalVariableExpensesMonthly * mult);
    const expenses = roundPenny(fixedAll + varExp);
    const profitBeforeTax = sales - foodCost - expenses;
    const tax = profitBeforeTax > 0 ? profitBeforeTax * (Math.max(0, profile.taxRatePct) / 100) : 0;
    const profit = roundPenny(profitBeforeTax - tax);
    cumulative = roundPenny(cumulative + profit);
    return {
      month,
      sales,
      foodCost,
      expenses,
      profit,
      cumulativeProfit: cumulative,
    };
  });

  // 9. Smart Operational & Margin Alerts
  const alerts: ComputedBusinessOS['alerts'] = [];
  computedItems.forEach((c) => {
    if (c.actualMarginPct < 15 && c.item.active !== false) {
      alerts.push({
        id: `margin_${c.item.id}`,
        severity: 'high',
        title: `${c.item.name} below 15% net margin`,
        detail: `Selling at ${c.item.sellingPrice.toFixed(0)} vs full cost ${c.fullMakingCostPerItem.toFixed(2)}. Target ${c.item.targetMarginPct}% price is ${c.suggestedPriceAtTargetMargin.toFixed(0)}.`,
        targetPage: 'item_builder',
        itemId: c.item.id,
      });
    }
    if (c.item.shelfLifeHours > 0 && c.item.shelfLifeHours <= 6 && c.item.active !== false) {
      alerts.push({
        id: `shelf_${c.item.id}`,
        severity: 'medium',
        title: `Short shelf life: ${c.item.name} (${c.item.shelfLifeHours}h)`,
        detail: `Prepare in smaller batches (${c.dailyBatchesNeeded.toFixed(1)} runs/day) to avoid spoilage.`,
        targetPage: 'operations',
        itemId: c.item.id,
      });
    }
  });
  ingredientUsage
    .filter((u) => u.needsReorder)
    .slice(0, 3)
    .forEach((u) => {
      alerts.push({
        id: `stock_${u.ingredient.id}`,
        severity: 'medium',
        title: `Low stock: ${u.ingredient.name}`,
        detail: `Only ~${u.daysOfStockLeft?.toFixed(1)} days remaining at current daily usage.`,
        targetPage: 'ingredients',
      });
    });
  if (kitchenUtilizationPct > 85) {
    alerts.push({
      id: 'util_high',
      severity: 'high',
      title: `Kitchen load at ${kitchenUtilizationPct.toFixed(0)}%`,
      detail: `Daily prep (${(totalPrepMinsDay / 60).toFixed(1)} hrs) is approaching total staff shift hours.`,
      targetPage: 'manpower',
    });
  }
  if (netProfitMonthly > 0 && alerts.length === 0) {
    alerts.push({
      id: 'healthy',
      severity: 'good',
      title: 'All menu items & operations look healthy',
      detail: `Operating at ${((netProfitMonthly / Math.max(1, netSalesMonthly)) * 100).toFixed(1)}% net margin with balanced prep load.`,
      targetPage: 'reports',
    });
  }

  return {
    profile,
    items: computedItems,
    itemsById,
    subMenus: computedSubMenus,
    grossSalesMonthly,
    deliveryFeesMonthly,
    netSalesMonthly,
    totalFoodCostMonthly,
    totalPackingCostMonthly,
    totalWasteCostMonthly,
    totalManpowerMonthly,
    totalFixedOverheadMonthly,
    totalVariableExpensesMonthly,
    totalExpensesMonthly,
    totalCostMonthly,
    primeCostMonthly,
    primeCostPct: netSalesMonthly > 0 ? roundPenny((primeCostMonthly / netSalesMonthly) * 100) : 0,
    foodCostPct: netSalesMonthly > 0 ? roundPenny((totalFoodCostMonthly / netSalesMonthly) * 100) : 0,
    ebitdaMonthly,
    depreciationMonthly,
    loanInterestMonthly,
    taxMonthly,
    netProfitMonthly,
    netMarginPct: netSalesMonthly > 0 ? roundPenny((netProfitMonthly / netSalesMonthly) * 100) : 0,
    dailySales,
    dailyOrders: roundPenny(dailyOrders),
    dailyPrepMinsTotal: Math.round(totalPrepMinsDay),
    dailyPrepHoursTotal: roundPenny(totalPrepMinsDay / 60),
    totalLaborHoursPerDay,
    kitchenUtilizationPct,
    dailyOverheadBurn,
    hourlyOverheadRate,
    overheadPerOrder,
    totalHeadcount,
    breakEvenMonthlySales,
    breakEvenDailyOrders,
    annualProfit,
    annualRoiPct,
    paybackMonths,
    ingredientUsage,
    monthlyProjection,
    alerts,
  };
}
