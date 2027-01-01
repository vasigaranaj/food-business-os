import type {
  ExpenseCategory,
  FlowNode,
  MathOp,
  NodeType,
  PortDef,
  PortKind,
} from '../types/flow';
import { uid } from '../utils/format';

export const NODE_WIDTH: Record<NodeType, number> = {
  ingredient: 222,
  batch_prep: 266,
  portion_plate: 288,
  menu_item: 268,
  revenue: 244,
  expense: 256,
  offer: 274,
  math: 238,
  business_hub: 308,
  roi: 264,
  note: 224,
};

export const PORT_COLORS: Record<PortKind, string> = {
  revenue: '#2563EB', // Cobalt Blue
  cost: '#D97706',    // Amber
  expense: '#DC2626', // Crimson
  discount: '#9333EA',// Violet
  profit: '#16A34A',  // Emerald
  number: '#4B5563',  // Slate
  percent: '#0891B2', // Teal
  weight: '#0D9488',  // Teal-Green for grams/yield
};

export const NODE_TYPE_META: Record<
  NodeType,
  {
    label: string;
    group: 'Recipe & Batch' | 'Core' | 'Menu & Sales' | 'Costs & Promos' | 'Math & ROI';
    description: string;
    defaultColor: string;
    inputs: PortDef[];
    outputs: PortDef[];
  }
