import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  ExternalLink,
  Download,
} from 'lucide-react';
import type {
  EvaluationResult,
  ExpenseCategory,
  FlowNode,
  NodeData,
  NodeType,
  SimulationState,
} from '../types/flow';
import { EXPENSE_CATEGORY_LABELS } from '../engine/nodeDefs';
import { isSimulationActive } from '../engine/evaluator';
import { currencySymbol, formatMoney, formatPayback, formatPct } from '../utils/format';
import { SimulatorBar } from './SimulatorBar';

interface BusinessSheetViewProps {
  nodes: FlowNode[];
  baseEvaluation: EvaluationResult;
  liveEvaluation: EvaluationResult;
  simulation: SimulationState;
  currency: string;
  compact?: boolean;
  onChangeSimulation: (next: SimulationState) => void;
  onApplySimulationToBase: () => void;
  onUpdateNodeTitle: (id: string, title: string) => void;
  onUpdateNodeData: (id: string, patch: Partial<NodeData>) => void;
  onAddNode: (type: NodeType) => void;
  onDeleteNode: (id: string) => void;
  onInspectNodeOnCanvas: (id: string) => void;
  onExportCsv: () => void;
}

interface SectionState {
  ingredients: boolean;
  prep: boolean;
  plate: boolean;
  sales: boolean;
  expenses: boolean;
  offers: boolean;
  pnl: boolean;
}

