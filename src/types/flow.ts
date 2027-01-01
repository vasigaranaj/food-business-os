export type NodeType =
  | 'ingredient'
  | 'batch_prep'
  | 'portion_plate'
  | 'menu_item'
  | 'revenue'
  | 'expense'
  | 'offer'
  | 'math'
  | 'business_hub'
  | 'roi'
  | 'note';

export type PortDirection = 'in' | 'out';

export type PortKind =
  | 'revenue'
  | 'cost'
  | 'expense'
  | 'discount'
  | 'profit'
  | 'number'
  | 'percent'
  | 'weight';

export interface PortDef {
  id: string;
  label: string;
  direction: PortDirection;
  kind: PortKind;
  multiple?: boolean;
}

export interface IngredientItem {
  id: string;
  name: string;
  cost: number; // cost per unit in dollars (exact to penny, e.g. 0.42)
  unit: string; // e.g., "120g", "1 pc", "30ml"
}

export interface SubLineItem {
  id: string;
  name: string;
  amount: number; // monthly dollar amount
}

export type ExpenseCategory =
  | 'labor'
  | 'occupancy'
  | 'marketing'
  | 'platform_fee'
  | 'utilities'
  | 'overhead'
  | 'cogs';

export type MathOp =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'pct_of'
  | 'margin_pct'
  | 'markup_pct';

export type OfferType = 'percent_off' | 'dollar_off' | 'bogo';

export interface NodeData {
  // Raw Ingredient Node
  purchaseQtyLabel?: string; // e.g., "1 kg", "1.5 kg", "40 g", "1 bunch"
  weightGrams?: number; // usable raw grams contributed to a batch
  ingredientCost?: number; // total purchase cost for that quantity (e.g., 350)
  wastePct?: number; // optional prep/peel loss %

  // Batch Prep / Masala Node
  yieldGramsOverride?: number | null; // actual cooked/final yield weight in grams (e.g., 2300)
  batchExtraCost?: number; // optional batch prep cost (oil/fuel/spice blend)
  manualBatchCost?: number;
  manualBatchWeight?: number;

  // Portion & Plate Pricing Node
  targetGramsPerPiece?: number; // e.g., 15g per momo
  minGramsPerPiece?: number; // e.g., 14g (lower range)
  maxGramsPerPiece?: number; // e.g., 17g (upper range)
  piecesPerPlate?: number; // e.g., 6 pcs per plate
  roundStep?: number; // 0 = exact, 0.5 = round to 0.50, 1 = round to whole
  extraPerPlateItems?: IngredientItem[]; // e.g., Maida wrapper, chutney, gas, box
  plateSellPrice?: number; // e.g., 90
  dailyPlates?: number; // e.g., 25 plates/day
  daysPerMonthPlate?: number; // default 30
  pieceLabel?: string; // e.g., "momo", "pc", "scoop"

  // Menu Item
  category?: string;
  sellPrice?: number;
  monthlyQty?: number;
  ingredients?: IngredientItem[];

  // Revenue Source
  baseRevenue?: number;
  avgCheck?: number;
  revenueChannel?: 'dine_in' | 'delivery' | 'takeout' | 'catering' | 'beverage' | 'other';

  // Expense
  expenseMode?: 'fixed' | 'percent_of_revenue';
  expenseAmount?: number; // fixed monthly dollars
  expensePercent?: number; // % of connected revenue
  expenseCategory?: ExpenseCategory;
  subItems?: SubLineItem[];
  useSubItems?: boolean;

  // Offer / Discount
  offerType?: OfferType;
  discountPercent?: number; // e.g., 20 for 20% off
  discountDollar?: number; // e.g., 5 for $5 off
  volumeLiftPercent?: number; // e.g., 35 for +35% orders
  applySharePercent?: number; // % of orders using this offer, e.g. 25%
  baselineRevenue?: number; // fallback if no revenue wired
  baselineFoodCostPct?: number; // fallback if no cost wired (e.g., 30%)
  packagingPerOrder?: number; // extra packaging per promo order
  avgOrderValue?: number; // average order value for $ off / BOGO

