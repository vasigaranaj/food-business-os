import type { BusinessOS } from '../types/business';
import type { FlowEdge, FlowNode, Scenario } from '../types/flow';
import { attachDefaultGroups } from '../data/presets';
import { computeBusinessOS } from '../engine/businessCalc';
import { roundPenny } from '../utils/format';

/**
 * Default Business OS preset mirroring the user's exact hierarchy screenshot:
 * Main Menu ->
 *   Sub Menu 1 (Tiffin & Breakfast): Idly, Dosa, Vada
 *   Sub Menu 2 (Fast Food & Mains): Chicken Momos, Chicken Biriyani, Fried Rice
 * With exact INR Chicken Momos batch cost (₹493 for 2,300g -> 153 momos -> 25 plates).
 */
export function buildDefaultBusinessOS(): BusinessOS {
  return {
    id: 'biz_main_restaurant',
    updatedAt: new Date().toISOString(),
    profile: {
      name: 'Spice & Steam Kitchen',
      tagline: 'Tiffin, Momos & Fast Food — Full Business Structure',
      currency: 'INR',
      openDaysPerMonth: 30,
      openHoursPerDay: 12,
      seats: 24,
      avgTicketTarget: 120,
      taxRatePct: 12,
      depreciationMonthly: 4500,
      loanInterestMonthly: 3000,
      initialInvestment: 450000,
      targetNetMarginPct: 30,
      monthlyGrowthPct: 4,
      channels: {
        dineInPct: 50,
        takeoutPct: 25,
        deliveryPct: 25,
        deliveryCommissionPct: 18,
      },
      overheadMethod: 'sales_share',
      wastageAllowancePct: 2,
    },
    subMenus: [
      {
        id: 'sm_tiffin',
        name: 'Sub Menu 1 · Tiffin & Breakfast',
        code: 'SM-01',
        color: '#EAB308',
        description: 'High-volume morning staples with fast serving time and strong base margins.',
        station: 'Tiffin Griddle',
        active: true,
      },
      {
        id: 'sm_mains',
        name: 'Sub Menu 2 · Fast Food & Mains',
        code: 'SM-02',
        color: '#7C3AED',
        description: 'Signature evening steam, wok, and dum dishes driving higher ticket sizes.',
        station: 'Steamer & Wok',
        active: true,
      },
    ],
    ingredients: [
      { id: 'mi_chicken', name: 'Boneless Chicken', category: 'protein', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 350, wastePct: 0, supplier: 'Fresh Poultry Co.', shelfLifeDays: 2, storage: 'chilled', reorderDays: 1, currentStockQty: 12000 },
      { id: 'mi_onion', name: 'Red Onion', category: 'produce', unit: 'g', packSize: 1500, packUnit: '1.5 kg', packPrice: 70, wastePct: 0, supplier: 'City Mandi', shelfLifeDays: 10, storage: 'ambient', reorderDays: 2, currentStockQty: 22000 },
      { id: 'mi_ginger', name: 'Ginger', category: 'produce', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 500, wastePct: 0, supplier: 'City Mandi', shelfLifeDays: 7, storage: 'ambient', reorderDays: 2, currentStockQty: 1500 },
      { id: 'mi_coriander', name: 'Coriander Bunch', category: 'produce', unit: 'bunch', packSize: 1, packUnit: '1 bunch', packPrice: 10, wastePct: 0, supplier: 'City Mandi', shelfLifeDays: 3, storage: 'chilled', reorderDays: 1, currentStockQty: 15 },
      { id: 'mi_oil', name: 'Cooking Oil', category: 'oil_spice', unit: 'g', packSize: 1000, packUnit: '1 L / kg', packPrice: 400, wastePct: 0, supplier: 'Metro Wholesale', shelfLifeDays: 90, storage: 'ambient', reorderDays: 5, currentStockQty: 8000 },
      { id: 'mi_masala', name: 'House Masala Mix', category: 'oil_spice', unit: 'g', packSize: 500, packUnit: '500 g', packPrice: 285, wastePct: 0, supplier: 'Spice House', shelfLifeDays: 45, storage: 'ambient', reorderDays: 5, currentStockQty: 3000 },
      { id: 'mi_salt', name: 'Salt / MSG', category: 'oil_spice', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 200, wastePct: 0, supplier: 'Metro Wholesale', shelfLifeDays: 180, storage: 'ambient', reorderDays: 7, currentStockQty: 2000 },
      { id: 'mi_maida', name: 'Maida (Refined Flour)', category: 'dry_goods', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 48, wastePct: 0, supplier: 'Metro Wholesale', shelfLifeDays: 60, storage: 'ambient', reorderDays: 4, currentStockQty: 15000 },
      { id: 'mi_rice_idly', name: 'Idly / Dosa Rice', category: 'dry_goods', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 56, wastePct: 0, supplier: 'Grain Traders', shelfLifeDays: 120, storage: 'ambient', reorderDays: 5, currentStockQty: 35000 },
      { id: 'mi_urad', name: 'Urad Dal', category: 'dry_goods', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 135, wastePct: 0, supplier: 'Grain Traders', shelfLifeDays: 120, storage: 'ambient', reorderDays: 5, currentStockQty: 10000 },
      { id: 'mi_basmati', name: 'Basmati Rice', category: 'dry_goods', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 115, wastePct: 0, supplier: 'Grain Traders', shelfLifeDays: 180, storage: 'ambient', reorderDays: 5, currentStockQty: 25000 },
      { id: 'mi_curd', name: 'Curd / Yogurt', category: 'dairy', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 80, wastePct: 0, supplier: 'Local Dairy', shelfLifeDays: 4, storage: 'chilled', reorderDays: 1, currentStockQty: 6000 },
      { id: 'mi_veggies', name: 'Mixed Wok Vegetables', category: 'produce', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 75, wastePct: 8, supplier: 'City Mandi', shelfLifeDays: 3, storage: 'chilled', reorderDays: 1, currentStockQty: 9000 },
      { id: 'mi_sauce', name: 'Soy / Chilli Sauce', category: 'oil_spice', unit: 'ml', packSize: 1000, packUnit: '1 L', packPrice: 160, wastePct: 0, supplier: 'Metro Wholesale', shelfLifeDays: 90, storage: 'ambient', reorderDays: 5, currentStockQty: 4000 },
      { id: 'mi_chutney_base', name: 'Coconut & Tomato Chutney', category: 'produce', unit: 'g', packSize: 1000, packUnit: '1 kg', packPrice: 95, wastePct: 5, supplier: 'Fresh Prep', shelfLifeDays: 1, storage: 'chilled', reorderDays: 1, currentStockQty: 5000 },
    ],
    items: [
      // SUB MENU 1: TIFFIN & BREAKFAST
      {
        id: 'item_idly',
        subMenuId: 'sm_tiffin',
        name: 'Idly (3 pcs)',
        code: 'TF-01',
        diet: 'vegan',
        active: true,
        unitLabel: 'plate',
        pieceLabel: 'idly',
        batchYieldCount: 60,
        piecesPerServing: 3,
        cookedYieldGrams: 3000,
        targetGramsPerPiece: 50,
        batchExtraFuelCost: 22,
        ingredients: [
          { id: 'l_id1', ingredientId: 'mi_rice_idly', name: 'Idly Rice', qty: 1000, unit: 'g', batchCost: 56, wastePct: 0 },
          { id: 'l_id2', ingredientId: 'mi_urad', name: 'Urad Dal', qty: 250, unit: 'g', batchCost: 34, wastePct: 0 },
          { id: 'l_id3', ingredientId: 'mi_chutney_base', name: 'Chutney & Sambar', qty: 650, unit: 'g', batchCost: 65, wastePct: 0 },
          { id: 'l_id4', ingredientId: 'mi_salt', name: 'Salt', qty: 25, unit: 'g', batchCost: 5, wastePct: 0 },
        ],
        packingItems: [
          { id: 'pk_id1', name: 'Banana leaf / box', costPerItem: 3 },
          { id: 'pk_id2', name: 'Chutney pouch', costPerItem: 1.5 },
        ],
        prepTimeBatchMins: 40,
        cookTimePerOrderMins: 1,
        shelfLifeHours: 6,
        storageNote: 'ambient',
        station: 'Tiffin Griddle',
        manualLaborPerItem: null,
        manualOverheadPerItem: null,
        overheadCountFactor: 0.8,
        targetMarginPct: 30,
        sellingPrice: 55,
        dailyProjectedQty: 35,
        weekdayMultiplier: 0.95,
        weekendMultiplier: 1.25,
        notes: 'Batter fermented overnight; high-margin breakfast anchor.',
      },
      {
        id: 'item_dosa',
        subMenuId: 'sm_tiffin',
        name: 'Masala / Plain Dosa',
        code: 'TF-02',
        diet: 'veg',
        active: true,
        unitLabel: 'plate',
        pieceLabel: 'dosa',
        batchYieldCount: 30,
        piecesPerServing: 1,
        cookedYieldGrams: 3200,
        targetGramsPerPiece: 105,
        batchExtraFuelCost: 35,
        ingredients: [
          { id: 'l_ds1', ingredientId: 'mi_rice_idly', name: 'Dosa Rice', qty: 1200, unit: 'g', batchCost: 67, wastePct: 0 },
          { id: 'l_ds2', ingredientId: 'mi_urad', name: 'Urad Dal', qty: 350, unit: 'g', batchCost: 47, wastePct: 0 },
          { id: 'l_ds3', ingredientId: 'mi_oil', name: 'Cooking Oil / Ghee', qty: 150, unit: 'g', batchCost: 60, wastePct: 0 },
          { id: 'l_ds4', ingredientId: 'mi_onion', name: 'Onion Masala', qty: 600, unit: 'g', batchCost: 28, wastePct: 0 },
          { id: 'l_ds5', ingredientId: 'mi_chutney_base', name: 'Chutney & Sambar', qty: 900, unit: 'g', batchCost: 90, wastePct: 0 },
        ],
        packingItems: [
          { id: 'pk_ds1', name: 'Foil wrapper / box', costPerItem: 4 },
          { id: 'pk_ds2', name: '2x Chutney cups', costPerItem: 2 },
        ],
        prepTimeBatchMins: 45,
        cookTimePerOrderMins: 3,
        shelfLifeHours: 4,
        storageNote: 'chilled',
        station: 'Tiffin Griddle',
        manualLaborPerItem: null,
        manualOverheadPerItem: null,
        overheadCountFactor: 1.0,
        targetMarginPct: 30,
        sellingPrice: 75,
        dailyProjectedQty: 30,
        weekdayMultiplier: 0.9,
        weekendMultiplier: 1.35,
        notes: 'Made fresh to order; serve immediately for crisp texture.',
      },
      {
        id: 'item_vada',
        subMenuId: 'sm_tiffin',
        name: 'Medu Vada (2 pcs)',
        code: 'TF-03',
        diet: 'vegan',
        active: true,
        unitLabel: 'plate',
        pieceLabel: 'vada',
        batchYieldCount: 40,
        piecesPerServing: 2,
        cookedYieldGrams: 1800,
        targetGramsPerPiece: 45,
        batchExtraFuelCost: 28,
        ingredients: [
          { id: 'l_vd1', ingredientId: 'mi_urad', name: 'Urad Dal', qty: 600, unit: 'g', batchCost: 81, wastePct: 0 },
          { id: 'l_vd2', ingredientId: 'mi_oil', name: 'Frying Oil', qty: 200, unit: 'g', batchCost: 80, wastePct: 0 },
          { id: 'l_vd3', ingredientId: 'mi_onion', name: 'Onion & Chilli', qty: 250, unit: 'g', batchCost: 12, wastePct: 0 },
          { id: 'l_vd4', ingredientId: 'mi_chutney_base', name: 'Chutney', qty: 350, unit: 'g', batchCost: 35, wastePct: 0 },
        ],
        packingItems: [
          { id: 'pk_vd1', name: 'Oil-proof paper bag', costPerItem: 2 },
          { id: 'pk_vd2', name: 'Chutney pouch', costPerItem: 1.5 },
        ],
        prepTimeBatchMins: 35,
        cookTimePerOrderMins: 2,
        shelfLifeHours: 4,
        storageNote: 'ambient',
        station: 'Tiffin Griddle',
        manualLaborPerItem: null,
        manualOverheadPerItem: null,
        overheadCountFactor: 0.9,
        targetMarginPct: 30,
        sellingPrice: 50,
        dailyProjectedQty: 24,
        weekdayMultiplier: 0.9,
        weekendMultiplier: 1.3,
        notes: 'Best paired with Idly combo.',
      },

      // SUB MENU 2: FAST FOOD & MAINS
      {
        id: 'item_momos',
        subMenuId: 'sm_mains',
        name: 'Chicken Momos (6 pcs)',
        code: 'FF-01',
        diet: 'non_veg',
        active: true,
        unitLabel: 'plate',
        pieceLabel: 'momo',
        batchYieldCount: 153,
        piecesPerServing: 6,
        cookedYieldGrams: 2300,
        targetGramsPerPiece: 15,
        batchExtraFuelCost: 25,
        ingredients: [
          { id: 'l_mm1', ingredientId: 'mi_chicken', name: 'Chicken (1 kg)', qty: 1000, unit: 'g', batchCost: 350, wastePct: 0 },
          { id: 'l_mm2', ingredientId: 'mi_onion', name: 'Onion (1.5 kg)', qty: 1500, unit: 'g', batchCost: 70, wastePct: 0 },
          { id: 'l_mm3', ingredientId: 'mi_ginger', name: 'Ginger (40 g)', qty: 40, unit: 'g', batchCost: 20, wastePct: 0 },
          { id: 'l_mm4', ingredientId: 'mi_oil', name: 'Oil (50 g)', qty: 50, unit: 'g', batchCost: 20, wastePct: 0 },
          { id: 'l_mm5', ingredientId: 'mi_masala', name: 'Masala Mix (35 g)', qty: 35, unit: 'g', batchCost: 20, wastePct: 0 },
          { id: 'l_mm6', ingredientId: 'mi_coriander', name: 'Coriander (1 bunch)', qty: 1, unit: 'bunch', batchCost: 10, wastePct: 0 },
          { id: 'l_mm7', ingredientId: 'mi_salt', name: 'Salt / MSG (15 g)', qty: 15, unit: 'g', batchCost: 3, wastePct: 0 },
          { id: 'l_mm8', ingredientId: 'mi_maida', name: 'Maida Wrappers', qty: 650, unit: 'g', batchCost: 31, wastePct: 0 },
        ],
        packingItems: [
          { id: 'pk_mm1', name: 'Steam tray / box', costPerItem: 4.5 },
          { id: 'pk_mm2', name: 'Red chutney & mayo cups', costPerItem: 3.5 },
          { id: 'pk_mm3', name: 'Toothpick & tissue', costPerItem: 1 },
        ],
        prepTimeBatchMins: 65,
        cookTimePerOrderMins: 6,
        shelfLifeHours: 24,
        storageNote: 'chilled',
        station: 'Steamer & Wok',
        manualLaborPerItem: null,
        manualOverheadPerItem: null,
        overheadCountFactor: 1.0,
        targetMarginPct: 30,
        sellingPrice: 90,
        dailyProjectedQty: 32,
        weekdayMultiplier: 0.9,
        weekendMultiplier: 1.4,
        notes: 'Exact filling match: ₹493 masala yields 2,300g → 153 momos (15g/pc) → 25 full plates.',
      },
      {
        id: 'item_biriyani',
        subMenuId: 'sm_mains',
        name: 'Chicken Biriyani',
        code: 'FF-02',
        diet: 'non_veg',
        active: true,
        unitLabel: 'plate',
        pieceLabel: 'plate',
        batchYieldCount: 12,
        piecesPerServing: 1,
        cookedYieldGrams: 5400,
        targetGramsPerPiece: 450,
        batchExtraFuelCost: 48,
        ingredients: [
          { id: 'l_br1', ingredientId: 'mi_chicken', name: 'Chicken', qty: 2000, unit: 'g', batchCost: 700, wastePct: 0 },
          { id: 'l_br2', ingredientId: 'mi_basmati', name: 'Basmati Rice', qty: 1500, unit: 'g', batchCost: 172.5, wastePct: 0 },
          { id: 'l_br3', ingredientId: 'mi_onion', name: 'Onion', qty: 1000, unit: 'g', batchCost: 47, wastePct: 0 },
          { id: 'l_br4', ingredientId: 'mi_curd', name: 'Curd', qty: 500, unit: 'g', batchCost: 40, wastePct: 0 },
          { id: 'l_br5', ingredientId: 'mi_oil', name: 'Oil / Ghee', qty: 200, unit: 'g', batchCost: 80, wastePct: 0 },
          { id: 'l_br6', ingredientId: 'mi_masala', name: 'Biriyani Masala', qty: 90, unit: 'g', batchCost: 51, wastePct: 0 },
          { id: 'l_br7', ingredientId: 'mi_coriander', name: 'Mint & Coriander', qty: 2, unit: 'bunch', batchCost: 20, wastePct: 0 },
        ],
        packingItems: [
          { id: 'pk_br1', name: '750ml Microwave box', costPerItem: 7 },
          { id: 'pk_br2', name: 'Raita & salna cup', costPerItem: 3 },
          { id: 'pk_br3', name: 'Spoon & carry bag', costPerItem: 2 },
        ],
        prepTimeBatchMins: 85,
        cookTimePerOrderMins: 2,
        shelfLifeHours: 8,
        storageNote: 'ambient',
        station: 'Dum Handi',
        manualLaborPerItem: null,
        manualOverheadPerItem: null,
        overheadCountFactor: 1.3,
        targetMarginPct: 30,
        sellingPrice: 190,
        dailyProjectedQty: 22,
        weekdayMultiplier: 0.85,
        weekendMultiplier: 1.45,
        notes: 'Highest revenue per plate; keep handi hot held for peak hours.',
      },
      {
        id: 'item_fried_rice',
        subMenuId: 'sm_mains',
        name: 'Chicken Fried Rice',
        code: 'FF-03',
        diet: 'non_veg',
        active: true,
        unitLabel: 'plate',
        pieceLabel: 'plate',
        batchYieldCount: 10,
        piecesPerServing: 1,
        cookedYieldGrams: 3500,
        targetGramsPerPiece: 350,
        batchExtraFuelCost: 30,
        ingredients: [
          { id: 'l_fr1', ingredientId: 'mi_basmati', name: 'Cooked Rice Base', qty: 1100, unit: 'g', batchCost: 126.5, wastePct: 0 },
          { id: 'l_fr2', ingredientId: 'mi_chicken', name: 'Shredded Chicken', qty: 750, unit: 'g', batchCost: 262.5, wastePct: 0 },
          { id: 'l_fr3', ingredientId: 'mi_veggies', name: 'Mixed Wok Veg', qty: 700, unit: 'g', batchCost: 57, wastePct: 8 },
          { id: 'l_fr4', ingredientId: 'mi_sauce', name: 'Soy & Chilli Sauce', qty: 140, unit: 'ml', batchCost: 22.4, wastePct: 0 },
          { id: 'l_fr5', ingredientId: 'mi_oil', name: 'Wok Oil', qty: 110, unit: 'g', batchCost: 44, wastePct: 0 },
        ],
        packingItems: [
          { id: 'pk_fr1', name: 'Takeaway container', costPerItem: 6 },
          { id: 'pk_fr2', name: 'Ketchup & fork', costPerItem: 2 },
        ],
        prepTimeBatchMins: 25,
        cookTimePerOrderMins: 5,
        shelfLifeHours: 6,
        storageNote: 'chilled',
        station: 'Steamer & Wok',
        manualLaborPerItem: null,
        manualOverheadPerItem: null,
        overheadCountFactor: 1.0,
        targetMarginPct: 30,
        sellingPrice: 140,
        dailyProjectedQty: 20,
        weekdayMultiplier: 0.9,
        weekendMultiplier: 1.35,
        notes: 'Fast wok turnaround; great dinner combo with Momos.',
      },
    ],
    staff: [
      { id: 'st_tiffin', role: 'Tiffin Master', headcount: 1, monthlySalaryPerPerson: 18000, hoursPerDay: 8, daysPerMonth: 28, subMenuIds: ['sm_tiffin'], station: 'Tiffin Griddle' },
      { id: 'st_fastfood', role: 'Momos & Wok Chef', headcount: 1, monthlySalaryPerPerson: 22000, hoursPerDay: 9, daysPerMonth: 28, subMenuIds: ['sm_mains'], station: 'Steamer & Wok' },
      { id: 'st_helper', role: 'Kitchen Helper / Packer', headcount: 2, monthlySalaryPerPerson: 12000, hoursPerDay: 9, daysPerMonth: 28, subMenuIds: [], station: 'All Stations' },
    ],
    expenses: [
      { id: 'ex_rent', name: 'Shop Rent & Maintenance', category: 'occupancy', mode: 'fixed', monthlyAmount: 28000, percentOfSales: 0 },
      { id: 'ex_eb', name: 'Electricity (EB)', category: 'utilities', mode: 'fixed', monthlyAmount: 6500, percentOfSales: 0 },
      { id: 'ex_gas', name: 'Commercial LPG Gas', category: 'utilities', mode: 'fixed', monthlyAmount: 7800, percentOfSales: 0 },
      { id: 'ex_water', name: 'Water & Cleaning', category: 'utilities', mode: 'fixed', monthlyAmount: 2200, percentOfSales: 0 },
      { id: 'ex_mkt', name: 'Local Ads & Social Promos', category: 'marketing', mode: 'percent_of_sales', monthlyAmount: 0, percentOfSales: 2.5 },
      { id: 'ex_pos', name: 'POS, Internet & Misc Admin', category: 'software_admin', mode: 'fixed', monthlyAmount: 2500, percentOfSales: 0 },
    ],
  };
}