> = {
  ingredient: {
    label: 'Raw Ingredient',
    group: 'Recipe & Batch',
    description: 'Single raw item (e.g., 1 kg chicken · ₹350) with usable gram weight.',
    defaultColor: '#EAB308',
    inputs: [],
    outputs: [
      { id: 'cost', label: 'Cost', direction: 'out', kind: 'cost' },
      { id: 'weight', label: 'Grams', direction: 'out', kind: 'weight' },
    ],
  },
  batch_prep: {
    label: 'Batch / Masala Mix',
    group: 'Recipe & Batch',
    description: 'Sums wired ingredients into total making cost, yield grams, and cost per gram.',
    defaultColor: '#16A34A',
    inputs: [
      { id: 'ing_cost', label: '+ Ingredients', direction: 'in', kind: 'cost', multiple: true },
      { id: 'ing_weight', label: '+ Raw Grams', direction: 'in', kind: 'weight', multiple: true },
    ],
    outputs: [
      { id: 'batch_cost', label: 'Batch Cost', direction: 'out', kind: 'cost' },
      { id: 'yield_grams', label: 'Yield (g)', direction: 'out', kind: 'weight' },
    ],
  },
  portion_plate: {
    label: 'Portion & Plate',
    group: 'Recipe & Batch',
    description: 'Splits batch into pieces (e.g., 15g/momo, 6 pcs/plate), add-ons, price & gross profit.',
    defaultColor: '#7C3AED',
    inputs: [
      { id: 'batch_cost', label: 'Batch Cost', direction: 'in', kind: 'cost', multiple: true },
      { id: 'yield_grams', label: 'Yield (g)', direction: 'in', kind: 'weight', multiple: true },
      { id: 'extra_plate', label: '+ Per-Plate', direction: 'in', kind: 'cost', multiple: true },
    ],
    outputs: [
      { id: 'revenue', label: 'Monthly Sales', direction: 'out', kind: 'revenue' },
      { id: 'cogs', label: 'Monthly COGS', direction: 'out', kind: 'cost' },
      { id: 'profit', label: 'Gross Profit', direction: 'out', kind: 'profit' },
    ],
  },
  business_hub: {
    label: 'Business Hub',
    group: 'Core',
    description: 'Central P&L body subtracting costs & promos to show EBITDA & Net Profit.',
    defaultColor: '#16A34A',
    inputs: [
      { id: 'revenue', label: '+ Revenue', direction: 'in', kind: 'revenue', multiple: true },
      { id: 'cogs', label: '− Food Cost', direction: 'in', kind: 'cost', multiple: true },
      { id: 'expenses', label: '− Expenses', direction: 'in', kind: 'expense', multiple: true },
      { id: 'discounts', label: '− Offers / Disc.', direction: 'in', kind: 'discount', multiple: true },
    ],
    outputs: [
      { id: 'net_revenue', label: 'Net Revenue', direction: 'out', kind: 'revenue' },
      { id: 'gross_profit', label: 'Gross Profit', direction: 'out', kind: 'profit' },
      { id: 'ebitda', label: 'EBITDA', direction: 'out', kind: 'profit' },
      { id: 'net_profit', label: 'Net Profit', direction: 'out', kind: 'profit' },
    ],
  },
  menu_item: {
    label: 'Menu Item',
    group: 'Menu & Sales',
    description: 'Dish pricing, volume, and penny-level recipe ingredient breakdown.',
    defaultColor: '#2563EB',
    inputs: [],
    outputs: [
      { id: 'revenue', label: 'Revenue', direction: 'out', kind: 'revenue' },
      { id: 'cogs', label: 'Food Cost', direction: 'out', kind: 'cost' },
      { id: 'profit', label: 'Item Profit', direction: 'out', kind: 'profit' },
    ],
  },
  revenue: {
    label: 'Revenue Stream',
    group: 'Menu & Sales',
    description: 'Sales channel block that can sum incoming menu items or hold direct sales.',
    defaultColor: '#0284C7',
    inputs: [
      { id: 'in_revenue', label: '+ Add Sales', direction: 'in', kind: 'revenue', multiple: true },
    ],
    outputs: [
      { id: 'revenue', label: 'Total Revenue', direction: 'out', kind: 'revenue' },
    ],
  },
  expense: {
    label: 'Expense Block',
    group: 'Costs & Promos',
    description: 'Fixed monthly cost or % of connected revenue (Rent, Labor, Fees).',
    defaultColor: '#DC2626',
    inputs: [
      { id: 'ref_revenue', label: 'Revenue Basis', direction: 'in', kind: 'revenue', multiple: true },
    ],
    outputs: [
      { id: 'amount', label: 'Expense $', direction: 'out', kind: 'expense' },
    ],
  },
  offer: {
    label: 'Offer / Promo',
    group: 'Costs & Promos',
    description: 'Simulates % off, $ off, or BOGO discounts with volume lift & break-even.',
    defaultColor: '#9333EA',
    inputs: [
      { id: 'ref_revenue', label: 'Target Sales', direction: 'in', kind: 'revenue', multiple: true },
      { id: 'ref_cogs', label: 'Target COGS', direction: 'in', kind: 'cost', multiple: true },
    ],
    outputs: [
      { id: 'discount_cost', label: 'Discount Cost', direction: 'out', kind: 'discount' },
      { id: 'adjusted_rev', label: 'Adj. Revenue', direction: 'out', kind: 'revenue' },
      { id: 'net_delta', label: 'Profit Delta', direction: 'out', kind: 'profit' },
    ],
  },
  math: {
    label: 'Math Node',
    group: 'Math & ROI',
    description: 'Plug any two values into +, −, ×, ÷, % of, Margin, or Markup.',
    defaultColor: '#475569',
    inputs: [
      { id: 'a', label: 'Input A', direction: 'in', kind: 'number', multiple: true },
      { id: 'b', label: 'Input B', direction: 'in', kind: 'number', multiple: true },
    ],
    outputs: [
      { id: 'result', label: 'Result', direction: 'out', kind: 'number' },
    ],
  },
  roi: {
    label: 'ROI & Payback',
    group: 'Math & ROI',
    description: 'Annual ROI %, monthly cash-on-cash return, and exact payback period.',
    defaultColor: '#059669',
    inputs: [
      { id: 'net_profit', label: 'Monthly Profit', direction: 'in', kind: 'profit', multiple: true },
    ],
    outputs: [
      { id: 'annual_roi', label: 'Annual ROI %', direction: 'out', kind: 'percent' },
      { id: 'annual_cash', label: 'Annual Cash', direction: 'out', kind: 'profit' },
    ],
  },
  note: {
    label: 'Canvas Note',
    group: 'Core',
    description: 'Pin assumptions, targets, or team reminders right next to nodes.',
    defaultColor: '#D97706',
    inputs: [],
    outputs: [],
  },
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  labor: 'Labor & Payroll',
  occupancy: 'Rent & Occupancy',
  platform_fee: 'Delivery & Card Fees',
  marketing: 'Marketing & Ads',
  utilities: 'Utilities & Energy',
  overhead: 'Admin & Overhead',
  cogs: 'Kitchen Consumables',
};

export const MATH_OP_LABELS: Record<MathOp, { short: string; label: string }> = {
  add: { short: 'A + B', label: 'Add (A + B)' },
  sub: { short: 'A − B', label: 'Subtract (A − B)' },
  mul: { short: 'A × B', label: 'Multiply (A × B)' },
  div: { short: 'A ÷ B', label: 'Divide (A ÷ B)' },
  pct_of: { short: 'A × B%', label: 'Percent Of (A × B%)' },
  margin_pct: { short: '(A−B)/A', label: 'Margin % ((A − B) ÷ A)' },
  markup_pct: { short: '(A−B)/B', label: 'Markup % ((A − B) ÷ B)' },
};

export const COLOR_SWATCHES = [
  '#2563EB', // Cobalt
  '#0284C7', // Sky
  '#16A34A', // Emerald
  '#059669', // Teal Green
  '#D97706', // Amber
  '#DC2626', // Crimson
  '#9333EA', // Violet
  '#475569', // Slate
];