function SheetInput({
  value,
  onChange,
  type = 'number',
  step = '1',
  prefix,
  suffix,
  align = 'right',
  widthClass = 'w-20',
  ariaLabel,
}: {
  value: string | number;
  onChange: (raw: string) => void;
  type?: 'text' | 'number';
  step?: string;
  prefix?: string;
  suffix?: string;
  align?: 'left' | 'right';
  widthClass?: string;
  ariaLabel: string;
}) {
  return (
    <span className="inline-flex items-center rounded border border-transparent hover:border-neutral-300 dark:hover:border-[#343E50] focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-[#11151C] px-1.5 py-0.5 bg-neutral-100/60 dark:bg-white/[0.03] transition-colors">
      {prefix && <span className="text-[11px] font-mono text-neutral-400 mr-0.5 select-none">{prefix}</span>}
      <input
        type={type}
        step={type === 'number' ? step : undefined}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        className={`${widthClass} bg-transparent text-xs ${
          type === 'number' ? 'font-mono tabular-nums' : ''
        } ${align === 'right' ? 'text-right' : 'text-left'} text-neutral-900 dark:text-neutral-100 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
      />
      {suffix && <span className="text-[11px] font-mono text-neutral-400 ml-0.5 select-none">{suffix}</span>}
    </span>
  );
}

function DeltaCell({
  delta,
  currency,
  invertGood = false,
  active,
}: {
  delta: number;
  currency: string;
  invertGood?: boolean;
  active: boolean;
}) {
  if (!active || Math.abs(delta) < 0.01) {
    return <span className="text-neutral-400 font-mono text-[11px]">—</span>;
  }
  const good = invertGood ? delta < 0 : delta > 0;
  return (
    <span
      className={`font-mono text-[11px] font-semibold tabular-nums ${
        good ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
      }`}
    >
      {formatMoney(delta, { currency, signed: true })}
    </span>
  );
}

export const BusinessSheetView: React.FC<BusinessSheetViewProps> = ({
  nodes,
  baseEvaluation,
  liveEvaluation,
  simulation,
  currency,
  compact = false,
  onChangeSimulation,
  onApplySimulationToBase,
  onUpdateNodeTitle,
  onUpdateNodeData,
  onAddNode,
  onDeleteNode,
  onInspectNodeOnCanvas,
  onExportCsv,
}) => {
  const sym = currencySymbol(currency);
  const active = isSimulationActive(simulation);

  const [open, setOpen] = useState<SectionState>({
    ingredients: true,
    prep: true,
    plate: true,
    sales: true,
    expenses: true,
    offers: true,
    pnl: true,
  });

  const toggle = (k: keyof SectionState) => setOpen((p) => ({ ...p, [k]: !p[k] }));

  const ingredientNodes = nodes.filter((n) => n.type === 'ingredient');
  const batchNodes = nodes.filter((n) => n.type === 'batch_prep');
  const plateNodes = nodes.filter((n) => n.type === 'portion_plate');
  const menuNodes = nodes.filter((n) => n.type === 'menu_item');
  const revNodes = nodes.filter((n) => n.type === 'revenue');
  const expenseNodes = nodes.filter((n) => n.type === 'expense');
  const offerNodes = nodes.filter((n) => n.type === 'offer');

  const baseHub = baseEvaluation.primaryHub;
  const liveHub = liveEvaluation.primaryHub;
  const liveRoi = liveEvaluation.primaryRoi;
  const baseRoi = baseEvaluation.primaryRoi;

  const totalIngBase = ingredientNodes.reduce((s, n) => s + (n.data.ingredientCost ?? 0), 0);
  const totalIngLive = ingredientNodes.reduce(
    (s, n) => s + (liveEvaluation.nodes[n.id]?.primaryValue ?? n.data.ingredientCost ?? 0),
    0
  );
  const totalIngGrams = ingredientNodes.reduce((s, n) => s + (n.data.weightGrams ?? 0), 0);

  const SectionHeader = ({
    id,
    title,
    color,
    count,
    subtotal,
    actionLabel,
    onAction,
  }: {
    id: keyof SectionState;
    title: string;
    color: string;
    count: number;
    subtotal?: string;
    actionLabel?: string;
    onAction?: () => void;
  }) => (
    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-neutral-50/90 dark:bg-[#191E27] border-b border-neutral-200 dark:border-[#242A35]">
      <button
        type="button"
        onClick={() => toggle(id)}
        className="flex items-center gap-2 text-left min-w-0"
      >
        {open[id] ? (
          <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
        )}
        <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: color }} />
        <span className="text-xs font-bold tracking-wide text-neutral-900 dark:text-neutral-100 truncate">
          {title}
        </span>
        <span className="text-[11px] font-mono text-neutral-400">({count})</span>
      </button>
      <div className="flex items-center gap-3 shrink-0">
        {subtotal && (
          <span className="font-mono text-xs font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
            {subtotal}
          </span>
        )}
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-neutral-200 dark:border-[#2E3747] bg-white dark:bg-[#141820] text-[11px] font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
          >
            <Plus className="w-3 h-3" />
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className={`${compact ? 'p-3 space-y-3' : 'max-w-[1360px] mx-auto px-5 py-5 space-y-4'}`}>
        {/* Header (hidden inside compact canvas drawer) */}
        {!compact && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white">
                End-to-End Business Sheet
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Every raw ingredient, batch yield, plate cost, expense category, offer, and penny-level P&L synced live with your node canvas.
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#171B22] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5"
            >
              <Download className="w-3.5 h-3.5" />
              Export Sheet CSV
            </button>
          </div>
        )}

        {/* Live What-If Simulator Bar */}
        {!compact && (
          <SimulatorBar
            simulation={simulation}
            baseEvaluation={baseEvaluation}
            liveEvaluation={liveEvaluation}
            currency={currency}
            onChange={onChangeSimulation}
            onApplyToBase={onApplySimulationToBase}
            defaultOpen={true}
          />
        )}

        {/* 1. Master P&L & ROI Summary Table (at top so business owners see bottom-line impact immediately) */}
        {liveHub && baseHub && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
            <SectionHeader
              id="pnl"
              title="Master P&L & ROI Summary (Base vs Simulated)"
              color="#059669"
              count={11}
              subtotal={`Net ${formatMoney(liveHub.netProfit, { currency })}/mo`}
            />
            {open.pnl && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      <th className="text-left px-3.5 py-2">Line Item</th>
                      <th className="text-right px-3 py-2">Base / mo</th>
                      <th className="text-right px-3 py-2">Simulated / mo</th>
                      <th className="text-right px-3 py-2">Difference</th>
                      <th className="text-right px-3 py-2">% of Sales</th>
                      <th className="text-right px-3.5 py-2">Per {sym}1.00</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530] font-mono tabular-nums">
                    {[
                      { label: 'Gross Revenue', base: baseHub.grossRevenue, live: liveHub.grossRevenue, bold: false, invert: false },
                      { label: 'Less: Offers & Discounts', base: -baseHub.discountTotal, live: -liveHub.discountTotal, bold: false, invert: true },
                      { label: 'Net Revenue', base: baseHub.netRevenue, live: liveHub.netRevenue, bold: true, invert: false },
                      { label: 'Less: Food Cost (COGS)', base: -baseHub.cogsTotal, live: -liveHub.cogsTotal, bold: false, invert: true },
                      { label: 'Gross Profit', base: baseHub.grossProfit, live: liveHub.grossProfit, bold: true, invert: false },
                      { label: 'Less: Labor & Payroll', base: -baseHub.laborTotal, live: -liveHub.laborTotal, bold: false, invert: true },
                      { label: 'Less: Rent, Utilities, Fees & Ops', base: -(baseHub.operatingExpensesTotal - baseHub.laborTotal), live: -(liveHub.operatingExpensesTotal - liveHub.laborTotal), bold: false, invert: true },
                      { label: 'EBITDA', base: baseHub.ebitda, live: liveHub.ebitda, bold: true, invert: false },
                      { label: 'Less: D&A, Interest & Tax', base: -(baseHub.depreciation + baseHub.interest + baseHub.taxAmount), live: -(liveHub.depreciation + liveHub.interest + liveHub.taxAmount), bold: false, invert: true },
                      { label: 'Net Profit (Bottom Line)', base: baseHub.netProfit, live: liveHub.netProfit, bold: true, invert: false, highlight: true },
                    ].map((row) => {
                      const pct = liveHub.netRevenue > 0 ? (Math.abs(row.live) / liveHub.netRevenue) * 100 : 0;
                      const delta = row.live - row.base;
                      return (
                        <tr
                          key={row.label}
                          className={
                            row.highlight
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/25'
                              : row.bold
                                ? 'bg-neutral-50/50 dark:bg-white/[0.02]'
                                : 'hover:bg-neutral-50 dark:hover:bg-white/[0.02]'
                          }
                        >
                          <td className={`font-sans px-3.5 py-2 ${row.bold ? 'font-semibold text-neutral-900 dark:text-white' : 'text-neutral-600 dark:text-neutral-300'}`}>
                            {row.label}
                          </td>
                          <td className="text-right px-3 py-2 text-neutral-500 dark:text-neutral-400">
                            {formatMoney(row.base, { currency })}
                          </td>
                          <td className={`text-right px-3 py-2 ${row.bold ? 'font-semibold text-neutral-900 dark:text-white' : 'text-neutral-800 dark:text-neutral-200'}`}>
                            {formatMoney(row.live, { currency })}
                          </td>
                          <td className="text-right px-3 py-2">
                            <DeltaCell delta={delta} currency={currency} invertGood={row.invert} active={active} />
                          </td>
                          <td className="text-right px-3 py-2 text-neutral-500 dark:text-neutral-400">
                            {pct.toFixed(1)}%
                          </td>
                          <td className="text-right px-3.5 py-2 text-neutral-500 dark:text-neutral-400">
                            {(row.live / Math.max(1, liveHub.netRevenue) * 100).toFixed(1)}¢
                          </td>
                        </tr>
                      );
                    })}
                    {/* Key Business Ratios Strip */}
                    <tr className="bg-neutral-50 dark:bg-[#191E27] text-[11px]">
                      <td colSpan={6} className="font-sans px-3.5 py-2">
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums">
                          <span>
                            <span className="font-sans text-neutral-500 mr-1">Food %:</span>
                            <strong className={liveHub.foodCostPct > 35 ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-900 dark:text-white'}>
                              {formatPct(liveHub.foodCostPct)}
                            </strong>
                          </span>
                          <span>
                            <span className="font-sans text-neutral-500 mr-1">Prime %:</span>
                            <strong className={liveHub.primeCostPct > 65 ? 'text-red-600 dark:text-red-400' : 'text-neutral-900 dark:text-white'}>
                              {formatPct(liveHub.primeCostPct)}
                            </strong>
                          </span>
                          <span>
                            <span className="font-sans text-neutral-500 mr-1">Break-Even:</span>
                            <strong>{formatMoney(liveHub.breakEvenMonthlyRevenue, { currency, compact: true })}/mo</strong>
                            <span className="text-neutral-500 ml-1">({Math.ceil(liveHub.breakEvenDailyCovers)} covers/day)</span>
                          </span>
                          {liveRoi && (
                            <span>
                              <span className="font-sans text-neutral-500 mr-1">Annual ROI:</span>
                              <strong className="text-emerald-700 dark:text-emerald-400">{formatPct(liveRoi.annualRoiPct)}</strong>
                              {baseRoi && active && (
                                <span className="text-neutral-400 ml-1">(base {formatPct(baseRoi.annualRoiPct)})</span>
                              )}
                              <span className="text-neutral-500 ml-2">Payback: {formatPayback(liveRoi.paybackMonths)}</span>
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 2. Raw Ingredients Sheet */}
        {(ingredientNodes.length > 0 || !compact) && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
            <SectionHeader
              id="ingredients"
              title="Raw Ingredients"
              color="#EAB308"
              count={ingredientNodes.length}
              subtotal={`${formatMoney(totalIngLive, { currency })} · ${Math.round(totalIngGrams).toLocaleString()}g`}
              actionLabel="Add Ingredient"
              onAction={() => onAddNode('ingredient')}
            />
            {open.ingredients && ingredientNodes.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      <th className="text-left px-3.5 py-2">Ingredient</th>
                      <th className="text-left px-2 py-2">Qty Label</th>
                      <th className="text-right px-2 py-2">Weight (g)</th>
                      <th className="text-right px-2 py-2">Trim Waste %</th>
                      <th className="text-right px-2 py-2">Base Cost</th>
                      <th className="text-right px-2 py-2">Simulated</th>
                      <th className="text-right px-2 py-2">Share</th>
                      <th className="text-right px-3.5 py-2 w-16"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                    {ingredientNodes.map((n) => {
                      const liveCost = liveEvaluation.nodes[n.id]?.primaryValue ?? n.data.ingredientCost ?? 0;
                      const share = totalIngLive > 0 ? (liveCost / totalIngLive) * 100 : 0;
                      return (
                        <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.title}
                              onChange={(v) => onUpdateNodeTitle(n.id, v)}
                              align="left"
                              widthClass="w-36"
                              ariaLabel="Ingredient name"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.data.purchaseQtyLabel ?? ''}
                              onChange={(v) => onUpdateNodeData(n.id, { purchaseQtyLabel: v })}
                              align="left"
                              widthClass="w-20"
                              ariaLabel="Purchase quantity label"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.weightGrams ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { weightGrams: Math.max(0, parseFloat(v) || 0) })}
                              suffix="g"
                              step="5"
                              widthClass="w-16"
                              ariaLabel={`${n.title} weight`}
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.wastePct ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { wastePct: Math.max(0, Math.min(90, parseFloat(v) || 0)) })}
                              suffix="%"
                              step="1"
                              widthClass="w-12"
                              ariaLabel={`${n.title} trim waste`}
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.ingredientCost ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { ingredientCost: Math.max(0, parseFloat(v) || 0) })}
                              prefix={sym}
                              step="0.5"
                              widthClass="w-16"
                              ariaLabel={`${n.title} base cost`}
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
                            {formatMoney(liveCost, { currency })}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-neutral-500">
                            {share.toFixed(1)}%
                          </td>
                          <td className="px-3.5 py-1.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onInspectNodeOnCanvas(n.id)}
                                title="Open on Canvas"
                                className="p-1 text-neutral-400 hover:text-blue-600"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteNode(n.id)}
                                title="Delete"
                                className="p-1 text-neutral-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-amber-50/40 dark:bg-amber-950/15 font-mono text-[11px] font-semibold tabular-nums">
                      <td colSpan={2} className="font-sans px-3.5 py-2 text-neutral-700 dark:text-neutral-200">
                        Total Raw Ingredients
                      </td>
                      <td className="text-right px-2 py-2">{Math.round(totalIngGrams).toLocaleString()}g</td>
                      <td />
                      <td className="text-right px-2 py-2">{formatMoney(totalIngBase, { currency })}</td>
                      <td className="text-right px-2 py-2">{formatMoney(totalIngLive, { currency })}</td>
                      <td className="text-right px-2 py-2">100.0%</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 3. Batch Prep Sheet */}
        {batchNodes.length > 0 && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
            <SectionHeader
              id="prep"
              title="Batch & Masala Prep"
              color="#16A34A"
              count={batchNodes.length}
              actionLabel="Add Batch"
              onAction={() => onAddNode('batch_prep')}
            />
            {open.prep && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      <th className="text-left px-3.5 py-2">Batch Name</th>
                      <th className="text-right px-2 py-2">Raw Wt</th>
                      <th className="text-right px-2 py-2">Cooked Yield (g)</th>
                      <th className="text-right px-2 py-2">Shrink %</th>
                      <th className="text-right px-2 py-2">Extra Cost</th>
                      <th className="text-right px-2 py-2">Total Batch Cost</th>
                      <th className="text-right px-2 py-2">Cost / 100g</th>
                      <th className="text-right px-3.5 py-2 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                    {batchNodes.map((n) => {
                      const b = liveEvaluation.nodes[n.id]?.batchComputed;
                      return (
                        <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.title}
                              onChange={(v) => onUpdateNodeTitle(n.id, v)}
                              align="left"
                              widthClass="w-40"
                              ariaLabel="Batch name"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-neutral-500">
                            {b ? `${Math.round(b.rawWeightGrams).toLocaleString()}g` : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={Math.round(n.data.yieldGramsOverride ?? b?.actualYieldGrams ?? 0)}
                              onChange={(v) => {
                                const num = parseFloat(v);
                                onUpdateNodeData(n.id, { yieldGramsOverride: num > 0 ? num : null });
                              }}
                              suffix="g"
                              step="25"
                              widthClass="w-16"
                              ariaLabel="Cooked yield grams"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                            {b && b.rawWeightGrams > 0 ? `${b.shrinkagePct.toFixed(1)}%` : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.batchExtraCost ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { batchExtraCost: Math.max(0, parseFloat(v) || 0) })}
                              prefix={sym}
                              step="1"
                              widthClass="w-14"
                              ariaLabel="Extra batch cost"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold text-neutral-900 dark:text-white">
                            {b ? formatMoney(b.totalBatchCost, { currency }) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                            {b ? formatMoney(b.costPer100g, { currency }) : '—'}
                          </td>
                          <td className="px-3.5 py-1.5 text-right">
                            <button
                              type="button"
                              onClick={() => onInspectNodeOnCanvas(n.id)}
                              className="p-1 text-neutral-400 hover:text-blue-600"
                              title="Open on Canvas"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 4. Portion & Plate Pricing Sheet */}
        {plateNodes.length > 0 && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
            <SectionHeader
              id="plate"
              title="Portioning & Plate Economics"
              color="#7C3AED"
              count={plateNodes.length}
              actionLabel="Add Plate"
              onAction={() => onAddNode('portion_plate')}
            />
            {open.plate && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      <th className="text-left px-3.5 py-2">Plate</th>
                      <th className="text-right px-2 py-2">Target g/pc</th>
                      <th className="text-right px-2 py-2">pcs/batch</th>
                      <th className="text-right px-2 py-2">Cost/pc</th>
                      <th className="text-right px-2 py-2">pcs/plate</th>
                      <th className="text-right px-2 py-2">Plate Cost</th>
                      <th className="text-right px-2 py-2">Sell Price</th>
                      <th className="text-right px-2 py-2">Gross/plate</th>
                      <th className="text-right px-2 py-2">Plates/day</th>
                      <th className="text-right px-2 py-2">Monthly Rev</th>
                      <th className="text-right px-3.5 py-2 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                    {plateNodes.map((n) => {
                      const p = liveEvaluation.nodes[n.id]?.portionComputed;
                      return (
                        <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.title}
                              onChange={(v) => onUpdateNodeTitle(n.id, v)}
                              align="left"
                              widthClass="w-36"
                              ariaLabel="Plate name"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.targetGramsPerPiece ?? 15}
                              onChange={(v) => onUpdateNodeData(n.id, { targetGramsPerPiece: Math.max(1, parseFloat(v) || 1) })}
                              suffix="g"
                              step="0.5"
                              widthClass="w-12"
                              ariaLabel="Target grams per piece"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold">
                            {p ? p.piecesMade : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                            {p ? formatMoney(p.costPerPiece, { currency }) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.piecesPerPlate ?? 6}
                              onChange={(v) => onUpdateNodeData(n.id, { piecesPerPlate: Math.max(1, Math.round(parseFloat(v) || 1)) })}
                              widthClass="w-10"
                              ariaLabel="Pieces per plate"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                            {p ? formatMoney(p.totalCostPerPlate, { currency }) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.plateSellPrice ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { plateSellPrice: Math.max(0, parseFloat(v) || 0) })}
                              prefix={sym}
                              step="1"
                              widthClass="w-14"
                              ariaLabel="Plate sell price"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                            {p ? formatMoney(p.grossProfitPerPlate, { currency }) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.dailyPlates ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { dailyPlates: Math.max(0, parseFloat(v) || 0) })}
                              step="5"
                              widthClass="w-14"
                              ariaLabel="Daily plates sold"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold">
                            {p ? formatMoney(p.monthlyRevenue, { currency }) : '—'}
                          </td>
                          <td className="px-3.5 py-1.5 text-right">
                            <button
                              type="button"
                              onClick={() => onInspectNodeOnCanvas(n.id)}
                              className="p-1 text-neutral-400 hover:text-blue-600"
                              title="Open on Canvas"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 5. Menu Items & Revenue Channels */}
        {(menuNodes.length > 0 || revNodes.length > 0 || !compact) && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
            <SectionHeader
              id="sales"
              title="Menu Items & Revenue Channels"
              color="#2563EB"
              count={menuNodes.length + revNodes.length}
              actionLabel="Add Menu Item"
              onAction={() => onAddNode('menu_item')}
            />
            {open.sales && (menuNodes.length > 0 || revNodes.length > 0) && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      <th className="text-left px-3.5 py-2">Item / Channel</th>
                      <th className="text-left px-2 py-2">Type</th>
                      <th className="text-right px-2 py-2">Base Price / Rev</th>
                      <th className="text-right px-2 py-2">Qty / mo</th>
                      <th className="text-right px-2 py-2">Sim Revenue</th>
                      <th className="text-right px-2 py-2">Sim COGS</th>
                      <th className="text-right px-2 py-2">Sim Margin</th>
                      <th className="text-right px-3.5 py-2 w-16"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                    {menuNodes.map((n) => {
                      const m = liveEvaluation.nodes[n.id]?.menuComputed;
                      return (
                        <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.title}
                              onChange={(v) => onUpdateNodeTitle(n.id, v)}
                              align="left"
                              widthClass="w-36"
                              ariaLabel="Menu item name"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-neutral-500">{m?.quadrant ?? 'Menu'}</td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.sellPrice ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { sellPrice: Math.max(0, parseFloat(v) || 0) })}
                              prefix={sym}
                              step="0.5"
                              widthClass="w-16"
                              ariaLabel="Sell price"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.monthlyQty ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { monthlyQty: Math.max(0, Math.round(parseFloat(v) || 0)) })}
                              step="10"
                              widthClass="w-16"
                              ariaLabel="Monthly quantity"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold">
                            {m ? formatMoney(m.monthlyRevenue, { currency }) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                            {m ? formatMoney(m.monthlyCogs, { currency }) : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {m ? formatPct(m.marginPct) : '—'}
                          </td>
                          <td className="px-3.5 py-1.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => onInspectNodeOnCanvas(n.id)} className="p-1 text-neutral-400 hover:text-blue-600">
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => onDeleteNode(n.id)} className="p-1 text-neutral-400 hover:text-red-600">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {revNodes.map((n) => {
                      const ev = liveEvaluation.nodes[n.id];
                      return (
                        <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.title}
                              onChange={(v) => onUpdateNodeTitle(n.id, v)}
                              align="left"
                              widthClass="w-36"
                              ariaLabel="Revenue channel name"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-neutral-500">Channel</td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.baseRevenue ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { baseRevenue: Math.max(0, parseFloat(v) || 0) })}
                              prefix={sym}
                              step="500"
                              widthClass="w-20"
                              ariaLabel="Base revenue"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right text-neutral-400 font-mono">—</td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold">
                            {formatMoney(ev?.outputs.revenue ?? 0, { currency })}
                          </td>
                          <td className="px-2 py-1.5 text-right text-neutral-400 font-mono">—</td>
                          <td className="px-2 py-1.5 text-right text-neutral-400 font-mono">—</td>
                          <td className="px-3.5 py-1.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => onInspectNodeOnCanvas(n.id)} className="p-1 text-neutral-400 hover:text-blue-600">
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => onDeleteNode(n.id)} className="p-1 text-neutral-400 hover:text-red-600">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 6. Operating Expenses by Category */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
          <SectionHeader
            id="expenses"
            title="Expenses & Consumables by Category"
            color="#DC2626"
            count={expenseNodes.length}
            subtotal={formatMoney(
              expenseNodes.reduce((s, n) => s + (liveEvaluation.nodes[n.id]?.expenseTotal ?? 0), 0),
              { currency }
            )}
            actionLabel="Add Expense"
            onAction={() => onAddNode('expense')}
          />
          {open.expenses && expenseNodes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    <th className="text-left px-3.5 py-2">Expense Block</th>
                    <th className="text-left px-2 py-2">Category</th>
                    <th className="text-left px-2 py-2">Behavior</th>
                    <th className="text-right px-2 py-2">Base Value</th>
                    <th className="text-right px-2 py-2">Simulated / mo</th>
                    <th className="text-right px-2 py-2">Difference</th>
                    <th className="text-right px-3.5 py-2 w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                  {expenseNodes.map((n) => {
                    const baseAmt = baseEvaluation.nodes[n.id]?.expenseTotal ?? 0;
                    const liveAmt = liveEvaluation.nodes[n.id]?.expenseTotal ?? 0;
                    const isVar = n.data.expenseMode === 'percent_of_revenue' || n.data.expenseCategory === 'cogs';
                    return (
                      <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                        <td className="px-3.5 py-1.5">
                          <SheetInput
                            type="text"
                            value={n.title}
                            onChange={(v) => onUpdateNodeTitle(n.id, v)}
                            align="left"
                            widthClass="w-40"
                            ariaLabel="Expense name"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={n.data.expenseCategory ?? 'overhead'}
                            onChange={(e) =>
                              onUpdateNodeData(n.id, { expenseCategory: e.target.value as ExpenseCategory })
                            }
                            className="px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1B212C] text-[11px] text-neutral-800 dark:text-neutral-200"
                          >
                            {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                              <option key={cat} value={cat}>
                                {EXPENSE_CATEGORY_LABELS[cat]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5 text-[11px] text-neutral-500">
                          {isVar ? 'Scales w/ sales' : 'Fixed overhead'}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {n.data.expenseMode === 'percent_of_revenue' ? (
                            <SheetInput
                              value={n.data.expensePercent ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { expensePercent: Math.max(0, parseFloat(v) || 0) })}
                              suffix="%"
                              step="0.5"
                              widthClass="w-14"
                              ariaLabel="Expense percentage"
                            />
                          ) : n.data.useSubItems ? (
                            <span className="font-mono text-xs tabular-nums text-neutral-600 dark:text-neutral-300">
                              {formatMoney(baseAmt, { currency })}
                            </span>
                          ) : (
                            <SheetInput
                              value={n.data.expenseAmount ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { expenseAmount: Math.max(0, parseFloat(v) || 0) })}
                              prefix={sym}
                              step="100"
                              widthClass="w-20"
                              ariaLabel="Expense fixed amount"
                            />
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold text-neutral-900 dark:text-white">
                          {formatMoney(liveAmt, { currency })}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <DeltaCell delta={liveAmt - baseAmt} currency={currency} invertGood active={active} />
                        </td>
                        <td className="px-3.5 py-1.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => onInspectNodeOnCanvas(n.id)} className="p-1 text-neutral-400 hover:text-blue-600">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => onDeleteNode(n.id)} className="p-1 text-neutral-400 hover:text-red-600">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 7. Offers & Promos */}
        {offerNodes.length > 0 && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs">
            <SectionHeader
              id="offers"
              title="Offers & Promotions"
              color="#9333EA"
              count={offerNodes.length}
              actionLabel="Add Offer"
              onAction={() => onAddNode('offer')}
            />
            {open.offers && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      <th className="text-left px-3.5 py-2">Offer</th>
                      <th className="text-right px-2 py-2">Discount</th>
                      <th className="text-right px-2 py-2">Vol Lift %</th>
                      <th className="text-right px-2 py-2">Orders %</th>
                      <th className="text-right px-2 py-2">Break-Even Lift</th>
                      <th className="text-right px-2 py-2">Profit Delta / mo</th>
                      <th className="text-right px-3.5 py-2 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                    {offerNodes.map((n) => {
                      const o = liveEvaluation.nodes[n.id]?.offerComputed;
                      return (
                        <tr key={n.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-1.5">
                            <SheetInput
                              type="text"
                              value={n.title}
                              onChange={(v) => onUpdateNodeTitle(n.id, v)}
                              align="left"
                              widthClass="w-36"
                              ariaLabel="Offer name"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            {n.data.offerType === 'dollar_off' ? (
                              <SheetInput
                                value={n.data.discountDollar ?? 0}
                                onChange={(v) => onUpdateNodeData(n.id, { discountDollar: Math.max(0, parseFloat(v) || 0) })}
                                prefix={sym}
                                widthClass="w-14"
                                ariaLabel="Discount amount"
                              />
                            ) : n.data.offerType === 'bogo' ? (
                              <span className="font-mono text-[11px] text-purple-600 dark:text-purple-400">BOGO (50%)</span>
                            ) : (
                              <SheetInput
                                value={n.data.discountPercent ?? 0}
                                onChange={(v) => onUpdateNodeData(n.id, { discountPercent: Math.max(0, Math.min(90, parseFloat(v) || 0)) })}
                                suffix="%"
                                widthClass="w-12"
                                ariaLabel="Discount percent"
                              />
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.volumeLiftPercent ?? 0}
                              onChange={(v) => onUpdateNodeData(n.id, { volumeLiftPercent: Math.max(0, parseFloat(v) || 0) })}
                              suffix="%"
                              step="5"
                              widthClass="w-12"
                              ariaLabel="Volume lift percent"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <SheetInput
                              value={n.data.applySharePercent ?? 25}
                              onChange={(v) => onUpdateNodeData(n.id, { applySharePercent: Math.max(0, Math.min(100, parseFloat(v) || 0)) })}
                              suffix="%"
                              step="5"
                              widthClass="w-12"
                              ariaLabel="Share of orders using promo"
                            />
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                            {o?.breakEvenLiftPct != null ? `+${o.breakEvenLiftPct.toFixed(1)}%` : 'Unviable'}
                          </td>
                          <td className={`px-2 py-1.5 text-right font-mono tabular-nums font-semibold ${(o?.profitDelta ?? 0) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                            {o ? formatMoney(o.profitDelta, { currency, signed: true }) : '—'}
                          </td>
                          <td className="px-3.5 py-1.5 text-right">
                            <button type="button" onClick={() => onInspectNodeOnCanvas(n.id)} className="p-1 text-neutral-400 hover:text-blue-600">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