  // Math Operator
  mathOp?: MathOp;
  manualA?: number;
  manualB?: number;
  formatOutput?: 'currency' | 'percent' | 'number';

  // Business Hub (P&L)
  depreciation?: number; // monthly D&A
  interest?: number; // monthly interest expense
  taxRate?: number; // % effective income tax rate on EBT
  daysPerMonth?: number; // e.g., 30
  avgTicket?: number; // fallback average check if no menu items connected
  manualRevenue?: number; // optional baseline if not wired
  manualCogs?: number;
  manualExpenses?: number;

  // ROI Calculator
  initialInvestment?: number; // buildout, equipment, deposits
  monthlyWorkingCapital?: number; // optional cash adjustment
  manualMonthlyProfit?: number; // fallback if no hub wired

  // Note
  noteBody?: string;
  noteTone?: 'neutral' | 'amber' | 'blue' | 'emerald';
}

export type GroupCategory =
  | 'ingredients'
  | 'prep'
  | 'plate'
  | 'sales'
  | 'direct_cost'
  | 'overhead'
  | 'promo'
  | 'profit';

export interface NodeGroup {
  id: string;
  name: string;
  color: string;
  category: GroupCategory;
  collapsed: boolean;
}

export interface SimulationState {
  salesVolumePct: number; // -50 to +100
  priceChangePct: number; // -30 to +50
  foodCostPct: number;    // -30 to +50
  overheadPct: number;    // -30 to +50
  wastePct: number;       // 0 to +25 extra waste on COGS
}

export const DEFAULT_SIMULATION: SimulationState = {
  salesVolumePct: 0,
  priceChangePct: 0,
  foodCostPct: 0,
  overheadPct: 0,
  wastePct: 0,
};

export interface FlowNode {
  id: string;
  type: NodeType;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  color: string; // accent hex token for header dot & wire accent
  groupId?: string;
  data: NodeData;
}

export interface FlowEdge {
  id: string;
  sourceId: string;
  sourcePort: string;
  targetId: string;
  targetPort: string;
  /** Optional percentage multiplier on the wire (100 = full value). */
  splitPercent?: number;
  label?: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  updatedAt: string;
  currency: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups?: NodeGroup[];
}

export interface MenuItemComputed {
  nodeId: string;
  name: string;
  category: string;
  sellPrice: number;
  unitCost: number;
  unitProfit: number;
  foodCostPct: number;
  marginPct: number;
  monthlyQty: number;
  monthlyRevenue: number;
  monthlyCogs: number;
  monthlyProfit: number;
  ingredients: IngredientItem[];
  quadrant: 'Star' | 'Plowhorse' | 'Puzzle' | 'Dog';
  profitSharePct: number;
}

export interface OfferComputed {
  nodeId: string;
  name: string;
  offerType: OfferType;
  discountPercent: number;
  discountDollar: number;
  volumeLiftPercent: number;
  applySharePercent: number;
  baselineRevenue: number;
  baselineOrders: number;
  baselineCogs: number;
  baselineProfit: number;
  discountGiven: number;
  adjustedOrders: number;
  adjustedRevenue: number;
  adjustedCogs: number;
  extraPackagingCost: number;
  adjustedProfit: number;
  profitDelta: number;
  breakEvenLiftPct: number | null; // null if impossible (negative unit margin after discount)
  effectiveMarginAfterDiscountPct: number;
  avgOrderValue: number;
}