/**
 * Generates a clean visual Node Canvas matching the user's uploaded hierarchy diagram:
 * Top: Gross Sale / Net Sale / Profit <- Sales <- Total Cost & Expenses
 * Middle: Main Menu -> Sub Menu 1 & Sub Menu 2 -> Total Menu Cost -> Manpower / Food Cost / Profitability
 * Bottom: Sub Menu items -> Ingredients Cost
 */
export function generateCanvasFromBusinessOS(biz: BusinessOS): Scenario {
  const computed = computeBusinessOS(biz);
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];

  // 1. Main Business Hub (Top center: Gross Sale, Net Sale, Profit)
  nodes.push({
    id: 'os_hub',
    type: 'business_hub',
    title: `${biz.profile.name} (Whole Business)`,
    subtitle: 'Gross Sale · Net Sale · Profit',
    x: 920,
    y: 40,
    color: '#059669',
    data: {
      depreciation: biz.profile.depreciationMonthly,
      interest: biz.profile.loanInterestMonthly,
      taxRate: biz.profile.taxRatePct,
      daysPerMonth: biz.profile.openDaysPerMonth,
      avgTicket: biz.profile.avgTicketTarget,
      manualRevenue: 0,
      manualCogs: 0,
      manualExpenses: 0,
    },
  });

  // 2. ROI Node right of Hub
  nodes.push({
    id: 'os_roi',
    type: 'roi',
    title: 'ROI & Payback',
    subtitle: 'Capital return',
    x: 1260,
    y: 80,
    color: '#10B981',
    data: {
      initialInvestment: biz.profile.initialInvestment,
      monthlyWorkingCapital: 0,
      manualMonthlyProfit: 0,
    },
  });
  edges.push({
    id: 'e_os_hub_roi',
    sourceId: 'os_hub',
    sourcePort: 'net_profit',
    targetId: 'os_roi',
    targetPort: 'net_profit',
    splitPercent: 100,
  });

  // 3. Sub-Menu Items laid out by Sub Menu column
  let colY = 40;
  computed.subMenus.forEach((sm, smIdx) => {
    const baseX = smIdx === 0 ? 40 : 40;
    const itemIds: string[] = [];

    sm.items.forEach((ci) => {
      const nodeId = `os_item_${ci.item.id}`;
      itemIds.push(nodeId);
      nodes.push({
        id: nodeId,
        type: 'menu_item',
        title: ci.item.name,
        subtitle: sm.subMenu.name,
        x: baseX,
        y: colY,
        color: sm.subMenu.color,
        data: {
          category: sm.subMenu.name,
          sellPrice: ci.item.sellingPrice,
          monthlyQty: ci.monthlyQty,
          ingredients: [
            { id: `f_${ci.item.id}`, name: 'Food Making Cost', cost: ci.foodMakingCostPerItem, unit: ci.item.unitLabel },
            { id: `p_${ci.item.id}`, name: 'Packing Cost', cost: ci.packingCostPerItem, unit: ci.item.unitLabel },
            { id: `w_${ci.item.id}`, name: 'Waste Reserve', cost: ci.wasteCostPerItem, unit: ci.item.unitLabel },
          ],
        },
      });
      edges.push(
        { id: `e_rev_${ci.item.id}`, sourceId: nodeId, sourcePort: 'revenue', targetId: 'os_hub', targetPort: 'revenue', splitPercent: 100 },
        { id: `e_cog_${ci.item.id}`, sourceId: nodeId, sourcePort: 'cogs', targetId: 'os_hub', targetPort: 'cogs', splitPercent: 100 }
      );
      colY += 235;
    });
    colY += 40;
  });

  // 4. Manpower Node
  const manpowerNodeId = 'os_manpower';
  nodes.push({
    id: manpowerNodeId,
    type: 'expense',
    title: 'Menu Manpower & Staff',
    subtitle: `${computed.totalHeadcount} staff`,
    x: 470,
    y: 120,
    color: '#DC2626',
    data: {
      expenseMode: 'fixed',
      expenseCategory: 'labor',
      useSubItems: true,
      expenseAmount: computed.totalManpowerMonthly,
      subItems: biz.staff.map((st) => ({
        id: st.id,
        name: `${st.role} (×${st.headcount})`,
        amount: roundPenny(st.headcount * st.monthlySalaryPerPerson),
      })),
    },
  });
  edges.push({
    id: 'e_os_manpower',
    sourceId: manpowerNodeId,
    sourcePort: 'amount',
    targetId: 'os_hub',
    targetPort: 'expenses',
    splitPercent: 100,
  });

  // 5. Operating Expenses Node
  const expNodeId = 'os_expenses';
  const fixedExps = biz.expenses.filter((e) => e.mode === 'fixed');
  nodes.push({
    id: expNodeId,
    type: 'expense',
    title: 'Fixed Overhead & Utilities',
    subtitle: 'Rent, EB, Gas, Water',
    x: 470,
    y: 360,
    color: '#EA580C',
    data: {
      expenseMode: 'fixed',
      expenseCategory: 'occupancy',
      useSubItems: true,
      expenseAmount: fixedExps.reduce((s, e) => s + e.monthlyAmount, 0),
      subItems: fixedExps.map((e) => ({
        id: e.id,
        name: e.name,
        amount: e.monthlyAmount,
      })),
    },
  });
  edges.push({
    id: 'e_os_exp',
    sourceId: expNodeId,
    sourcePort: 'amount',
    targetId: 'os_hub',
    targetPort: 'expenses',
    splitPercent: 100,
  });

  // 6. Delivery Commission % node
  if (biz.profile.channels.deliveryPct > 0 && biz.profile.channels.deliveryCommissionPct > 0) {
    const effectivePct = roundPenny(
      (biz.profile.channels.deliveryPct / 100) * biz.profile.channels.deliveryCommissionPct
    );
    const delNodeId = 'os_delivery_fee';
    nodes.push({
      id: delNodeId,
      type: 'expense',
      title: 'Delivery Platform Fees',
      subtitle: `${biz.profile.channels.deliveryPct}% orders @ ${biz.profile.channels.deliveryCommissionPct}%`,
      x: 470,
      y: 590,
      color: '#9333EA',
      data: {
        expenseMode: 'percent_of_revenue',
        expenseCategory: 'platform_fee',
        expensePercent: effectivePct,
      },
    });
    edges.push(
      { id: 'e_os_hub_del_rev', sourceId: 'os_hub', sourcePort: 'net_revenue', targetId: delNodeId, targetPort: 'revenue', splitPercent: 100 },
      { id: 'e_os_del_exp', sourceId: delNodeId, sourcePort: 'amount', targetId: 'os_hub', targetPort: 'expenses', splitPercent: 100 }
    );
  }

  return attachDefaultGroups({
    id: `os_canvas_${Date.now()}`,
    name: `${biz.profile.name} Flow`,
    description: 'Auto-synced directly from your 10-page Business OS hierarchy.',
    updatedAt: new Date().toISOString(),
    currency: biz.profile.currency,
    nodes,
    edges,
  });
}
