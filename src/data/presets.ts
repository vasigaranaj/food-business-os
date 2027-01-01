import type { FlowNode, GroupCategory, NodeGroup, Scenario } from '../types/flow';
import { NODE_WIDTH } from '../engine/nodeDefs';

const CATEGORY_GROUP_META: Record<
  GroupCategory,
  { id: string; name: string; color: string }
> = {
  ingredients: { id: 'grp_ingredients', name: 'Raw Ingredients', color: '#EAB308' },
  prep: { id: 'grp_prep', name: 'Batch & Masala Prep', color: '#16A34A' },
  plate: { id: 'grp_plate', name: 'Plate & Portioning', color: '#7C3AED' },
  sales: { id: 'grp_sales', name: 'Menu & Sales', color: '#2563EB' },
  direct_cost: { id: 'grp_direct_cost', name: 'Prep & Consumables', color: '#EA580C' },
  overhead: { id: 'grp_overhead', name: 'Fixed Overhead', color: '#DC2626' },
  promo: { id: 'grp_promo', name: 'Offers & Promos', color: '#9333EA' },
  profit: { id: 'grp_profit', name: 'P&L & ROI', color: '#059669' },
};

function categoryForNode(node: FlowNode): GroupCategory | null {
  switch (node.type) {
    case 'ingredient':
      return 'ingredients';
    case 'batch_prep':
      return 'prep';
    case 'portion_plate':
      return 'plate';
    case 'menu_item':
    case 'revenue':
      return 'sales';
    case 'expense':
      return node.data.expenseCategory === 'cogs' ? 'direct_cost' : 'overhead';
    case 'offer':
      return 'promo';
    case 'business_hub':
    case 'roi':
    case 'math':
      return 'profit';
    case 'note':
    default:
      return null;
  }
}

export function attachDefaultGroups(sc: Scenario): Scenario {
  if (sc.groups && sc.groups.length > 0 && sc.nodes.some((n) => n.groupId)) {
    return sc;
  }
  const usedCategories = new Set<GroupCategory>();
  const nextNodes = sc.nodes.map((n) => {
    const cat = categoryForNode(n);
    if (!cat) return n;
    usedCategories.add(cat);
    return { ...n, groupId: CATEGORY_GROUP_META[cat].id };
  });
  const ordered: GroupCategory[] = [
    'ingredients',
    'prep',
    'plate',
    'sales',
    'direct_cost',
    'overhead',
    'promo',
    'profit',
  ];
  const groups: NodeGroup[] = ordered
    .filter((c) => usedCategories.has(c))
    .map((c) => ({
      id: CATEGORY_GROUP_META[c].id,
      name: CATEGORY_GROUP_META[c].name,
      color: CATEGORY_GROUP_META[c].color,
      category: c,
      collapsed: false,
    }));
  return { ...sc, nodes: nextNodes, groups };
}