export interface HubMetrics {
  hubId: string;
  hubTitle: string;
  grossRevenue: number;
  discountTotal: number;
  netRevenue: number;
  cogsTotal: number;
  grossProfit: number;
  grossMarginPct: number;
  foodCostPct: number;
  laborTotal: number;
  occupancyTotal: number;
  marketingTotal: number;
  platformFeeTotal: number;
  utilitiesTotal: number;
  overheadTotal: number;
  operatingExpensesTotal: number;
  primeCost: number;
  primeCostPct: number;
  ebitda: number;
  ebitdaMarginPct: number;
  depreciation: number;
  ebit: number;
  interest: number;
  ebt: number;
  taxRate: number;
  taxAmount: number;
  netProfit: number;
  netMarginPct: number;
  daysPerMonth: number;
  monthlyOrders: number;
  avgTicket: number;
  fixedMonthlyCosts: number;
  variableCostRatio: number;
  breakEvenMonthlyRevenue: number;
  breakEvenDailyCovers: number;
  expenseBreakdown: Array<{
    nodeId?: string;
    name: string;
    category: ExpenseCategory;
    amount: number;
    pctOfRevenue: number;
    isFixed: boolean;
    subItems: SubLineItem[];
  }>;
  revenueBreakdown: Array<{
    nodeId?: string;
    name: string;
    amount: number;
    pctOfRevenue: number;
  }>;
  cogsBreakdown: Array<{
    nodeId?: string;
    name: string;
    amount: number;
    pctOfRevenue: number;
  }>;
  offerBreakdown: Array<{
    nodeId?: string;
    name: string;
    amount: number;
    pctOfRevenue: number;
  }>;
}

export interface RoiMetrics {
  nodeId: string;
  title: string;
  initialInvestment: number;
  monthlyNetCashFlow: number;
  annualNetCashFlow: number;
  annualRoiPct: number;
  monthlyCashOnCashPct: number;
  paybackMonths: number | null;
}

export interface BatchPrepComputed {
  nodeId: string;
  name: string;
  rawCost: number;
  extraCost: number;
  totalBatchCost: number;
  rawWeightGrams: number;
  actualYieldGrams: number;
  shrinkageGrams: number;
  shrinkagePct: number;
  costPerGram: number;
  costPer100g: number;
  ingredients: Array<{
    nodeId?: string;
    name: string;
    qtyLabel: string;
    weightGrams: number;
    cost: number;
    sharePct: number;
  }>;
}

export interface PortionPlateComputed {
  nodeId: string;
  name: string;
  pieceLabel: string;
  batchCost: number;
  batchYieldGrams: number;
  targetGrams: number;
  minGrams: number;
  maxGrams: number;
  piecesMade: number;
  leftoverGrams: number;
  costPerPiece: number;
  piecesPerPlate: number;
  platesPerBatch: number;
  leftoverPieces: number;
  fillingCostPerPlate: number;
  roundedFillingCostPerPlate: number;
  extraCostPerPlate: number;
  totalCostPerPlate: number;
  sellPrice: number;
  grossProfitPerPlate: number;
  foodCostPct: number;
  grossMarginPct: number;
  dailyPlates: number;
  monthlyPlates: number;
  monthlyRevenue: number;
  monthlyCogs: number;
  monthlyGrossProfit: number;
  batchRevenue: number;
  batchGrossProfit: number;
  // Variance across minGrams - maxGrams range
  piecesAtMin: number;
  piecesAtMax: number;
  costPerPlateAtMin: number;
  costPerPlateAtMax: number;
  monthlyVarianceCost: number; // cost of stuffing maxGrams vs targetGrams
}

export interface EvaluatedNode {
  outputs: Record<string, number>;
  inputs: Record<string, number>;
  primaryValue: number;
  primaryFormat: 'currency' | 'percent' | 'number';
  secondaryText?: string;
  batchComputed?: BatchPrepComputed;
  portionComputed?: PortionPlateComputed;
  menuComputed?: MenuItemComputed;
  offerComputed?: OfferComputed;
  hubMetrics?: HubMetrics;
  roiMetrics?: RoiMetrics;
  expenseTotal?: number;
  expensePctOfRevenue?: number;
}

export interface EvaluationResult {
  nodes: Record<string, EvaluatedNode>;
  edgeValues: Record<string, number>;
  hasCycle: boolean;
  cycleNodeIds: string[];
  primaryHub: HubMetrics | null;
  primaryRoi: RoiMetrics | null;
  menuItems: MenuItemComputed[];
  offers: OfferComputed[];
  focusAlerts: Array<{
    id: string;
    title: string;
    detail: string;
    impactPerMonth: number;
    severity: 'high' | 'medium' | 'good';
    nodeId?: string;
  }>;
}

export type AppView = 'canvas' | 'sheet' | 'menu' | 'offers' | 'pnl';
export type ThemeMode = 'light' | 'dark';
