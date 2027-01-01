import type {
  BatchPrepComputed,
  EvaluatedNode,
  EvaluationResult,
  FlowEdge,
  FlowNode,
  HubMetrics,
  MenuItemComputed,
  OfferComputed,
  PortionPlateComputed,
  RoiMetrics,
  SimulationState,
} from '../types/flow';
import { roundPenny } from '../utils/format';

export function isSimulationActive(sim?: SimulationState): boolean {
  if (!sim) return false;
  return (
    sim.salesVolumePct !== 0 ||
    sim.priceChangePct !== 0 ||
    sim.foodCostPct !== 0 ||
    sim.overheadPct !== 0 ||
    sim.wastePct !== 0
  );
}

/**
 * Topologically sorts nodes in the graph and computes exact penny-level values
 * for every node and every edge. Safely detects cycles without crashing.
 */
export function evaluateGraph(
  nodes: FlowNode[],
  edges: FlowEdge[],
  simulation?: SimulationState
): EvaluationResult {
  const sim = simulation ?? {
    salesVolumePct: 0,
    priceChangePct: 0,
    foodCostPct: 0,
    overheadPct: 0,
    wastePct: 0,
  };
  const volMult = Math.max(0.05, 1 + sim.salesVolumePct / 100);
  const priceMult = Math.max(0.05, 1 + sim.priceChangePct / 100);
  const foodMult = Math.max(0.05, 1 + sim.foodCostPct / 100);
  const overheadMult = Math.max(0.05, 1 + sim.overheadPct / 100);
  const wasteMult = 1 + Math.max(0, sim.wastePct) / 100;

  const nodeMap = new Map<string, FlowNode>();
  nodes.forEach((n) => nodeMap.set(n.id, n));

  const validEdges = edges.filter((e) => nodeMap.has(e.sourceId) && nodeMap.has(e.targetId));

  // Build adjacency and in-degree for Kahn's topological sort
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, FlowEdge[]>();
  const incoming = new Map<string, FlowEdge[]>();

  nodes.forEach((n) => {
    inDegree.set(n.id, 0);
    outgoing.set(n.id, []);
    incoming.set(n.id, []);
  });

  validEdges.forEach((e) => {
    outgoing.get(e.sourceId)!.push(e);
    incoming.get(e.targetId)!.push(e);
    inDegree.set(e.targetId, (inDegree.get(e.targetId) ?? 0) + 1);
  });

  const queue: string[] = [];
  inDegree.forEach((deg, id) => {
    if (deg === 0) queue.push(id);
  });

  const orderedIds: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    orderedIds.push(curr);
    for (const edge of outgoing.get(curr) ?? []) {
      const nextDeg = (inDegree.get(edge.targetId) ?? 1) - 1;
      inDegree.set(edge.targetId, nextDeg);
      if (nextDeg === 0) {
        queue.push(edge.targetId);
      }
    }
  }

  const cycleNodeIds = nodes.filter((n) => !orderedIds.includes(n.id)).map((n) => n.id);
  const hasCycle = cycleNodeIds.length > 0;

  // Evaluate remaining cycle nodes in deterministic fallback order so UI stays responsive
  const evalOrder = [...orderedIds, ...cycleNodeIds];

  const evaluated: Record<string, EvaluatedNode> = {};
  const edgeValues: Record<string, number> = {};

  const getIncomingEdges = (nodeId: string, portId: string): FlowEdge[] =>
    (incoming.get(nodeId) ?? []).filter((e) => e.targetPort === portId);

  const getEdgeValue = (e: FlowEdge): number => {
    const srcEval = evaluated[e.sourceId];
    if (!srcEval) return 0;
    const raw = srcEval.outputs[e.sourcePort] ?? 0;
    const split = (e.splitPercent ?? 100) / 100;
    return roundPenny(raw * split);
  };

  const sumIncoming = (nodeId: string, portId: string): number => {
    let total = 0;
    for (const e of getIncomingEdges(nodeId, portId)) {
      const val = getEdgeValue(e);
      edgeValues[e.id] = val;
      total += val;
    }
    return roundPenny(total);
  };

  // First pass: evaluate in topological order
  for (const id of evalOrder) {
    const node = nodeMap.get(id)!;
    const d = node.data;

    switch (node.type) {
      case 'ingredient': {
        const cost = roundPenny(Math.max(0, (d.ingredientCost ?? 0) * foodMult));
        const rawGrams = Math.max(0, d.weightGrams ?? 0);
        const wastePct = Math.max(0, Math.min(95, d.wastePct ?? 0));
        const usableGrams = roundPenny(rawGrams * (1 - wastePct / 100));
        evaluated[node.id] = {
          inputs: {},
          outputs: {
            cost,
            weight: usableGrams,
          },
          primaryValue: cost,
          primaryFormat: 'currency',
          secondaryText: `${d.purchaseQtyLabel || `${Math.round(rawGrams)}g`}${wastePct > 0 ? ` (−${wastePct}% trim)` : ''}`,
        };
        break;
      }

      case 'batch_prep': {
        const costEdges = getIncomingEdges(node.id, 'ing_cost');
        const weightEdges = getIncomingEdges(node.id, 'ing_weight');
        const wiredCost = sumIncoming(node.id, 'ing_cost');
        const wiredWeight = sumIncoming(node.id, 'ing_weight');

        const rawCost = costEdges.length > 0 ? wiredCost : roundPenny(d.manualBatchCost ?? 0);
        const extraCost = roundPenny(Math.max(0, d.batchExtraCost ?? 0));
        const totalBatchCost = roundPenny(rawCost + extraCost);

        // If user only connected ingredient -> ing_cost, auto-sum weights from those ingredient nodes
        let rawWeightGrams = weightEdges.length > 0 ? wiredWeight : (d.manualBatchWeight ?? 0);
        if (weightEdges.length === 0 && costEdges.length > 0) {
          let inferred = 0;
          for (const e of costEdges) {
            const srcEval = evaluated[e.sourceId];
            if (srcEval && srcEval.outputs.weight !== undefined) {
              inferred += srcEval.outputs.weight * ((e.splitPercent ?? 100) / 100);
            }
          }
          if (inferred > 0) rawWeightGrams = roundPenny(inferred);
        }

        const override = d.yieldGramsOverride;
        const actualYieldGrams =
          override !== null && override !== undefined && override > 0
            ? roundPenny(override)
            : rawWeightGrams > 0
              ? rawWeightGrams
              : 1000;
        const shrinkageGrams = rawWeightGrams > 0 ? roundPenny(rawWeightGrams - actualYieldGrams) : 0;
        const shrinkagePct = rawWeightGrams > 0 ? (shrinkageGrams / rawWeightGrams) * 100 : 0;
        const costPerGram = actualYieldGrams > 0 ? totalBatchCost / actualYieldGrams : 0;
        const costPer100g = roundPenny(costPerGram * 100);

        const ingList: BatchPrepComputed['ingredients'] = costEdges
          .map((e) => {
            const src = nodeMap.get(e.sourceId);
            const srcEval = evaluated[e.sourceId];
            const amt = edgeValues[e.id] ?? 0;
            const wt =
              srcEval && srcEval.outputs.weight !== undefined
                ? roundPenny(srcEval.outputs.weight * ((e.splitPercent ?? 100) / 100))
                : 0;
            return {
              nodeId: src?.id,
              name: src?.title ?? 'Ingredient',
              qtyLabel: src?.data.purchaseQtyLabel ?? (wt > 0 ? `${Math.round(wt)}g` : ''),
              weightGrams: wt,
              cost: amt,
              sharePct: totalBatchCost > 0 ? (amt / totalBatchCost) * 100 : 0,
            };
          })
          .sort((a, b) => b.cost - a.cost);

        const batchComputed: BatchPrepComputed = {
          nodeId: node.id,
          name: node.title,
          rawCost,
          extraCost,
          totalBatchCost,
          rawWeightGrams,
          actualYieldGrams,
          shrinkageGrams,
          shrinkagePct,
          costPerGram,
          costPer100g,
          ingredients: ingList,
        };

        evaluated[node.id] = {
          inputs: {
            ing_cost: wiredCost,
            ing_weight: wiredWeight,
          },
          outputs: {
            batch_cost: totalBatchCost,
            yield_grams: actualYieldGrams,
          },
          primaryValue: totalBatchCost,
          primaryFormat: 'currency',
          secondaryText: `${Math.round(actualYieldGrams).toLocaleString()}g yield`,
          batchComputed,
        };
        break;
      }

      case 'portion_plate': {
        const batchCostEdges = getIncomingEdges(node.id, 'batch_cost');
        const yieldEdges = getIncomingEdges(node.id, 'yield_grams');
        const extraEdges = getIncomingEdges(node.id, 'extra_plate');

        const wiredBatchCost = sumIncoming(node.id, 'batch_cost');
        const wiredYield = sumIncoming(node.id, 'yield_grams');
        const wiredExtra = sumIncoming(node.id, 'extra_plate');

        const batchCost = batchCostEdges.length > 0 ? wiredBatchCost : roundPenny(d.manualBatchCost ?? 0);
        // Auto-infer yield grams from connected batch_prep if only cost wire is plugged
        let batchYieldGrams = yieldEdges.length > 0 ? wiredYield : (d.manualBatchWeight ?? 0);
        if (yieldEdges.length === 0 && batchCostEdges.length > 0) {
          let inferred = 0;
          for (const e of batchCostEdges) {
            const srcEval = evaluated[e.sourceId];
            if (srcEval && srcEval.outputs.yield_grams !== undefined) {
              inferred += srcEval.outputs.yield_grams * ((e.splitPercent ?? 100) / 100);
            }
          }
          if (inferred > 0) batchYieldGrams = roundPenny(inferred);
        }

        const targetGrams = Math.max(1, d.targetGramsPerPiece ?? 15);
        const minGrams = Math.max(1, Math.min(targetGrams, d.minGramsPerPiece ?? targetGrams));
        const maxGrams = Math.max(targetGrams, d.maxGramsPerPiece ?? targetGrams);
        const piecesPerPlate = Math.max(1, Math.round(d.piecesPerPlate ?? 6));
        const roundStep = Math.max(0, d.roundStep ?? 0);

        const piecesMade = Math.max(0, Math.floor(batchYieldGrams / targetGrams));
        const leftoverGrams = roundPenny(Math.max(0, batchYieldGrams - piecesMade * targetGrams));
        const costPerPieceRaw = piecesMade > 0 ? batchCost / piecesMade : 0;
        const costPerPiece = roundPenny(costPerPieceRaw);

        const fillingCostPerPlate = roundPenny(costPerPieceRaw * piecesPerPlate);
        const roundedFillingCostPerPlate =
          roundStep > 0
            ? roundPenny(Math.ceil(fillingCostPerPlate / roundStep) * roundStep)
            : fillingCostPerPlate;

        const inlineExtras = (d.extraPerPlateItems ?? []).reduce((s, item) => s + (item.cost || 0), 0) * foodMult;
        const extraCostPerPlate = roundPenny(inlineExtras + wiredExtra);
        const totalCostPerPlate = roundPenny((fillingCostPerPlate + extraCostPerPlate) * wasteMult);

        const platesPerBatch = piecesPerPlate > 0 ? Math.floor(piecesMade / piecesPerPlate) : 0;
        const leftoverPieces = piecesPerPlate > 0 ? piecesMade - platesPerBatch * piecesPerPlate : 0;

        const sellPrice = roundPenny(Math.max(0, (d.plateSellPrice ?? 90) * priceMult));
        const grossProfitPerPlate = roundPenny(sellPrice - totalCostPerPlate);
        const foodCostPct = sellPrice > 0 ? (totalCostPerPlate / sellPrice) * 100 : 0;
        const grossMarginPct = sellPrice > 0 ? (grossProfitPerPlate / sellPrice) * 100 : 0;

        const dailyPlates = Math.max(0, (d.dailyPlates ?? 25) * volMult);
        const daysPerMonthPlate = Math.max(1, d.daysPerMonthPlate ?? 30);
        const monthlyPlates = Math.round(dailyPlates * daysPerMonthPlate);

        const monthlyRevenue = roundPenny(sellPrice * monthlyPlates);
        const monthlyCogs = roundPenny(totalCostPerPlate * monthlyPlates);
        const monthlyGrossProfit = roundPenny(monthlyRevenue - monthlyCogs);
        const batchRevenue = roundPenny(sellPrice * platesPerBatch);
        const batchGrossProfit = roundPenny(grossProfitPerPlate * platesPerBatch);

        // Min/Max portion variance
        const piecesAtMin = Math.max(1, Math.floor(batchYieldGrams / minGrams));
        const piecesAtMax = Math.max(1, Math.floor(batchYieldGrams / maxGrams));
        const costPerPlateAtMin = roundPenny((batchCost / piecesAtMin) * piecesPerPlate + extraCostPerPlate);
        const costPerPlateAtMax = roundPenny((batchCost / piecesAtMax) * piecesPerPlate + extraCostPerPlate);
        const monthlyVarianceCost = roundPenny(Math.max(0, (costPerPlateAtMax - totalCostPerPlate) * monthlyPlates));

        const portionComputed: PortionPlateComputed = {
          nodeId: node.id,
          name: node.title,
          pieceLabel: d.pieceLabel || 'pc',
          batchCost,
          batchYieldGrams,
          targetGrams,
          minGrams,
          maxGrams,
          piecesMade,
          leftoverGrams,
          costPerPiece,
          piecesPerPlate,
          platesPerBatch,
          leftoverPieces,
          fillingCostPerPlate,
          roundedFillingCostPerPlate,
          extraCostPerPlate,
          totalCostPerPlate,
          sellPrice,
          grossProfitPerPlate,
          foodCostPct,
          grossMarginPct,
          dailyPlates,
          monthlyPlates,
          monthlyRevenue,
          monthlyCogs,
          monthlyGrossProfit,
          batchRevenue,
          batchGrossProfit,
          piecesAtMin,
          piecesAtMax,
          costPerPlateAtMin,
          costPerPlateAtMax,
          monthlyVarianceCost,
        };

        // Also expose as MenuItemComputed so Menu Profit matrix picks it up automatically!
        const plateIngredients = [
          {
            id: `${node.id}_fill`,
            name: `Batch filling (${piecesPerPlate} × ${targetGrams}g)`,
            cost: fillingCostPerPlate,
            unit: `${piecesPerPlate} pcs`,
          },
          ...(d.extraPerPlateItems ?? []),
        ];
        if (wiredExtra > 0) {
          plateIngredients.push({
            id: `${node.id}_wire_ex`,
            name: 'Connected add-on costs',
            cost: wiredExtra,
            unit: '1 plate',
          });
        }

        const menuComputed: MenuItemComputed = {
          nodeId: node.id,
          name: node.title,
          category: d.category ?? 'Batch Plate',
          sellPrice,
          unitCost: totalCostPerPlate,
          unitProfit: grossProfitPerPlate,
          foodCostPct,
          marginPct: grossMarginPct,
          monthlyQty: monthlyPlates,
          monthlyRevenue,
          monthlyCogs,
          monthlyProfit: monthlyGrossProfit,
          ingredients: plateIngredients,
          quadrant: 'Star',
          profitSharePct: 0,
        };

        evaluated[node.id] = {
          inputs: {
            batch_cost: wiredBatchCost,
            yield_grams: wiredYield,
            extra_plate: wiredExtra,
          },
          outputs: {
            revenue: monthlyRevenue,
            cogs: monthlyCogs,
            profit: monthlyGrossProfit,
          },
          primaryValue: grossProfitPerPlate,
          primaryFormat: 'currency',
          secondaryText: `${piecesMade} pcs/batch · ${platesPerBatch} plates`,
          portionComputed,
          menuComputed,
        };
        break;
      }

      case 'menu_item': {
        const ingredients = d.ingredients ?? [];
        const unitCost = roundPenny(ingredients.reduce((acc, ing) => acc + (ing.cost || 0), 0) * foodMult * wasteMult);
        const sellPrice = roundPenny((d.sellPrice ?? 0) * priceMult);
        const monthlyQty = Math.max(0, Math.round((d.monthlyQty ?? 0) * volMult));
        const monthlyRevenue = roundPenny(sellPrice * monthlyQty);
        const monthlyCogs = roundPenny(unitCost * monthlyQty);
        const monthlyProfit = roundPenny(monthlyRevenue - monthlyCogs);
        const unitProfit = roundPenny(sellPrice - unitCost);
        const foodCostPct = sellPrice > 0 ? (unitCost / sellPrice) * 100 : 0;
        const marginPct = sellPrice > 0 ? (unitProfit / sellPrice) * 100 : 0;

        const menuComputed: MenuItemComputed = {
          nodeId: node.id,
          name: node.title,
          category: d.category ?? node.subtitle ?? 'Mains',
          sellPrice,
          unitCost,
          unitProfit,
          foodCostPct,
          marginPct,
          monthlyQty,
          monthlyRevenue,
          monthlyCogs,
          monthlyProfit,
          ingredients,
          quadrant: 'Star', // assigned after comparing across all menu items
          profitSharePct: 0,
        };

        evaluated[node.id] = {
          inputs: {},
          outputs: {
            revenue: monthlyRevenue,
            cogs: monthlyCogs,
            profit: monthlyProfit,
          },
          primaryValue: monthlyProfit,
          primaryFormat: 'currency',
          secondaryText: `${foodCostPct.toFixed(1)}% food cost`,
          menuComputed,
        };
        break;
      }

      case 'revenue': {
        const wiredIn = sumIncoming(node.id, 'in_revenue');
        const base = roundPenny((d.baseRevenue ?? 0) * volMult * priceMult);
        const total = roundPenny(wiredIn + base);
        evaluated[node.id] = {
          inputs: { in_revenue: wiredIn },
          outputs: { revenue: total },
          primaryValue: total,
          primaryFormat: 'currency',
          secondaryText: wiredIn > 0 && base > 0 ? `Wired + base` : wiredIn > 0 ? 'From connected nodes' : 'Direct input',
        };
        break;
      }

      case 'expense': {
        const refRevenue = sumIncoming(node.id, 'ref_revenue');
        const mode = d.expenseMode ?? 'fixed';
        const isConsumable = d.expenseCategory === 'cogs';
        let amount = 0;
        let pctOfRev = 0;
        if (mode === 'percent_of_revenue') {
          pctOfRev = d.expensePercent ?? 0;
          amount = roundPenny(refRevenue * (pctOfRev / 100));
        } else {
          const baseAmt =
            d.useSubItems && (d.subItems?.length ?? 0) > 0
              ? (d.subItems ?? []).reduce((s, item) => s + (item.amount || 0), 0)
              : (d.expenseAmount ?? 0);
          // Consumables (maida, chutney, steam gas) scale with sales volume & food cost; fixed overhead scales only with overheadPct!
          amount = roundPenny(isConsumable ? baseAmt * volMult * foodMult * wasteMult : baseAmt * overheadMult);
          pctOfRev = refRevenue > 0 ? (amount / refRevenue) * 100 : 0;
        }

        evaluated[node.id] = {
          inputs: { ref_revenue: refRevenue },
          outputs: { amount },
          primaryValue: amount,
          primaryFormat: 'currency',
          expenseTotal: amount,
          expensePctOfRevenue: pctOfRev,
          secondaryText:
            mode === 'percent_of_revenue'
              ? `${pctOfRev.toFixed(1)}% of wired sales`
              : refRevenue > 0
                ? `${pctOfRev.toFixed(1)}% of sales`
                : 'Fixed monthly',
        };
        break;
      }

      case 'offer': {
        const wiredRev = sumIncoming(node.id, 'ref_revenue');
        const wiredCogs = sumIncoming(node.id, 'ref_cogs');
        const baseRev = wiredRev > 0 ? wiredRev : roundPenny(d.baselineRevenue ?? 0);
        const baseFoodPct =
          wiredRev > 0 && wiredCogs > 0
            ? (wiredCogs / wiredRev) * 100
            : Math.max(0, Math.min(95, d.baselineFoodCostPct ?? 30));
        const baseCogs =
          wiredRev > 0 && wiredCogs > 0 ? wiredCogs : roundPenny(baseRev * (baseFoodPct / 100));
        const avgOrderValue = Math.max(1, roundPenny(d.avgOrderValue ?? 25));
        const baseOrders = Math.max(1, Math.round(baseRev / avgOrderValue));
        const baseProfit = roundPenny(baseRev - baseCogs);

        const offerType = d.offerType ?? 'percent_off';
        const discountPct = Math.max(0, Math.min(90, d.discountPercent ?? 15));
        const discountDollar = Math.max(0, roundPenny(d.discountDollar ?? 4));
        const volumeLiftPct = Math.max(-50, d.volumeLiftPercent ?? 25);
        const applySharePct = Math.max(0, Math.min(100, d.applySharePercent ?? 30));
        const packagingPerOrder = Math.max(0, roundPenny(d.packagingPerOrder ?? 0.5));

        // Effective discount rate on eligible promo orders
        let promoDiscountRate = 0;
        if (offerType === 'percent_off') {
          promoDiscountRate = discountPct / 100;
        } else if (offerType === 'dollar_off') {
          promoDiscountRate = Math.min(0.95, discountDollar / avgOrderValue);
        } else {
          // BOGO: customer gets 2 items for 1 price -> effective 50% off on promo pair
          promoDiscountRate = 0.5;
        }

        // Blended impact: applySharePct of orders use the promo; volume lift applies to baseline orders
        const promoShare = applySharePct / 100;
        const liftedOrders = Math.round(baseOrders * (1 + volumeLiftPct / 100));
        const promoOrders = Math.round(liftedOrders * promoShare);
        const regularOrders = Math.max(0, liftedOrders - promoOrders);

        const regularRev = roundPenny(regularOrders * avgOrderValue);
        const promoGrossRev = roundPenny(promoOrders * avgOrderValue);
        const discountGiven = roundPenny(promoGrossRev * promoDiscountRate);
        const adjustedRevenue = roundPenny(regularRev + promoGrossRev - discountGiven);

        // COGS scales with total units fulfilled
        const unitCogs = baseFoodPct / 100 * avgOrderValue;
        const adjustedCogs = roundPenny(liftedOrders * unitCogs);
        const extraOrders = Math.max(0, liftedOrders - baseOrders);
        const extraPackagingCost = roundPenny(extraOrders * packagingPerOrder);
        const adjustedProfit = roundPenny(adjustedRevenue - adjustedCogs - extraPackagingCost);
        const profitDelta = roundPenny(adjustedProfit - baseProfit);

        // Break-even volume lift % for the blended promo mix
        const blendedMarginPerOrder =
          (1 - promoShare * promoDiscountRate) * avgOrderValue - unitCogs - promoShare * packagingPerOrder;
        const baseMarginPerOrder = avgOrderValue - unitCogs;
        let breakEvenLiftPct: number | null = null;
        if (blendedMarginPerOrder > 0.01 && baseMarginPerOrder > 0) {
          const neededRatio = baseMarginPerOrder / blendedMarginPerOrder;
          breakEvenLiftPct = (neededRatio - 1) * 100;
        }

        const effectiveMarginAfterDiscountPct =
          adjustedRevenue > 0 ? ((adjustedRevenue - adjustedCogs) / adjustedRevenue) * 100 : 0;

        const offerComputed: OfferComputed = {
          nodeId: node.id,
          name: node.title,
          offerType,
          discountPercent: discountPct,
          discountDollar,
          volumeLiftPercent: volumeLiftPct,
          applySharePercent: applySharePct,
          baselineRevenue: baseRev,
          baselineOrders: baseOrders,
          baselineCogs: baseCogs,
          baselineProfit: baseProfit,
          discountGiven,
          adjustedOrders: liftedOrders,
          adjustedRevenue,
          adjustedCogs,
          extraPackagingCost,
          adjustedProfit,
          profitDelta,
          breakEvenLiftPct,
          effectiveMarginAfterDiscountPct,
          avgOrderValue,
        };

        evaluated[node.id] = {
          inputs: { ref_revenue: wiredRev, ref_cogs: wiredCogs },
          outputs: {
            discount_cost: discountGiven,
            adjusted_rev: adjustedRevenue,
            net_delta: profitDelta,
          },
          primaryValue: profitDelta,
          primaryFormat: 'currency',
          secondaryText:
            profitDelta >= 0
              ? `Adds profit (+${volumeLiftPct}% vol)`
              : `Costs profit (${volumeLiftPct}% vol)`,
          offerComputed,
        };
        break;
      }

      case 'math': {
        const inAEdges = getIncomingEdges(node.id, 'a');
        const inBEdges = getIncomingEdges(node.id, 'b');
        const wiredA = sumIncoming(node.id, 'a');
        const wiredB = sumIncoming(node.id, 'b');

        const a = inAEdges.length > 0 ? wiredA : (d.manualA ?? 0);
        const b = inBEdges.length > 0 ? wiredB : (d.manualB ?? 0);

        const op = d.mathOp ?? 'sub';
        let result = 0;
        let autoFormat: 'currency' | 'percent' | 'number' = d.formatOutput ?? 'currency';

        switch (op) {
          case 'add':
            result = a + b;
            break;
          case 'sub':
            result = a - b;
            break;
          case 'mul':
            result = a * b;
            break;
          case 'div':
            result = b !== 0 ? a / b : 0;
            break;
          case 'pct_of':
            result = a * (b / 100);
            break;
          case 'margin_pct':
            result = a !== 0 ? ((a - b) / a) * 100 : 0;
            autoFormat = 'percent';
            break;
          case 'markup_pct':
            result = b !== 0 ? ((a - b) / b) * 100 : 0;
            autoFormat = 'percent';
            break;
        }
        result = roundPenny(result);

        evaluated[node.id] = {
          inputs: { a, b },
          outputs: { result },
          primaryValue: result,
          primaryFormat: autoFormat,
          secondaryText: `${inAEdges.length > 0 ? 'Wired' : 'Manual'} A · ${inBEdges.length > 0 ? 'Wired' : 'Manual'} B`,
        };
        break;
      }

      case 'business_hub': {
        const revEdges = getIncomingEdges(node.id, 'revenue');
        const cogsEdges = getIncomingEdges(node.id, 'cogs');
        const expEdges = getIncomingEdges(node.id, 'expenses');
        const discEdges = getIncomingEdges(node.id, 'discounts');

        const wiredRev = sumIncoming(node.id, 'revenue');
        const wiredCogs = sumIncoming(node.id, 'cogs');
        const wiredExp = sumIncoming(node.id, 'expenses');
        const wiredDisc = sumIncoming(node.id, 'discounts');

        const grossRevenue = roundPenny(wiredRev + (d.manualRevenue ?? 0));
        const discountTotal = roundPenny(wiredDisc);
        const netRevenue = roundPenny(grossRevenue - discountTotal);
        const cogsTotal = roundPenny(wiredCogs + (d.manualCogs ?? 0));
        const grossProfit = roundPenny(netRevenue - cogsTotal);

        const revenueBreakdown = revEdges.map((e) => {
          const src = nodeMap.get(e.sourceId);
          const amount = edgeValues[e.id] ?? 0;
          return {
            nodeId: src?.id,
            name: src?.title ?? 'Revenue',
            amount,
            pctOfRevenue: grossRevenue > 0 ? (amount / grossRevenue) * 100 : 0,
          };
        });
        if ((d.manualRevenue ?? 0) > 0) {
          revenueBreakdown.push({
            nodeId: node.id,
            name: 'Manual baseline sales',
            amount: roundPenny(d.manualRevenue ?? 0),
            pctOfRevenue: grossRevenue > 0 ? ((d.manualRevenue ?? 0) / grossRevenue) * 100 : 0,
          });
        }

        const cogsBreakdown = cogsEdges.map((e) => {
          const src = nodeMap.get(e.sourceId);
          const amount = edgeValues[e.id] ?? 0;
          return {
            nodeId: src?.id,
            name: src?.title ?? 'Food Cost',
            amount,
            pctOfRevenue: netRevenue > 0 ? (amount / netRevenue) * 100 : 0,
          };
        });
        if ((d.manualCogs ?? 0) > 0) {
          cogsBreakdown.push({
            nodeId: node.id,
            name: 'Manual food cost',
            amount: roundPenny(d.manualCogs ?? 0),
            pctOfRevenue: netRevenue > 0 ? ((d.manualCogs ?? 0) / netRevenue) * 100 : 0,
          });
        }

        const offerBreakdown = discEdges.map((e) => {
          const src = nodeMap.get(e.sourceId);
          const amount = edgeValues[e.id] ?? 0;
          return {
            nodeId: src?.id,
            name: src?.title ?? 'Discount / Offer',
            amount,
            pctOfRevenue: grossRevenue > 0 ? (amount / grossRevenue) * 100 : 0,
          };
        });

        let laborTotal = 0;
        let occupancyTotal = 0;
        let marketingTotal = 0;
        let platformFeeTotal = 0;
        let utilitiesTotal = 0;
        let overheadTotal = 0;
        let fixedMonthlyCosts = 0;
        let variableExpenseTotal = 0;

        const expenseBreakdown: HubMetrics['expenseBreakdown'] = [];
        for (const e of expEdges) {
          const src = nodeMap.get(e.sourceId);
          const amount = edgeValues[e.id] ?? 0;
          const cat = src?.data.expenseCategory ?? 'overhead';
          const isFixed = src?.data.expenseMode !== 'percent_of_revenue';

          if (cat === 'labor') laborTotal += amount;
          else if (cat === 'occupancy') occupancyTotal += amount;
          else if (cat === 'marketing') marketingTotal += amount;
          else if (cat === 'platform_fee') platformFeeTotal += amount;
          else if (cat === 'utilities') utilitiesTotal += amount;
          else overheadTotal += amount;

          if (isFixed) fixedMonthlyCosts += amount;
          else variableExpenseTotal += amount;

          expenseBreakdown.push({
            nodeId: src?.id,
            name: src?.title ?? 'Expense',
            category: cat,
            amount,
            pctOfRevenue: netRevenue > 0 ? (amount / netRevenue) * 100 : 0,
            isFixed,
            subItems: src?.data.useSubItems ? (src.data.subItems ?? []) : [],
          });
        }

        if ((d.manualExpenses ?? 0) > 0) {
          const m = roundPenny(d.manualExpenses ?? 0);
          overheadTotal += m;
          fixedMonthlyCosts += m;
          expenseBreakdown.push({
            nodeId: node.id,
            name: 'Manual expenses',
            category: 'overhead',
            amount: m,
            pctOfRevenue: netRevenue > 0 ? (m / netRevenue) * 100 : 0,
            isFixed: true,
            subItems: [],
          });
        }

        const operatingExpensesTotal = roundPenny(wiredExp + (d.manualExpenses ?? 0));
        const primeCost = roundPenny(cogsTotal + laborTotal);
        const primeCostPct = netRevenue > 0 ? (primeCost / netRevenue) * 100 : 0;
        const foodCostPct = netRevenue > 0 ? (cogsTotal / netRevenue) * 100 : 0;
        const grossMarginPct = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;

        const ebitda = roundPenny(grossProfit - operatingExpensesTotal);
        const ebitdaMarginPct = netRevenue > 0 ? (ebitda / netRevenue) * 100 : 0;

        const depreciation = roundPenny(d.depreciation ?? 0);
        const ebit = roundPenny(ebitda - depreciation);
        const interest = roundPenny(d.interest ?? 0);
        const ebt = roundPenny(ebit - interest);
        const taxRate = Math.max(0, Math.min(60, d.taxRate ?? 21));
        const taxAmount = ebt > 0 ? roundPenny(ebt * (taxRate / 100)) : 0;
        const netProfit = roundPenny(ebt - taxAmount);
        const netMarginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;

        // Calculate average ticket & orders from connected menu items / portion plates if available
        const menuQtySum = revEdges.reduce((acc, e) => {
          const src = nodeMap.get(e.sourceId);
          const split = (e.splitPercent ?? 100) / 100;
          if (src?.type === 'menu_item') {
            return acc + Math.round((src.data.monthlyQty ?? 0) * split);
          }
          if (src?.type === 'portion_plate') {
            const p = evaluated[src.id]?.portionComputed;
            if (p) return acc + Math.round(p.monthlyPlates * split);
          }
          return acc;
        }, 0);

        const daysPerMonth = Math.max(1, d.daysPerMonth ?? 30);
        const avgTicket =
          menuQtySum > 0 && grossRevenue > 0
            ? roundPenny(grossRevenue / menuQtySum)
            : Math.max(1, roundPenny(d.avgTicket ?? 24));
        const monthlyOrders = menuQtySum > 0 ? menuQtySum : Math.round(grossRevenue / avgTicket);

        // Break-even: fixedMonthlyCosts / contribution margin ratio
        const variableTotal = cogsTotal + variableExpenseTotal;
        const variableCostRatio = netRevenue > 0 ? Math.min(0.99, variableTotal / netRevenue) : 0.35;
        const contributionRatio = Math.max(0.01, 1 - variableCostRatio);
        const breakEvenMonthlyRevenue = roundPenny((fixedMonthlyCosts + depreciation + interest) / contributionRatio);
        const breakEvenDailyCovers = Math.ceil(breakEvenMonthlyRevenue / avgTicket / daysPerMonth);

        const hubMetrics: HubMetrics = {
          hubId: node.id,
          hubTitle: node.title,
          grossRevenue,
          discountTotal,
          netRevenue,
          cogsTotal,
          grossProfit,
          grossMarginPct,
          foodCostPct,
          laborTotal: roundPenny(laborTotal),
          occupancyTotal: roundPenny(occupancyTotal),
          marketingTotal: roundPenny(marketingTotal),
          platformFeeTotal: roundPenny(platformFeeTotal),
          utilitiesTotal: roundPenny(utilitiesTotal),
          overheadTotal: roundPenny(overheadTotal),
          operatingExpensesTotal,
          primeCost,
          primeCostPct,
          ebitda,
          ebitdaMarginPct,
          depreciation,
          ebit,
          interest,
          ebt,
          taxRate,
          taxAmount,
          netProfit,
          netMarginPct,
          daysPerMonth,
          monthlyOrders,
          avgTicket,
          fixedMonthlyCosts: roundPenny(fixedMonthlyCosts),
          variableCostRatio,
          breakEvenMonthlyRevenue,
          breakEvenDailyCovers,
          expenseBreakdown: expenseBreakdown.sort((a, b) => b.amount - a.amount),
          revenueBreakdown: revenueBreakdown.sort((a, b) => b.amount - a.amount),
          cogsBreakdown: cogsBreakdown.sort((a, b) => b.amount - a.amount),
          offerBreakdown,
        };

        evaluated[node.id] = {
          inputs: {
            revenue: wiredRev,
            cogs: wiredCogs,
            expenses: wiredExp,
            discounts: wiredDisc,
          },
          outputs: {
            net_revenue: netRevenue,
            gross_profit: grossProfit,
            ebitda,
            net_profit: netProfit,
          },
          primaryValue: netProfit,
          primaryFormat: 'currency',
          secondaryText: `EBITDA ${ebitdaMarginPct.toFixed(1)}% · Net ${netMarginPct.toFixed(1)}%`,
          hubMetrics,
        };
        break;
      }

      case 'roi': {
        const wiredProfit = sumIncoming(node.id, 'net_profit');
        const netEdges = getIncomingEdges(node.id, 'net_profit');
        const monthlyProfit =
          netEdges.length > 0 ? wiredProfit : roundPenny(d.manualMonthlyProfit ?? 0);
        const monthlyCash = roundPenny(monthlyProfit + (d.monthlyWorkingCapital ?? 0));
        const annualCash = roundPenny(monthlyCash * 12);
        const initialInvestment = Math.max(0, roundPenny(d.initialInvestment ?? 0));
        const annualRoiPct = initialInvestment > 0 ? (annualCash / initialInvestment) * 100 : 0;
        const monthlyCashOnCashPct = initialInvestment > 0 ? (monthlyCash / initialInvestment) * 100 : 0;
        const paybackMonths =
          initialInvestment > 0 && monthlyCash > 0 ? initialInvestment / monthlyCash : null;

        const roiMetrics: RoiMetrics = {
          nodeId: node.id,
          title: node.title,
          initialInvestment,
          monthlyNetCashFlow: monthlyCash,
          annualNetCashFlow: annualCash,
          annualRoiPct,
          monthlyCashOnCashPct,
          paybackMonths,
        };

        evaluated[node.id] = {
          inputs: { net_profit: wiredProfit },
          outputs: {
            annual_roi: roundPenny(annualRoiPct),
            annual_cash: annualCash,
          },
          primaryValue: annualRoiPct,
          primaryFormat: 'percent',
          secondaryText:
            paybackMonths && paybackMonths > 0
              ? `${Math.floor(paybackMonths)}m payback`
              : monthlyCash <= 0
                ? 'Negative cash flow'
                : 'Set investment',
          roiMetrics,
        };
        break;
      }

      case 'note': {
        evaluated[node.id] = {
          inputs: {},
          outputs: {},
          primaryValue: 0,
          primaryFormat: 'number',
        };
        break;
      }
    }
  }

  // Ensure every valid edge has a computed value
  for (const e of validEdges) {
    if (edgeValues[e.id] === undefined) {
      edgeValues[e.id] = getEdgeValue(e);
    }
  }

  // Collect menu items and assign BCG Menu Engineering quadrants
  const menuItems: MenuItemComputed[] = [];
  for (const node of nodes) {
    const m = evaluated[node.id]?.menuComputed;
    if (m) menuItems.push({ ...m });
  }
  if (menuItems.length > 0) {
    const totalMenuProfit = menuItems.reduce((s, m) => s + Math.max(0, m.monthlyProfit), 0);
    const avgUnitProfit = menuItems.reduce((s, m) => s + m.unitProfit, 0) / menuItems.length;
    const avgQty = menuItems.reduce((s, m) => s + m.monthlyQty, 0) / menuItems.length;

    for (const item of menuItems) {
      const highProfit = item.unitProfit >= avgUnitProfit;
      const highVol = item.monthlyQty >= avgQty;
      if (highProfit && highVol) item.quadrant = 'Star';
      else if (!highProfit && highVol) item.quadrant = 'Plowhorse';
      else if (highProfit && !highVol) item.quadrant = 'Puzzle';
      else item.quadrant = 'Dog';

      item.profitSharePct = totalMenuProfit > 0 ? (Math.max(0, item.monthlyProfit) / totalMenuProfit) * 100 : 0;

      // Sync quadrant back onto evaluated node
      if (evaluated[item.nodeId]?.menuComputed) {
        evaluated[item.nodeId].menuComputed = item;
      }
    }
    menuItems.sort((a, b) => b.monthlyProfit - a.monthlyProfit);
  }

  // Collect offers
  const offers: OfferComputed[] = [];
  for (const node of nodes) {
    const o = evaluated[node.id]?.offerComputed;
    if (o) offers.push(o);
  }

  // Pick primary hub (one with highest gross revenue, or first)
  let primaryHub: HubMetrics | null = null;
  for (const node of nodes) {
    const h = evaluated[node.id]?.hubMetrics;
    if (h) {
      if (!primaryHub || h.grossRevenue > primaryHub.grossRevenue) {
        primaryHub = h;
      }
    }
  }

  // Pick primary ROI
  let primaryRoi: RoiMetrics | null = null;
  for (const node of nodes) {
    const r = evaluated[node.id]?.roiMetrics;
    if (r) {
      primaryRoi = r;
      break;
    }
  }

  // Generate actionable Focus Alerts based on real graph numbers
  const focusAlerts: EvaluationResult['focusAlerts'] = [];

  if (primaryHub && primaryHub.netRevenue > 0) {
    if (primaryHub.primeCostPct > 65) {
      const targetPrime = primaryHub.netRevenue * 0.6;
      focusAlerts.push({
        id: 'prime-high',
        title: `Prime cost is ${primaryHub.primeCostPct.toFixed(1)}% (target ≤ 60%)`,
        detail: `Food + Labor consumes ${((primaryHub.primeCost / primaryHub.netRevenue) * 100).toFixed(1)}¢ per dollar earned. Trimming to 60% unlocks significant EBITDA.`,
        impactPerMonth: roundPenny(primaryHub.primeCost - targetPrime),
        severity: 'high',
        nodeId: primaryHub.hubId,
      });
    }

    if (primaryHub.foodCostPct > 32) {
      const targetFood = primaryHub.netRevenue * 0.28;
      focusAlerts.push({
        id: 'food-high',
        title: `Food cost at ${primaryHub.foodCostPct.toFixed(1)}% of net sales`,
        detail: `Aiming for 28% through portioning or supplier renegotiation adds directly to gross profit.`,
        impactPerMonth: roundPenny(primaryHub.cogsTotal - targetFood),
        severity: 'medium',
        nodeId: primaryHub.hubId,
      });
    }

    const topExpense = primaryHub.expenseBreakdown[0];
    if (topExpense && topExpense.pctOfRevenue > 18) {
      const save5Pct = roundPenny(topExpense.amount * 0.05);
      focusAlerts.push({
        id: 'top-exp',
        title: `Biggest cost driver: ${topExpense.name}`,
        detail: `Takes ${(topExpense.pctOfRevenue).toFixed(1)}¢ of every $1.00 earned. Even a 5% reduction saves ${save5Pct.toFixed(2)} every month.`,
        impactPerMonth: save5Pct,
        severity: topExpense.pctOfRevenue > 28 ? 'high' : 'medium',
        nodeId: topExpense.nodeId,
      });
    }

    if (primaryHub.netMarginPct >= 15) {
      focusAlerts.push({
        id: 'healthy-margin',
        title: `Strong net margin at ${primaryHub.netMarginPct.toFixed(1)}%`,
        detail: `Restaurant keeps ${(primaryHub.netMarginPct).toFixed(1)}¢ net profit per dollar after COGS, expenses, D&A, interest, and tax.`,
        impactPerMonth: primaryHub.netProfit,
        severity: 'good',
        nodeId: primaryHub.hubId,
      });
    }
  }

  // Flag losing menu items or high-volume plowhorses
  const plowhorse = menuItems.find((m) => m.quadrant === 'Plowhorse');
  if (plowhorse) {
    focusAlerts.push({
      id: `menu-plow-${plowhorse.nodeId}`,
      title: `Price tweak opportunity: ${plowhorse.name}`,
      detail: `High volume (${plowhorse.monthlyQty}/mo) but lower unit profit. A small +1.00 price raise goes straight to profit.`,
      impactPerMonth: roundPenny(plowhorse.monthlyQty * 1),
      severity: 'medium',
      nodeId: plowhorse.nodeId,
    });
  }

  // Flag over-portioning cost leaks from Portion & Plate nodes
  for (const node of nodes) {
    const p = evaluated[node.id]?.portionComputed;
    if (p && p.maxGrams > p.targetGrams && p.monthlyVarianceCost > 100) {
      focusAlerts.push({
        id: `portion-leak-${node.id}`,
        title: `Over-portion risk: ${p.name}`,
        detail: `Stuffing ${p.maxGrams}g instead of ${p.targetGrams}g drops yield from ${p.piecesMade} to ${p.piecesAtMax} ${p.pieceLabel}s/batch.`,
        impactPerMonth: p.monthlyVarianceCost,
        severity: p.foodCostPct > 30 ? 'high' : 'medium',
        nodeId: p.nodeId,
      });
    }
  }

  const losingOffer = offers.find((o) => o.profitDelta < -100);
  if (losingOffer) {
    focusAlerts.push({
      id: `offer-loss-${losingOffer.nodeId}`,
      title: `${losingOffer.name} reduces profit`,
      detail:
        losingOffer.breakEvenLiftPct !== null
          ? `Current +${losingOffer.volumeLiftPercent}% volume lift falls short. You need +${losingOffer.breakEvenLiftPct.toFixed(1)}% lift just to break even.`
          : `Discount wipes out unit margin on promo orders.`,
      impactPerMonth: Math.abs(losingOffer.profitDelta),
      severity: 'high',
      nodeId: losingOffer.nodeId,
    });
  }

  return {
    nodes: evaluated,
    edgeValues,
    hasCycle,
    cycleNodeIds,
    primaryHub,
    primaryRoi,
    menuItems,
    offers,
    focusAlerts,
  };
}
