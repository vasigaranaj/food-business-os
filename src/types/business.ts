export type BusinessPageId =
  | 'overview'     // 01: Whole Business (Master Hierarchy Tree)
  | 'operations'   // 02: Operations & Kitchen Capacity
  | 'menus'        // 03: Main Menu & Sub-Menus
  | 'item_builder' // 04: Deep Item Builder (Ingredients, Yield, Packing, Prep, Shelf Life, 30% Margin)
  | 'ingredients'  // 05: Master Ingredients & Inventory Ledger
  | 'manpower'     // 06: Manpower & Shifts
  | 'expenses'     // 07: Expenses & Fixed Overhead
  | 'projections'  // 08: Sales Projections & Channel Mix
  | 'canvas'       // 09: Nodal Flow Canvas, Menu Matrix & Offer Lab
  | 'reports';     // 10: Master Penny P&L, Sheet & ROI

export type StorageType = 'ambient' | 'chilled' | 'frozen';
export type DietTag = 'veg' | 'non_veg' | 'vegan' | 'egg';
export type OverheadMethod = 'sales_share' | 'equal_split' | 'prep_time' | 'manual';

export interface BusinessProfile {
  name: string;
  tagline: string;
  currency: string;
  openDaysPerMonth: number;
  openHoursPerDay: number;
  seats: number;
  avgTicketTarget: number;
  taxRatePct: number;
  depreciationMonthly: number;
  loanInterestMonthly: number;
  initialInvestment: number;
  targetNetMarginPct: number;
  monthlyGrowthPct: number;
  channels: {
    dineInPct: number;
    takeoutPct: number;
    deliveryPct: number;
    deliveryCommissionPct: number;
  };
  overheadMethod: OverheadMethod;
  wastageAllowancePct: number; // kitchen-wide general waste %
}

export interface SubMenu {
  id: string;
  name: string;
  code: string;
  color: string;
  description: string;
  station: string;
  active: boolean;
}

export interface MasterIngredient {
  id: string;
  name: string;
  category: 'protein' | 'produce' | 'dry_goods' | 'oil_spice' | 'dairy' | 'packaging' | 'other';
  unit: 'g' | 'kg' | 'ml' | 'L' | 'pc' | 'bunch' | 'pack';
  packSize: number;      // e.g., 1000 (for 1kg expressed in g)
  packUnit: string;      // e.g., "1 kg", "1 bunch", "1 L"
  packPrice: number;     // e.g., 350 for 1kg chicken
  wastePct: number;      // trim/peel loss %
  supplier: string;
  shelfLifeDays: number;
  storage: StorageType;
  reorderDays: number;   // alert threshold in days of stock
  currentStockQty: number;
}

export interface RecipeIngredientLine {
  id: string;
  ingredientId?: string; // optional link to MasterIngredient for live supplier price sync
  name: string;
  qty: number;
  unit: 'g' | 'kg' | 'ml' | 'L' | 'pc' | 'bunch' | 'pack';
  batchCost: number;     // used directly when unlinked, or overridden
  wastePct: number;
}

export interface PackingCostLine {
  id: string;
  name: string;          // e.g., "Paper box", "Chutney cup", "Spoon & tissue"
  costPerItem: number;
}

export interface MenuItemSpec {
  id: string;
  subMenuId: string;
  name: string;
  code: string;
  diet: DietTag;
  active: boolean;
  unitLabel: string;           // e.g., "plate", "pc", "bowl"
  pieceLabel: string;          // e.g., "momo", "idly", "dosa"
  // Batch & Yield
  batchYieldCount: number;     // how many sellable pieces or items can be made from one batch
  piecesPerServing: number;    // e.g., 6 momos per plate, 3 idlys per plate
  cookedYieldGrams: number;    // optional cooked batch weight
  targetGramsPerPiece: number; // optional grams per piece
  batchExtraFuelCost: number;  // gas/oil/steam per batch
  // Ingredients
  ingredients: RecipeIngredientLine[];
  // Packing per selling item (plate/order)
  packingItems: PackingCostLine[];
  // Operations
  prepTimeBatchMins: number;   // total minutes to prepare one batch
  cookTimePerOrderMins: number;// minutes to plate/serve per order
  shelfLifeHours: number;      // cooked/prepared shelf life in hours
  storageNote: StorageType;
  station: string;
  // Manpower & Overhead
  manualLaborPerItem: number | null;    // null = auto allocate from linked staff role/sub-menu
  manualOverheadPerItem: number | null; // null = auto allocate using BusinessProfile.overheadMethod
  overheadCountFactor: number;          // weight multiplier (1.0 = normal, 1.5 = heavy equipment/gas)
  // Pricing & Demand
  targetMarginPct: number;     // default 30% net/gross target margin!
  sellingPrice: number;        // actual menu price
  dailyProjectedQty: number;   // average plates/items sold per day
  weekdayMultiplier: number;   // default 0.9
  weekendMultiplier: number;   // default 1.3
  notes?: string;
}

export interface StaffRole {
  id: string;
  role: string;
  headcount: number;
  monthlySalaryPerPerson: number;
  hoursPerDay: number;
  daysPerMonth: number;
  subMenuIds: string[]; // empty = shared across entire kitchen
  station: string;
}

export type BizExpenseCategory =
  | 'occupancy'
  | 'utilities'
  | 'marketing'
  | 'platform_fee'
  | 'packaging_bulk'
  | 'maintenance'
  | 'software_admin'
  | 'other';