export function buildPresets(): Scenario[] {
  const now = new Date().toISOString();

  const momos: Scenario = {
    id: 'preset_chicken_momos',
    name: 'Chicken Momos Batch Cost',
    description: 'Exact ingredient-to-batch-to-plate costing: 7 raw items → 2,300g masala (₹493) → 153 momos → ₹19.33/plate → ₹90 price + Rent, EB, Gas & Labour.',
    updatedAt: now,
    currency: 'INR',
    nodes: [
      // Column 0: Individual Raw Ingredients (yellow/amber blocks like screenshot)
      {
        id: 'ing_salt',
        type: 'ingredient',
        title: 'Salt / MSG',
        subtitle: 'Raw Material',
        x: 40,
        y: 40,
        color: '#EAB308',
        data: { purchaseQtyLabel: '15 g', weightGrams: 15, ingredientCost: 3, wastePct: 0 },
      },
      {
        id: 'ing_coriander',
        type: 'ingredient',
        title: 'Coriander (1 bunch)',
        subtitle: 'Raw Material',
        x: 40,
        y: 168,
        color: '#EAB308',
        data: { purchaseQtyLabel: '1 bunch', weightGrams: 60, ingredientCost: 10, wastePct: 0 },
      },
      {
        id: 'ing_ginger',
        type: 'ingredient',
        title: 'Ginger',
        subtitle: 'Raw Material',
        x: 40,
        y: 296,
        color: '#EAB308',
        data: { purchaseQtyLabel: '40 g', weightGrams: 40, ingredientCost: 20, wastePct: 0 },
      },
      {
        id: 'ing_chicken',
        type: 'ingredient',
        title: 'Chicken',
        subtitle: 'Raw Material',
        x: 40,
        y: 424,
        color: '#EAB308',
        data: { purchaseQtyLabel: '1 kg', weightGrams: 1000, ingredientCost: 350, wastePct: 0 },
      },
      {
        id: 'ing_onion',
        type: 'ingredient',
        title: 'Onion',
        subtitle: 'Raw Material',
        x: 40,
        y: 552,
        color: '#EAB308',
        data: { purchaseQtyLabel: '1.5 kg', weightGrams: 1500, ingredientCost: 70, wastePct: 0 },
      },
      {
        id: 'ing_oil',
        type: 'ingredient',
        title: 'Oil',
        subtitle: 'Raw Material',
        x: 40,
        y: 680,
        color: '#EAB308',
        data: { purchaseQtyLabel: '50 g', weightGrams: 50, ingredientCost: 20, wastePct: 0 },
      },
      {
        id: 'ing_masala',
        type: 'ingredient',
        title: 'Masala Mix',
        subtitle: 'Raw Material',
        x: 40,
        y: 808,
        color: '#EAB308',
        data: { purchaseQtyLabel: '35 g', weightGrams: 35, ingredientCost: 20, wastePct: 0 },
      },

      // Column 1: Batch Prep / Masala Yield Node (green block)
      {
        id: 'batch_momos',
        type: 'batch_prep',
        title: 'Chicken Momos Masala',
        subtitle: 'Cooked Batch Yield',
        x: 340,
        y: 260,
        color: '#16A34A',
        data: {
          yieldGramsOverride: 2300,
          batchExtraCost: 0,
          manualBatchCost: 0,
          manualBatchWeight: 2300,
        },
      },

      // Column 2: Portioning & Plate Profit Node (violet block)
      {
        id: 'plate_momos',
        type: 'portion_plate',
        title: 'Chicken Momos Plate',
        subtitle: '6 pcs / plate',
        x: 680,
        y: 190,
        color: '#7C3AED',
        data: {
          category: 'Momos',
          pieceLabel: 'momo',
          targetGramsPerPiece: 15,
          minGramsPerPiece: 14,
          maxGramsPerPiece: 17,
          piecesPerPlate: 6,
          roundStep: 0.5,
          plateSellPrice: 90,
          dailyPlates: 40,
          daysPerMonthPlate: 30,
          extraPerPlateItems: [],
        },
      },

      // Column 2 (below): Monthly Overheads (maida, gas, labour, rent, EB)
      {
        id: 'exp_maida_gas',
        type: 'expense',
        title: 'Maida, Chutney & Gas',
        subtitle: 'Prep Add-ons',
        x: 680,
        y: 540,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'cogs',
          useSubItems: true,
          expenseAmount: 8400,
          subItems: [
            { id: 'mg1', name: 'Maida wrapper dough', amount: 3600 },
            { id: 'mg2', name: 'Red chutney & mayo', amount: 2400 },
            { id: 'mg3', name: 'LPG steam gas', amount: 2400 },
          ],
        },
      },
      {
        id: 'exp_momo_staff',
        type: 'expense',
        title: 'Labour & EB & Rent',
        subtitle: 'Shop Overhead',
        x: 680,
        y: 740,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'labor',
          useSubItems: true,
          expenseAmount: 32800,
          subItems: [
            { id: 'ms1', name: 'Momos maker & helper', amount: 18000 },
            { id: 'ms2', name: 'Shop rent', amount: 12000 },
            { id: 'ms3', name: 'EB (Electricity bill)', amount: 2800 },
          ],
        },
      },

      // Column 3: Main Business Hub
      {
        id: 'hub_momos',
        type: 'business_hub',
        title: 'Momos Stall P&L',
        subtitle: 'Monthly Summary',
        x: 1050,
        y: 250,
        color: '#16A34A',
        data: {
          depreciation: 1200,
          interest: 0,
          taxRate: 10,
          daysPerMonth: 30,
          avgTicket: 90,
        },
      },

      // Column 4: ROI & Note
      {
        id: 'roi_momos',
        type: 'roi',
        title: 'Stall Setup ROI',
        subtitle: 'Payback Period',
        x: 1430,
        y: 280,
        color: '#059669',
        data: {
          initialInvestment: 180000,
          monthlyWorkingCapital: 0,
        },
      },
      {
        id: 'note_momos',
        type: 'note',
        title: 'Exact Batch Math',
        x: 340,
        y: 540,
        color: '#D97706',
        data: {
          noteTone: 'amber',
          noteBody:
            '7 ingredients = ₹493 total.\nActual cooked yield = 2,300g.\nAt 15g/momo → 153 momos (₹3.22/pc).\n6 pcs/plate → ₹19.33 (rounds to ₹19.50).\n₹90 price − ₹19.33 = ₹70.67 gross/plate before maida, gas, labour, rent & EB.',
        },
      },
    ],
    edges: [
      // All 7 ingredients -> Batch Prep cost (weight auto-inferred + exact!)
      { id: 'em_salt', sourceId: 'ing_salt', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },
      { id: 'em_cor', sourceId: 'ing_coriander', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },
      { id: 'em_gin', sourceId: 'ing_ginger', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },
      { id: 'em_chk', sourceId: 'ing_chicken', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },
      { id: 'em_oni', sourceId: 'ing_onion', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },
      { id: 'em_oil', sourceId: 'ing_oil', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },
      { id: 'em_mas', sourceId: 'ing_masala', sourcePort: 'cost', targetId: 'batch_momos', targetPort: 'ing_cost', splitPercent: 100 },

      // Batch Prep -> Portion & Plate (cost + yield grams)
      { id: 'em_b_cost', sourceId: 'batch_momos', sourcePort: 'batch_cost', targetId: 'plate_momos', targetPort: 'batch_cost', splitPercent: 100 },
      { id: 'em_b_wt', sourceId: 'batch_momos', sourcePort: 'yield_grams', targetId: 'plate_momos', targetPort: 'yield_grams', splitPercent: 100 },

      // Plate -> Business Hub
      { id: 'em_p_rev', sourceId: 'plate_momos', sourcePort: 'revenue', targetId: 'hub_momos', targetPort: 'revenue', splitPercent: 100 },
      { id: 'em_p_cog', sourceId: 'plate_momos', sourcePort: 'cogs', targetId: 'hub_momos', targetPort: 'cogs', splitPercent: 100 },

      // Overheads -> Business Hub
      { id: 'em_mg', sourceId: 'exp_maida_gas', sourcePort: 'amount', targetId: 'hub_momos', targetPort: 'expenses', splitPercent: 100 },
      { id: 'em_ms', sourceId: 'exp_momo_staff', sourcePort: 'amount', targetId: 'hub_momos', targetPort: 'expenses', splitPercent: 100 },

      // Business Hub -> ROI
      { id: 'em_roi', sourceId: 'hub_momos', sourcePort: 'net_profit', targetId: 'roi_momos', targetPort: 'net_profit', splitPercent: 100 },
    ],
  };

  const bistro: Scenario = {
    id: 'preset_urban_bistro',
    name: 'Urban Bistro & Pizza',
    description: 'Complete P&L flow with 4 signature dishes, promo simulator, staff, rent, delivery fees, EBITDA & ROI.',
    updatedAt: now,
    currency: 'USD',
    nodes: [
      // Column 1: Menu Items
      {
        id: 'm_pizza',
        type: 'menu_item',
        title: 'Margherita Pizza',
        subtitle: 'Wood-Fired',
        x: 60,
        y: 60,
        color: '#2563EB',
        data: {
          category: 'Pizza',
          sellPrice: 17.5,
          monthlyQty: 980,
          ingredients: [
            { id: 'i1', name: 'Artisan dough ball (260g)', cost: 0.78, unit: '260g' },
            { id: 'i2', name: 'San Marzano tomato sauce', cost: 0.62, unit: '90g' },
            { id: 'i3', name: 'Fresh mozzarella', cost: 1.84, unit: '115g' },
            { id: 'i4', name: 'Basil & EVOO drizzle', cost: 0.44, unit: '12g' },
            { id: 'i5', name: 'Corrugated pizza box', cost: 0.65, unit: '1 box' },
          ],
        },
      },
      {
        id: 'm_burger',
        type: 'menu_item',
        title: 'Truffle Smash Burger',
        subtitle: 'Mains',
        x: 60,
        y: 320,
        color: '#2563EB',
        data: {
          category: 'Burgers',
          sellPrice: 16.0,
          monthlyQty: 1120,
          ingredients: [
            { id: 'b1', name: 'Dry-aged beef patties (170g)', cost: 3.12, unit: '170g' },
            { id: 'b2', name: 'Brioche bun', cost: 0.64, unit: '1 pc' },
            { id: 'b3', name: 'Aged cheddar (2 slices)', cost: 0.76, unit: '45g' },
            { id: 'b4', name: 'Truffle aioli & pickles', cost: 0.88, unit: '35g' },
            { id: 'b5', name: 'Skin-on fries & sleeve', cost: 1.15, unit: '150g' },
          ],
        },
      },
      {
        id: 'm_pasta',
        type: 'menu_item',
        title: 'Spicy Rigatoni',
        subtitle: 'Mains',
        x: 60,
        y: 580,
        color: '#2563EB',
        data: {
          category: 'Pasta',
          sellPrice: 19.5,
          monthlyQty: 410,
          ingredients: [
            { id: 'p1', name: 'Bronze-die rigatoni', cost: 0.92, unit: '140g' },
            { id: 'p2', name: 'Vodka cream & calabrian chili', cost: 1.78, unit: '120ml' },
            { id: 'p3', name: 'Aged Parmigiano Reggiano', cost: 1.05, unit: '30g' },
            { id: 'p4', name: 'Kraft takeout bowl', cost: 0.48, unit: '1 pc' },
          ],
        },
      },
      {
        id: 'm_drink',
        type: 'menu_item',
        title: 'House Cold Brew',
        subtitle: 'Beverages',
        x: 60,
        y: 830,
        color: '#0284C7',
        data: {
          category: 'Drinks',
          sellPrice: 5.75,
          monthlyQty: 1460,
          ingredients: [
            { id: 'd1', name: 'Cold brew concentrate', cost: 0.62, unit: '90ml' },
            { id: 'd2', name: 'Oat milk splash', cost: 0.24, unit: '60ml' },
            { id: 'd3', name: 'Cup, lid & straw', cost: 0.29, unit: '1 set' },
          ],
        },
      },

      // Column 2: Aggregators & Costs & Offer
      {
        id: 'rev_catering',
        type: 'revenue',
        title: 'Private Events & Catering',
        subtitle: 'Direct Channel',
        x: 410,
        y: 60,
        color: '#0284C7',
        data: {
          revenueChannel: 'catering',
          baseRevenue: 6400,
          avgCheck: 420,
        },
      },
      {
        id: 'exp_labor',
        type: 'expense',
        title: 'Staff & Payroll',
        subtitle: 'Kitchen + FOH',
        x: 410,
        y: 250,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'labor',
          useSubItems: true,
          expenseAmount: 14850,
          subItems: [
            { id: 'l1', name: 'Head Chef & 2 Line Cooks', amount: 8650 },
            { id: 'l2', name: 'FOH Servers & Barista', amount: 4480 },
            { id: 'l3', name: 'Payroll taxes & benefits', amount: 1720 },
          ],
        },
      },
      {
        id: 'exp_rent',
        type: 'expense',
        title: 'Rent & Occupancy',
        subtitle: 'Fixed Lease',
        x: 410,
        y: 470,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'occupancy',
          useSubItems: true,
          expenseAmount: 6950,
          subItems: [
            { id: 'r1', name: 'Base retail lease (1,650 sq ft)', amount: 5800 },
            { id: 'r2', name: 'CAM & property insurance', amount: 1150 },
          ],
        },
      },
      {
        id: 'exp_delivery_fee',
        type: 'expense',
        title: 'Card & App Commissions',
        subtitle: '% of Sales',
        x: 410,
        y: 680,
        color: '#DC2626',
        data: {
          expenseMode: 'percent_of_revenue',
          expenseCategory: 'platform_fee',
          expensePercent: 6.4,
          expenseAmount: 0,
        },
      },
      {
        id: 'exp_ops',
        type: 'expense',
        title: 'Utilities & Marketing',
        subtitle: 'Monthly Overhead',
        x: 410,
        y: 880,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'utilities',
          useSubItems: true,
          expenseAmount: 3420,
          subItems: [
            { id: 'u1', name: 'Gas, electric & water', amount: 1640 },
            { id: 'u2', name: 'Local social ads & listings', amount: 1180 },
            { id: 'u3', name: 'POS software & Wi-Fi', amount: 340 },
            { id: 'u4', name: 'Cleaning & linen service', amount: 260 },
          ],
        },
      },

      // Column 2.5: Promo / Offer Node
      {
        id: 'offer_tue',
        type: 'offer',
        title: 'Tuesday 20% Off Promo',
        subtitle: 'Offer Simulator',
        x: 740,
        y: 680,
        color: '#9333EA',
        data: {
          offerType: 'percent_off',
          discountPercent: 20,
          discountDollar: 5,
          volumeLiftPercent: 18,
          applySharePercent: 20,
          baselineRevenue: 57855,
          baselineFoodCostPct: 29,
          packagingPerOrder: 0.45,
          avgOrderValue: 22.5,
        },
      },

      // Column 3: Main Business Hub (P&L)
      {
        id: 'hub_main',
        type: 'business_hub',
        title: 'Urban Bistro P&L',
        subtitle: 'Monthly Master Hub',
        x: 740,
        y: 230,
        color: '#16A34A',
        data: {
          depreciation: 950,
          interest: 410,
          taxRate: 21,
          daysPerMonth: 30,
          avgTicket: 18.5,
        },
      },

      // Column 4: ROI & Payback
      {
        id: 'roi_main',
        type: 'roi',
        title: 'Store ROI & Payback',
        subtitle: 'Capital Return',
        x: 1120,
        y: 270,
        color: '#059669',
        data: {
          initialInvestment: 215000,
          monthlyWorkingCapital: 0,
        },
      },

      // Column 4: Math example (Revenue per sq ft or Avg Profit/Day)
      {
        id: 'math_daily',
        type: 'math',
        title: 'Daily Net Profit',
        subtitle: 'A ÷ B (30 days)',
        x: 1120,
        y: 510,
        color: '#475569',
        data: {
          mathOp: 'div',
          manualA: 0,
          manualB: 30,
          formatOutput: 'currency',
        },
      },

      // Note explaining plug-in math
      {
        id: 'note_hint',
        type: 'note',
        title: 'How to connect',
        x: 1120,
        y: 720,
        color: '#D97706',
        data: {
          noteTone: 'amber',
          noteBody:
            'Drag from any right dot to a left dot to plug math together. Click a wire to split % or unplug. Switch tabs above for Menu Matrix, Offer Lab & Penny P&L.',
        },
      },
    ],
    edges: [
      // Menu revenues -> Hub + Revenue
      { id: 'e_p_rev', sourceId: 'm_pizza', sourcePort: 'revenue', targetId: 'hub_main', targetPort: 'revenue', splitPercent: 100 },
      { id: 'e_b_rev', sourceId: 'm_burger', sourcePort: 'revenue', targetId: 'hub_main', targetPort: 'revenue', splitPercent: 100 },
      { id: 'e_pa_rev', sourceId: 'm_pasta', sourcePort: 'revenue', targetId: 'hub_main', targetPort: 'revenue', splitPercent: 100 },
      { id: 'e_d_rev', sourceId: 'm_drink', sourcePort: 'revenue', targetId: 'hub_main', targetPort: 'revenue', splitPercent: 100 },
      { id: 'e_cat_rev', sourceId: 'rev_catering', sourcePort: 'revenue', targetId: 'hub_main', targetPort: 'revenue', splitPercent: 100 },

      // Menu COGS -> Hub Food Cost
      { id: 'e_p_cog', sourceId: 'm_pizza', sourcePort: 'cogs', targetId: 'hub_main', targetPort: 'cogs', splitPercent: 100 },
      { id: 'e_b_cog', sourceId: 'm_burger', sourcePort: 'cogs', targetId: 'hub_main', targetPort: 'cogs', splitPercent: 100 },
      { id: 'e_pa_cog', sourceId: 'm_pasta', sourcePort: 'cogs', targetId: 'hub_main', targetPort: 'cogs', splitPercent: 100 },
      { id: 'e_d_cog', sourceId: 'm_drink', sourcePort: 'cogs', targetId: 'hub_main', targetPort: 'cogs', splitPercent: 100 },

      // Feed Pizza & Burger revenue into Fee % calculation
      { id: 'e_p_fee', sourceId: 'm_pizza', sourcePort: 'revenue', targetId: 'exp_delivery_fee', targetPort: 'ref_revenue', splitPercent: 100 },
      { id: 'e_b_fee', sourceId: 'm_burger', sourcePort: 'revenue', targetId: 'exp_delivery_fee', targetPort: 'ref_revenue', splitPercent: 100 },
      { id: 'e_pa_fee', sourceId: 'm_pasta', sourcePort: 'revenue', targetId: 'exp_delivery_fee', targetPort: 'ref_revenue', splitPercent: 100 },

      // Feed pizza + burger into Tuesday Promo
      { id: 'e_p_off', sourceId: 'm_pizza', sourcePort: 'revenue', targetId: 'offer_tue', targetPort: 'ref_revenue', splitPercent: 100 },
      { id: 'e_p_offc', sourceId: 'm_pizza', sourcePort: 'cogs', targetId: 'offer_tue', targetPort: 'ref_cogs', splitPercent: 100 },

      // Expenses -> Hub Expenses
      { id: 'e_lab', sourceId: 'exp_labor', sourcePort: 'amount', targetId: 'hub_main', targetPort: 'expenses', splitPercent: 100 },
      { id: 'e_rent', sourceId: 'exp_rent', sourcePort: 'amount', targetId: 'hub_main', targetPort: 'expenses', splitPercent: 100 },
      { id: 'e_fee', sourceId: 'exp_delivery_fee', sourcePort: 'amount', targetId: 'hub_main', targetPort: 'expenses', splitPercent: 100 },
      { id: 'e_ops', sourceId: 'exp_ops', sourcePort: 'amount', targetId: 'hub_main', targetPort: 'expenses', splitPercent: 100 },

      // Promo -> Hub Discounts
      { id: 'e_off_hub', sourceId: 'offer_tue', sourcePort: 'discount_cost', targetId: 'hub_main', targetPort: 'discounts', splitPercent: 100 },

      // Hub Net Profit -> ROI & Daily Math
      { id: 'e_hub_roi', sourceId: 'hub_main', sourcePort: 'net_profit', targetId: 'roi_main', targetPort: 'net_profit', splitPercent: 100 },
      { id: 'e_hub_day', sourceId: 'hub_main', sourcePort: 'net_profit', targetId: 'math_daily', targetPort: 'a', splitPercent: 100 },
    ],
  };

  const coffee: Scenario = {
    id: 'preset_coffee_bar',
    name: 'Morning Brew Coffee Bar',
    description: 'High-volume specialty coffee & pastry shop with morning combo discount analysis.',
    updatedAt: now,
    currency: 'USD',
    nodes: [
      {
        id: 'c_latte',
        type: 'menu_item',
        title: 'Oat Latte (12oz)',
        subtitle: 'Espresso',
        x: 60,
        y: 80,
        color: '#2563EB',
        data: {
          category: 'Espresso',
          sellPrice: 5.5,
          monthlyQty: 3200,
          ingredients: [
            { id: 'cl1', name: 'Double espresso shot (19g)', cost: 0.44, unit: '19g' },
            { id: 'cl2', name: 'Barista oat milk', cost: 0.56, unit: '220ml' },
            { id: 'cl3', name: 'Compostable cup & sleeve', cost: 0.28, unit: '1 set' },
          ],
        },
      },
      {
        id: 'c_croissant',
        type: 'menu_item',
        title: 'Almond Croissant',
        subtitle: 'Pastry',
        x: 60,
        y: 340,
        color: '#2563EB',
        data: {
          category: 'Pastry',
          sellPrice: 4.95,
          monthlyQty: 1450,
          ingredients: [
            { id: 'cc1', name: 'Wholesale baked croissant', cost: 1.65, unit: '1 pc' },
            { id: 'cc2', name: 'Parchment bag', cost: 0.11, unit: '1 pc' },
          ],
        },
      },
      {
        id: 'c_cold',
        type: 'menu_item',
        title: 'Matcha Tonic',
        subtitle: 'Signature',
        x: 60,
        y: 590,
        color: '#0284C7',
        data: {
          category: 'Signature',
          sellPrice: 6.75,
          monthlyQty: 920,
          ingredients: [
            { id: 'cm1', name: 'Ceremonial matcha (3g)', cost: 0.92, unit: '3g' },
            { id: 'cm2', name: 'Botanical tonic water', cost: 0.54, unit: '200ml' },
            { id: 'cm3', name: 'Cup, ice & straw', cost: 0.26, unit: '1 set' },
          ],
        },
      },
      {
        id: 'c_labor',
        type: 'expense',
        title: 'Barista Payroll',
        subtitle: 'Team',
        x: 410,
        y: 120,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'labor',
          expenseAmount: 8400,
          useSubItems: false,
        },
      },
      {
        id: 'c_rent',
        type: 'expense',
        title: 'Kiosk Rent & Utilities',
        subtitle: 'Fixed',
        x: 410,
        y: 330,
        color: '#DC2626',
        data: {
          expenseMode: 'fixed',
          expenseCategory: 'occupancy',
          expenseAmount: 4250,
          useSubItems: true,
          subItems: [
            { id: 'cr1', name: 'Storefront rent', amount: 3650 },
            { id: 'cr2', name: 'Water, electric & internet', amount: 600 },
          ],
        },
      },
      {
        id: 'c_fee',
        type: 'expense',
        title: 'POS & Card Fees',
        subtitle: '2.9% of sales',
        x: 410,
        y: 540,
        color: '#DC2626',
        data: {
          expenseMode: 'percent_of_revenue',
          expenseCategory: 'platform_fee',
          expensePercent: 2.9,
        },
      },
      {
        id: 'c_hub',
        type: 'business_hub',
        title: 'Coffee Bar P&L',
        subtitle: 'Monthly Master Hub',
        x: 740,
        y: 240,
        color: '#16A34A',
        data: {
          depreciation: 420,
          interest: 120,
          taxRate: 21,
          daysPerMonth: 30,
          avgTicket: 7.4,
        },
      },
      {
        id: 'c_roi',
        type: 'roi',
        title: 'Buildout ROI',
        subtitle: 'Payback',
        x: 1120,
        y: 280,
        color: '#059669',
        data: {
          initialInvestment: 85000,
          monthlyWorkingCapital: 0,
        },
      },
    ],
    edges: [
      { id: 'ce1', sourceId: 'c_latte', sourcePort: 'revenue', targetId: 'c_hub', targetPort: 'revenue', splitPercent: 100 },
      { id: 'ce2', sourceId: 'c_croissant', sourcePort: 'revenue', targetId: 'c_hub', targetPort: 'revenue', splitPercent: 100 },
      { id: 'ce3', sourceId: 'c_cold', sourcePort: 'revenue', targetId: 'c_hub', targetPort: 'revenue', splitPercent: 100 },
      { id: 'ce4', sourceId: 'c_latte', sourcePort: 'cogs', targetId: 'c_hub', targetPort: 'cogs', splitPercent: 100 },
      { id: 'ce5', sourceId: 'c_croissant', sourcePort: 'cogs', targetId: 'c_hub', targetPort: 'cogs', splitPercent: 100 },
      { id: 'ce6', sourceId: 'c_cold', sourcePort: 'cogs', targetId: 'c_hub', targetPort: 'cogs', splitPercent: 100 },
      { id: 'ce7', sourceId: 'c_latte', sourcePort: 'revenue', targetId: 'c_fee', targetPort: 'ref_revenue', splitPercent: 100 },
      { id: 'ce8', sourceId: 'c_croissant', sourcePort: 'revenue', targetId: 'c_fee', targetPort: 'ref_revenue', splitPercent: 100 },
      { id: 'ce9', sourceId: 'c_cold', sourcePort: 'revenue', targetId: 'c_fee', targetPort: 'ref_revenue', splitPercent: 100 },
      { id: 'ce10', sourceId: 'c_labor', sourcePort: 'amount', targetId: 'c_hub', targetPort: 'expenses', splitPercent: 100 },
      { id: 'ce11', sourceId: 'c_rent', sourcePort: 'amount', targetId: 'c_hub', targetPort: 'expenses', splitPercent: 100 },
      { id: 'ce12', sourceId: 'c_fee', sourcePort: 'amount', targetId: 'c_hub', targetPort: 'expenses', splitPercent: 100 },
      { id: 'ce13', sourceId: 'c_hub', sourcePort: 'net_profit', targetId: 'c_roi', targetPort: 'net_profit', splitPercent: 100 },
    ],
  };

  const blank: Scenario = {
    id: 'preset_blank',
    name: 'Blank Restaurant Model',
    description: 'Start clean with a single Business Hub and plug in your own menu items, costs, and offers.',
    updatedAt: now,
    currency: 'USD',
    nodes: [
      {
        id: 'blank_hub',
        type: 'business_hub',
        title: 'My Restaurant P&L',
        subtitle: 'Monthly Master Hub',
        x: 420,
        y: 200,
        color: '#16A34A',
        data: {
          depreciation: 0,
          interest: 0,
          taxRate: 21,
          daysPerMonth: 30,
          avgTicket: 22,
          manualRevenue: 0,
          manualCogs: 0,
          manualExpenses: 0,
        },
      },
    ],
    edges: [],
  };

  return [momos, bistro, coffee, blank].map(attachDefaultGroups);
}