export function createDefaultNode(type: NodeType, x: number, y: number): FlowNode {
  const meta = NODE_TYPE_META[type];
  const base = {
    id: uid('node'),
    type,
    x: Math.round(x),
    y: Math.round(y),
    color: meta.defaultColor,
  };

  switch (type) {
    case 'ingredient':
      return {
        ...base,
        title: 'New Ingredient',
        subtitle: 'Raw Material',
        data: {
          purchaseQtyLabel: '250 g',
          weightGrams: 250,
          ingredientCost: 45,
          wastePct: 0,
        },
      };
    case 'batch_prep':
      return {
        ...base,
        title: 'Batch Prep Mix',
        subtitle: 'Sub-Recipe',
        data: {
          yieldGramsOverride: null,
          batchExtraCost: 0,
          manualBatchCost: 0,
          manualBatchWeight: 1000,
        },
      };
    case 'portion_plate':
      return {
        ...base,
        title: 'Plate Portioning',
        subtitle: 'Unit Economics',
        data: {
          pieceLabel: 'pc',
          targetGramsPerPiece: 15,
          minGramsPerPiece: 14,
          maxGramsPerPiece: 17,
          piecesPerPlate: 6,
          roundStep: 0.5,
          plateSellPrice: 90,
          dailyPlates: 25,
          daysPerMonthPlate: 30,
          extraPerPlateItems: [
            { id: uid('ex'), name: 'Wrapper / maida', cost: 4.5, unit: '6 pcs' },
            { id: uid('ex'), name: 'Chutney & dip', cost: 3.0, unit: '1 cup' },
          ],
        },
      };
    case 'menu_item':
      return {
        ...base,
        title: 'New Dish',
        subtitle: 'Mains',
        data: {
          category: 'Mains',
          sellPrice: 16.5,
          monthlyQty: 320,
          ingredients: [
            { id: uid('ing'), name: 'Primary protein / base', cost: 2.85, unit: '150g' },
            { id: uid('ing'), name: 'Sauce & seasoning', cost: 0.68, unit: '40g' },
            { id: uid('ing'), name: 'Garnish & side', cost: 0.92, unit: '1 serving' },
            { id: uid('ing'), name: 'Packaging / napkin', cost: 0.35, unit: '1 box' },
          ],
        },
      };
    case 'revenue':
      return {
        ...base,
        title: 'Sales Channel',
        subtitle: 'Dine-In',
        data: {
          revenueChannel: 'dine_in',
          baseRevenue: 12000,
          avgCheck: 24.5,
        },
      };
    case 'expense':
      return {
        ...base,
        title: 'New Expense',
        subtitle: 'Overhead',
        data: {
          expenseMode: 'fixed',
          expenseAmount: 2500,
          expensePercent: 5,
          expenseCategory: 'overhead',
          useSubItems: false,
          subItems: [
            { id: uid('sub'), name: 'Line item 1', amount: 1800 },
            { id: uid('sub'), name: 'Line item 2', amount: 700 },
          ],
        },
      };
    case 'offer':
      return {
        ...base,
        title: 'Weekend Promo',
        subtitle: 'Discount Lab',
        data: {
          offerType: 'percent_off',
          discountPercent: 15,
          discountDollar: 4,
          volumeLiftPercent: 25,
          applySharePercent: 30,
          baselineRevenue: 20000,
          baselineFoodCostPct: 30,
          packagingPerOrder: 0.65,
          avgOrderValue: 26,
        },
      };
    case 'math':
      return {
        ...base,
        title: 'Math Block',
        subtitle: 'A − B',
        data: {
          mathOp: 'sub',
          manualA: 1000,
          manualB: 250,
          formatOutput: 'currency',
        },
      };
    case 'business_hub':
      return {
        ...base,
        title: 'Main Restaurant P&L',
        subtitle: 'Monthly Summary',
        data: {
          depreciation: 850,
          interest: 320,
          taxRate: 21,
          daysPerMonth: 30,
          avgTicket: 24.5,
          manualRevenue: 0,
          manualCogs: 0,
          manualExpenses: 0,
        },
      };
    case 'roi':
      return {
        ...base,
        title: 'ROI Calculator',
        subtitle: 'Capital Return',
        data: {
          initialInvestment: 180000,
          monthlyWorkingCapital: 0,
          manualMonthlyProfit: 0,
        },
      };
    case 'note':
      return {
        ...base,
        title: 'Note',
        data: {
          noteBody: 'Double-click any node title to rename. Drag from a right output dot to a left input dot to plug math together.',
          noteTone: 'amber',
        },
      };
  }
}

export function getPortDef(node: FlowNode, portId: string, direction: 'in' | 'out'): PortDef | undefined {
  const meta = NODE_TYPE_META[node.type];
  const list = direction === 'in' ? meta.inputs : meta.outputs;
  return list.find((p) => p.id === portId);
}
