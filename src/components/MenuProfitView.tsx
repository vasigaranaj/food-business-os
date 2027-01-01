import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, ExternalLink, Trash2 } from 'lucide-react';
import type { EvaluationResult, FlowNode, IngredientItem, NodeData } from '../types/flow';
import { formatMoney, formatPct, uid } from '../utils/format';

interface MenuProfitViewProps {
  evaluation: EvaluationResult;
  nodes: FlowNode[];
  currency: string;
  onUpdateNodeData: (id: string, dataPatch: Partial<NodeData>) => void;
  onAddMenuItem: () => void;
  onInspectNodeOnCanvas: (id: string) => void;
}

const QUADRANT_ADVICE: Record<'Star' | 'Plowhorse' | 'Puzzle' | 'Dog', string> = {
  Star: 'High margin & high volume — protect quality and feature prominently.',
  Plowhorse: 'Popular but lower margin — try a +$0.75–$1.50 price lift or trim portion cost.',
  Puzzle: 'High margin but lower volume — promote in combos, menu placement, or upsells.',
  Dog: 'Lower margin & lower volume — rework recipe, reprice, or simplify off menu.',
};

const QUADRANT_COLORS: Record<'Star' | 'Plowhorse' | 'Puzzle' | 'Dog', string> = {
  Star: '#16A34A',
  Plowhorse: '#D97706',
  Puzzle: '#2563EB',
  Dog: '#DC2626',
};