/** Auto-layout nodes cleanly left-to-right like DaVinci Resolve Fusion flow */
export function autoLayoutNodes(nodes: FlowNode[]): FlowNode[] {
  const rankMap: Record<FlowNode['type'], number> = {
    ingredient: 0,
    menu_item: 0,
    batch_prep: 1,
    portion_plate: 2,
    revenue: 2,
    expense: 2,
    offer: 2,
    business_hub: 3,
    roi: 4,
    math: 4,
    note: 4,
  };

  const columns: Record<number, FlowNode[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] };
  for (const n of nodes) {
    const r = rankMap[n.type] ?? 2;
    columns[r].push(n);
  }

  // Collapse empty columns so layouts without ingredients stay tight
  const activeCols = [0, 1, 2, 3, 4].filter((c) => columns[c].length > 0);
  const colX: number[] = [];
  let cursorX = 50;
  for (const c of activeCols) {
    colX.push(cursorX);
    const maxW = Math.max(220, ...columns[c].map((n) => NODE_WIDTH[n.type] ?? 250));
    cursorX += maxW + 78;
  }

  const positioned = new Map<string, { x: number; y: number }>();

  activeCols.forEach((colIdx, visualIdx) => {
    const list = columns[colIdx].sort((a, b) => a.y - b.y);
    let currY = colIdx === 3 ? 200 : colIdx === 1 ? 220 : 56;
    for (const node of list) {
      positioned.set(node.id, { x: colX[visualIdx], y: currY });
      const approxHeight =
        node.type === 'ingredient'
          ? 110
          : node.type === 'business_hub'
            ? 360
            : node.type === 'portion_plate'
              ? 300
              : node.type === 'batch_prep'
                ? 240
                : node.type === 'menu_item'
                  ? 230
                  : node.type === 'offer'
                    ? 240
                    : node.type === 'expense'
                      ? 200
                      : 180;
      currY += approxHeight + 28;
    }
  });

  // Ensure no horizontal overlap if someone resized
  return nodes.map((n) => {
    const p = positioned.get(n.id);
    if (!p) return n;
    void NODE_WIDTH[n.type];
    return { ...n, x: p.x, y: p.y };
  });
}