export interface BusinessExpense {
  id: string;
  name: string;
  category: BizExpenseCategory;
  mode: 'fixed' | 'percent_of_sales';
  monthlyAmount: number;
  percentOfSales: number;
  notes?: string;
}

export interface BusinessOS {
  id: string;
  updatedAt: string;
  profile: BusinessProfile;
  subMenus: SubMenu[];
  ingredients: MasterIngredient[];
  items: MenuItemSpec[];
  staff: StaffRole[];
  expenses: BusinessExpense[];
}

// Computed Analytics Types
export interface ComputedItemCost {
  item: MenuItemSpec;
  subMenuName: string;
  subMenuColor: string;
  // Ingredients
  ingredientLines: Array<{
    line: RecipeIngredientLine;
    resolvedCost: number;
    sharePct: number;
    linkedIngredient?: MasterIngredient;
  }>;
  batchIngredientCost: number;
  batchTotalCost: number;
  // Yield
  sellablePlatesPerBatch: number;
  leftoverPieces: number;
  costPerPiece: number;
  foodMakingCostPerItem: number; // ingredients + batch fuel divided by sellable items
  packingCostPerItem: number;
  laborCostPerItem: number;
  overheadCostPerItem: number;
  wasteCostPerItem: number;
  fullMakingCostPerItem: number; // Food + Packing + Waste + Labor + Overhead
  primeCostPerItem: number;      // Food + Packing + Labor
  // Pricing & 30% Margin Engine
  suggestedPriceAtTargetMargin: number; // fullCost / (1 - targetMarginPct/100)
  suggestedPriceFoodOnly30: number;     // foodCost / 0.30 (classic food-cost rule)
  suggestedPrice30Margin: number;       // fullCost / 0.70 (exact 30% profit margin)
  actualProfitPerItem: number;
  actualGrossProfitPerItem: number;     // sellingPrice - food - packing
  actualMarginPct: number;
  actualFoodCostPct: number;
  actualPrimeCostPct: number;
  // Volume & Operations
  monthlyQty: number;
  dailyBatchesNeeded: number;
  dailyPrepMins: number;
  monthlyRevenue: number;
  monthlyFoodCost: number;
  monthlyPackingCost: number;
  monthlyLaborCost: number;
  monthlyOverheadCost: number;
  monthlyProfit: number;
  priceGapVsTarget: number; // actual - suggestedPriceAtTargetMargin
  quadrant: 'Star' | 'Plowhorse' | 'Puzzle' | 'Dog';
}

export interface ComputedSubMenu {
  subMenu: SubMenu;
  items: ComputedItemCost[];
  itemCount: number;
  totalMonthlySales: number;
  totalFoodCost: number;
  totalPackingCost: number;
  totalManpowerCost: number;
  totalOverheadCost: number;
  totalMenuCost: number; // Food + Packing + Manpower + Overhead
  totalProfit: number;
  foodCostPct: number;
  profitMarginPct: number;
  dailyPrepMins: number;
  dailyQty: number;
  salesSharePct: number;
}

export interface ComputedBusinessOS {
  profile: BusinessProfile;
  items: ComputedItemCost[];
  itemsById: Record<string, ComputedItemCost>;
  subMenus: ComputedSubMenu[];
  // Top-level Whole Business Roll-up (matches screenshot top bar)
  grossSalesMonthly: number;
  deliveryFeesMonthly: number;
  netSalesMonthly: number;
  totalFoodCostMonthly: number;
  totalPackingCostMonthly: number;
  totalWasteCostMonthly: number;
  totalManpowerMonthly: number;
  totalFixedOverheadMonthly: number;
  totalVariableExpensesMonthly: number;
  totalExpensesMonthly: number; // all non-COGS expenses + manpower
  totalCostMonthly: number;     // COGS + Packing + Waste + Manpower + Expenses
  primeCostMonthly: number;
  primeCostPct: number;
  foodCostPct: number;
  ebitdaMonthly: number;
  depreciationMonthly: number;
  loanInterestMonthly: number;
  taxMonthly: number;
  netProfitMonthly: number;
  netMarginPct: number;
  // Daily & Per-Hour Operations
  dailySales: number;
  dailyOrders: number;
  dailyPrepMinsTotal: number;
  dailyPrepHoursTotal: number;
  totalLaborHoursPerDay: number;
  kitchenUtilizationPct: number;
  dailyOverheadBurn: number;
  hourlyOverheadRate: number;
  overheadPerOrder: number;
  totalHeadcount: number;
  // Break-even & ROI
  breakEvenMonthlySales: number;
  breakEvenDailyOrders: number;
  annualProfit: number;
  annualRoiPct: number;
  paybackMonths: number | null;
  // Consolidated Master Ingredient Usage
  ingredientUsage: Array<{
    ingredient: MasterIngredient;
    dailyQtyUsed: number;
    monthlyQtyUsed: number;
    monthlySpend: number;
    daysOfStockLeft: number | null;
    usedInItems: string[];
    needsReorder: boolean;
  }>;
  // 12-Month Sales Projection
  monthlyProjection: Array<{
    month: string;
    sales: number;
    foodCost: number;
    expenses: number;
    profit: number;
    cumulativeProfit: number;
  }>;
  // Operational Alerts
  alerts: Array<{
    id: string;
    severity: 'high' | 'medium' | 'good';
    title: string;
    detail: string;
    targetPage: BusinessPageId;
    itemId?: string;
  }>;
}