export const MenuProfitView: React.FC<MenuProfitViewProps> = ({
  evaluation,
  nodes,
  currency,
  onUpdateNodeData,
  onAddMenuItem,
  onInspectNodeOnCanvas,
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [filterQuad, setFilterQuad] = useState<'All' | 'Star' | 'Plowhorse' | 'Puzzle' | 'Dog'>('All');

  const items = evaluation.menuItems;
  const visibleItems =
    filterQuad === 'All' ? items : items.filter((item) => item.quadrant === filterQuad);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalRev = items.reduce((s, m) => s + m.monthlyRevenue, 0);
  const totalCogs = items.reduce((s, m) => s + m.monthlyCogs, 0);
  const totalProfit = items.reduce((s, m) => s + m.monthlyProfit, 0);
  const avgFoodPct = totalRev > 0 ? (totalCogs / totalRev) * 100 : 0;

  // Scatter plot bounds
  const svgW = 640;
  const svgH = 290;
  const pad = { top: 24, right: 28, bottom: 42, left: 56 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const maxQty = Math.max(100, ...items.map((i) => i.monthlyQty)) * 1.15;
  const maxUnitProfit = Math.max(5, ...items.map((i) => i.unitProfit)) * 1.18;
  const avgQty = items.length > 0 ? items.reduce((s, i) => s + i.monthlyQty, 0) / items.length : maxQty / 2;
  const avgProfit = items.length > 0 ? items.reduce((s, i) => s + i.unitProfit, 0) / items.length : maxUnitProfit / 2;

  const toX = (qty: number) => pad.left + (qty / maxQty) * plotW;
  const toY = (profit: number) => pad.top + plotH - (Math.max(0, profit) / maxUnitProfit) * plotH;

  const updateIngredient = (nodeId: string, ingId: string, patch: Partial<IngredientItem>) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const next = (node.data.ingredients ?? []).map((i) => (i.id === ingId ? { ...i, ...patch } : i));
    onUpdateNodeData(nodeId, { ingredients: next });
  };

  const addIngredient = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const next = [
      ...(node.data.ingredients ?? []),
      { id: uid('ing'), name: 'New ingredient', cost: 0.45, unit: '1 unit' },
    ];
    onUpdateNodeData(nodeId, { ingredients: next });
  };

  const removeIngredient = (nodeId: string, ingId: string) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    onUpdateNodeData(nodeId, {
      ingredients: (node.data.ingredients ?? []).filter((i) => i.id !== ingId),
    });
  };

  if (items.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-[#F3F4F6] dark:bg-[#0E1116]">
        <div className="max-w-md text-center p-8 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            No menu items yet
          </h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
            Add Menu Item nodes to compare exact recipe costs, unit margins, and see which dishes drive or drain your profits.
          </p>
          <button
            type="button"
            onClick={onAddMenuItem}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add First Menu Item
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#F3F4F6] dark:bg-[#0E1116]">
      <div className="max-w-[1260px] mx-auto px-6 py-6 space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Menu Profitability & Recipe Matrix
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Click any dish to edit ingredient costs to the penny — changes sync immediately with your node graph.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddMenuItem}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Menu Item
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Menu Revenue', value: formatMoney(totalRev, { currency }), sub: `${items.length} dishes tracked` },
            { label: 'Total Recipe COGS', value: formatMoney(totalCogs, { currency }), sub: `${formatPct(avgFoodPct)} avg food cost` },
            { label: 'Total Gross Profit', value: formatMoney(totalProfit, { currency }), sub: `${formatPct(totalRev > 0 ? (totalProfit / totalRev) * 100 : 0)} blended margin` },
            {
              label: 'Top Profit Driver',
              value: items[0]?.name ?? '—',
              sub: items[0] ? `${formatPct(items[0].profitSharePct)} of menu profit` : '',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-4 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]"
            >
              <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {stat.label}
              </div>
              <div className="font-mono text-lg font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 mt-1 truncate">
                {stat.value}
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                {stat.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Menu Engineering Matrix + Quadrant Guide */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Unit Profit vs Monthly Volume
              </h2>
              <div className="flex items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400">
                {(['Star', 'Plowhorse', 'Puzzle', 'Dog'] as const).map((q) => (
                  <span key={q} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: QUADRANT_COLORS[q] }}
                    />
                    {q}
                  </span>
                ))}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto min-w-[460px]">
                {/* Quadrant tint fields */}
                <rect
                  x={pad.left}
                  y={pad.top}
                  width={Math.max(0, toX(avgQty) - pad.left)}
                  height={Math.max(0, toY(avgProfit) - pad.top)}
                  fill="rgba(37, 99, 235, 0.04)"
                />
                <rect
                  x={toX(avgQty)}
                  y={pad.top}
                  width={Math.max(0, pad.left + plotW - toX(avgQty))}
                  height={Math.max(0, toY(avgProfit) - pad.top)}
                  fill="rgba(22, 163, 74, 0.06)"
                />
                <rect
                  x={toX(avgQty)}
                  y={toY(avgProfit)}
                  width={Math.max(0, pad.left + plotW - toX(avgQty))}
                  height={Math.max(0, pad.top + plotH - toY(avgProfit))}
                  fill="rgba(217, 119, 6, 0.05)"
                />
                <rect
                  x={pad.left}
                  y={toY(avgProfit)}
                  width={Math.max(0, toX(avgQty) - pad.left)}
                  height={Math.max(0, pad.top + plotH - toY(avgProfit))}
                  fill="rgba(220, 38, 38, 0.04)"
                />

                {/* Quadrant dividing average lines */}
                <line
                  x1={toX(avgQty)}
                  y1={pad.top}
                  x2={toX(avgQty)}
                  y2={pad.top + plotH}
                  stroke="#9CA3AF"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                <line
                  x1={pad.left}
                  y1={toY(avgProfit)}
                  x2={pad.left + plotW}
                  y2={toY(avgProfit)}
                  stroke="#9CA3AF"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />

                {/* Axes */}
                <line x1={pad.left} y1={pad.top + plotH} x2={pad.left + plotW} y2={pad.top + plotH} stroke="#D1D5DB" strokeWidth={1} />
                <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="#D1D5DB" strokeWidth={1} />

                {/* Quadrant labels */}
                <text x={pad.left + 8} y={pad.top + 14} className="fill-blue-600/80 dark:fill-blue-400 text-[10px] font-medium">Puzzles</text>
                <text x={pad.left + plotW - 34} y={pad.top + 14} className="fill-emerald-700/80 dark:fill-emerald-400 text-[10px] font-medium">Stars</text>
                <text x={pad.left + 8} y={pad.top + plotH - 8} className="fill-red-600/80 dark:fill-red-400 text-[10px] font-medium">Dogs</text>
                <text x={pad.left + plotW - 60} y={pad.top + plotH - 8} className="fill-amber-700/80 dark:fill-amber-400 text-[10px] font-medium">Plowhorses</text>

                {/* Axis Titles */}
                <text x={pad.left + plotW / 2} y={svgH - 8} textAnchor="middle" className="fill-neutral-500 text-[11px]">
                  Monthly Quantity Sold (units)
                </text>
                <text
                  x={15}
                  y={pad.top + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 15 ${pad.top + plotH / 2})`}
                  className="fill-neutral-500 text-[11px]"
                >
                  Unit Profit ({currency})
                </text>

                {/* Bubbles */}
                {items.map((item) => {
                  const cx = toX(item.monthlyQty);
                  const cy = toY(item.unitProfit);
                  const r = Math.max(8, Math.min(22, Math.sqrt(Math.max(10, item.profitSharePct)) * 3));
                  const fill = QUADRANT_COLORS[item.quadrant];
                  return (
                    <g
                      key={item.nodeId}
                      className="cursor-pointer"
                      onClick={() => onInspectNodeOnCanvas(item.nodeId)}
                    >
                      <circle cx={cx} cy={cy} r={r} fill={fill} fillOpacity={0.2} stroke={fill} strokeWidth={2} />
                      <circle cx={cx} cy={cy} r={3.5} fill={fill} />
                      <text
                        x={cx}
                        y={cy - r - 5}
                        textAnchor="middle"
                        className="fill-neutral-800 dark:fill-neutral-100 text-[11px] font-medium"
                      >
                        {item.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Quadrant Action Guide */}
          <div className="p-5 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Action Playbook
            </h2>
            {(['Star', 'Plowhorse', 'Puzzle', 'Dog'] as const).map((q) => {
              const count = items.filter((i) => i.quadrant === q).length;
              return (
                <div key={q} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-100 inline-flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: QUADRANT_COLORS[q] }}
                      />
                      {q}s
                    </span>
                    <span className="font-mono text-[11px] text-neutral-500">{count} items</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                    {QUADRANT_ADVICE[q]}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Filter Bar + Complete Table */}
        <div className="rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-[#242A35] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Penny-by-Penny Dish Breakdown
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-[#1D222D]">
              {(['All', 'Star', 'Plowhorse', 'Puzzle', 'Dog'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setFilterQuad(q)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    filterQuad === q
                      ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-100 dark:border-[#242A35] text-neutral-500 dark:text-neutral-400 text-[11px]">
                  <th className="text-left font-medium px-4 py-2.5">Menu Item</th>
                  <th className="text-left font-medium px-3 py-2.5">Class</th>
                  <th className="text-right font-medium px-3 py-2.5">Sell Price</th>
                  <th className="text-right font-medium px-3 py-2.5">Food Cost</th>
                  <th className="text-right font-medium px-3 py-2.5">Food %</th>
                  <th className="text-right font-medium px-3 py-2.5">Profit / ea</th>
                  <th className="text-right font-medium px-3 py-2.5">Monthly Qty</th>
                  <th className="text-right font-medium px-3 py-2.5">Monthly Profit</th>
                  <th className="text-right font-medium px-4 py-2.5">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#222833]">
                {visibleItems.map((item) => {
                  const isExp = expandedIds.has(item.nodeId);
                  const srcNode = nodes.find((n) => n.id === item.nodeId);
                  const isPortionPlate = srcNode?.type === 'portion_plate';
                  return (
                    <React.Fragment key={item.nodeId}>
                      <tr className="hover:bg-neutral-50/80 dark:hover:bg-[#1B202A] transition-colors">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleExpand(item.nodeId)}
                              className="p-0.5 text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100"
                              aria-label={`Toggle ingredients for ${item.name}`}
                            >
                              {isExp ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                {item.category} · {isPortionPlate ? 'Batch-linked plate' : `${item.ingredients.length} ingredients`}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onInspectNodeOnCanvas(item.nodeId)}
                              title="Locate on canvas"
                              className="ml-1 text-neutral-400 hover:text-blue-600"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-neutral-700 dark:text-neutral-300 font-medium">
                          {item.quadrant}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            step="0.5"
                            value={item.sellPrice}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              onUpdateNodeData(
                                item.nodeId,
                                isPortionPlate ? { plateSellPrice: val } : { sellPrice: val }
                              );
                            }}
                            className="w-[74px] px-1.5 py-1 text-right font-mono tabular-nums rounded border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 focus:border-blue-500 bg-transparent focus:bg-white dark:focus:bg-[#141820] text-neutral-900 dark:text-neutral-100"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {formatMoney(item.unitCost, { currency })}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                          {formatPct(item.foodCostPct)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                          {formatMoney(item.unitProfit, { currency })}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            step="10"
                            value={item.monthlyQty}
                            onChange={(e) => {
                              const val = Math.max(0, Math.round(parseFloat(e.target.value) || 0));
                              if (isPortionPlate) {
                                const days = srcNode?.data.daysPerMonthPlate ?? 30;
                                onUpdateNodeData(item.nodeId, { dailyPlates: Math.round((val / days) * 10) / 10 });
                              } else {
                                onUpdateNodeData(item.nodeId, { monthlyQty: val });
                              }
                            }}
                            className="w-[74px] px-1.5 py-1 text-right font-mono tabular-nums rounded border border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 focus:border-blue-500 bg-transparent focus:bg-white dark:focus:bg-[#141820] text-neutral-900 dark:text-neutral-100"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                          {formatMoney(item.monthlyProfit, { currency })}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                          {formatPct(item.profitSharePct)}
                        </td>
                      </tr>

                      {isExp && (
                        <tr className="bg-neutral-50/70 dark:bg-[#12161D]">
                          <td colSpan={9} className="px-10 py-3.5">
                            {isPortionPlate ? (
                              <div className="max-w-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                                    Connected Batch Breakdown (exact cost per plate)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onInspectNodeOnCanvas(item.nodeId)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    Edit Batch & Ingredients on Canvas <ExternalLink className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="divide-y divide-neutral-200/70 dark:divide-[#242A35] text-xs font-mono tabular-nums">
                                  {item.ingredients.map((ing) => (
                                    <div key={ing.id} className="flex items-center justify-between py-1.5">
                                      <span className="font-sans text-neutral-700 dark:text-neutral-300">
                                        {ing.name} <span className="text-neutral-400">({ing.unit})</span>
                                      </span>
                                      <span className="font-medium text-neutral-900 dark:text-neutral-100">
                                        {formatMoney(ing.cost, { currency })}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <div className="max-w-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                                    Recipe Ingredients (exact penny cost per serving)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => addIngredient(item.nodeId)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    <Plus className="w-3 h-3" /> Add Ingredient
                                  </button>
                                </div>
                                <div className="space-y-1.5">
                                  {item.ingredients.map((ing) => (
                                    <div key={ing.id} className="flex items-center gap-2">
                                      <input
                                        type="text"
                                        value={ing.name}
                                        onChange={(e) =>
                                          updateIngredient(item.nodeId, ing.id, { name: e.target.value })
                                        }
                                        className="flex-1 px-2 py-1 text-xs rounded border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#171B22] text-neutral-900 dark:text-neutral-100"
                                      />
                                      <input
                                        type="text"
                                        value={ing.unit}
                                        onChange={(e) =>
                                          updateIngredient(item.nodeId, ing.id, { unit: e.target.value })
                                        }
                                        className="w-[82px] px-2 py-1 text-xs font-mono rounded border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#171B22] text-neutral-600 dark:text-neutral-300"
                                      />
                                      <input
                                        type="number"
                                        step="0.01"
                                        value={ing.cost}
                                        onChange={(e) =>
                                          updateIngredient(item.nodeId, ing.id, {
                                            cost: parseFloat(e.target.value) || 0,
                                          })
                                        }
                                        className="w-[84px] px-2 py-1 text-xs font-mono tabular-nums text-right rounded border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#171B22] text-neutral-900 dark:text-neutral-100"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeIngredient(item.nodeId, ing.id)}
                                        className="p-1 text-neutral-400 hover:text-red-600"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
