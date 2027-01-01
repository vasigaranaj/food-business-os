import React, { useMemo, useState } from 'react';
import { Plus, ExternalLink, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { EvaluationResult, NodeData, OfferType } from '../types/flow';
import { formatMoney, formatPct, roundPenny } from '../utils/format';

interface OfferLabViewProps {
  evaluation: EvaluationResult;
  currency: string;
  onUpdateNodeData: (id: string, dataPatch: Partial<NodeData>) => void;
  onAddOfferNode: () => void;
  onInspectNodeOnCanvas: (id: string) => void;
}

export const OfferLabView: React.FC<OfferLabViewProps> = ({
  evaluation,
  currency,
  onUpdateNodeData,
  onAddOfferNode,
  onInspectNodeOnCanvas,
}) => {
  const offers = evaluation.offers;
  const [selectedId, setSelectedId] = useState<string | null>(offers[0]?.nodeId ?? null);

  const activeOffer = offers.find((o) => o.nodeId === selectedId) ?? offers[0] ?? null;

  // Build profit curve points across volume lift 0% -> 100%
  const curvePoints = useMemo(() => {
    if (!activeOffer) return [];
    const pts: Array<{ lift: number; delta: number }> = [];
    const promoRate =
      activeOffer.offerType === 'percent_off'
        ? activeOffer.discountPercent / 100
        : activeOffer.offerType === 'dollar_off'
          ? Math.min(0.95, activeOffer.discountDollar / activeOffer.avgOrderValue)
          : 0.5;
    const share = activeOffer.applySharePercent / 100;
    const unitCogs =
      activeOffer.baselineRevenue > 0
        ? (activeOffer.baselineCogs / activeOffer.baselineRevenue) * activeOffer.avgOrderValue
        : activeOffer.avgOrderValue * 0.3;

    for (let lift = 0; lift <= 100; lift += 5) {
      const orders = Math.round(activeOffer.baselineOrders * (1 + lift / 100));
      const promoOrders = Math.round(orders * share);
      const rev = orders * activeOffer.avgOrderValue - promoOrders * activeOffer.avgOrderValue * promoRate;
      const cogs = orders * unitCogs;
      const extraPack = Math.max(0, orders - activeOffer.baselineOrders) * 0.45;
      const profit = rev - cogs - extraPack;
      pts.push({ lift, delta: roundPenny(profit - activeOffer.baselineProfit) });
    }
    return pts;
  }, [activeOffer]);

  if (!activeOffer) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-[#F3F4F6] dark:bg-[#0E1116]">
        <div className="max-w-md text-center p-8 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            Test a discount before you launch it
          </h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
            Add an Offer / Promo node to calculate exact profit delta and the volume lift required to break even.
          </p>
          <button
            type="button"
            onClick={onAddOfferNode}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Promo Simulator
          </button>
        </div>
      </div>
    );
  }

  // SVG chart scaling
  const svgW = 640;
  const svgH = 260;
  const pad = { top: 20, right: 24, bottom: 38, left: 68 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const deltas = curvePoints.map((p) => p.delta);
  const minD = Math.min(-500, ...deltas) * 1.15;
  const maxD = Math.max(500, ...deltas) * 1.15;
  const range = Math.max(100, maxD - minD);

  const toX = (lift: number) => pad.left + (lift / 100) * plotW;
  const toY = (delta: number) => pad.top + ((maxD - delta) / range) * plotH;
  const zeroY = toY(0);

  const linePath = curvePoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.lift)} ${toY(p.delta)}`)
    .join(' ');

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#F3F4F6] dark:bg-[#0E1116]">
      <div className="max-w-[1260px] mx-auto px-6 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Offer & Discount Impact Lab
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              See the exact penny effect of promos, BOGO deals, and discounts — including the exact order lift needed to break even.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {offers.length > 1 && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]">
                {offers.map((o) => (
                  <button
                    key={o.nodeId}
                    type="button"
                    onClick={() => setSelectedId(o.nodeId)}
                    className={`px-2.5 py-1 rounded text-xs font-medium ${
                      activeOffer.nodeId === o.nodeId
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                        : 'text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {o.name}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={onAddOfferNode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Offer
            </button>
          </div>
        </div>

        {/* Verdict Banner */}
        <div
          className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
            activeOffer.profitDelta >= 0
              ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/50'
              : 'bg-red-50/70 dark:bg-red-950/25 border-red-200 dark:border-red-800/50'
          }`}
        >
          <div className="flex items-start gap-3">
            {activeOffer.profitDelta >= 0 ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {activeOffer.profitDelta >= 0
                  ? `${activeOffer.name} generates ${formatMoney(activeOffer.profitDelta, { currency, signed: true })} extra profit per month`
                  : `${activeOffer.name} erodes ${formatMoney(Math.abs(activeOffer.profitDelta), { currency })} of profit per month`}
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-0.5">
                {activeOffer.breakEvenLiftPct !== null
                  ? `At current discount & promo share, you need at least +${activeOffer.breakEvenLiftPct.toFixed(1)}% extra orders to break even (currently modeled at +${activeOffer.volumeLiftPercent}%).`
                  : 'This discount wipes out unit margin on promo orders. Lower the discount or bundle high-margin drinks.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onInspectNodeOnCanvas(activeOffer.nodeId)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-100 hover:underline whitespace-nowrap"
          >
            Open on Canvas <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Controls + Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Interactive Sliders */}
          <div className="p-5 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] space-y-5">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Promo Parameters
            </h2>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-[#1D222D]">
              {(
                [
                  { id: 'percent_off', label: '% Off' },
                  { id: 'dollar_off', label: '$ Off' },
                  { id: 'bogo', label: 'BOGO' },
                ] as Array<{ id: OfferType; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateNodeData(activeOffer.nodeId, { offerType: opt.id })}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    activeOffer.offerType === opt.id
                      ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-500'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {activeOffer.offerType === 'percent_off' && (
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-neutral-600 dark:text-neutral-300">Discount Amount</span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {activeOffer.discountPercent}% off
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={activeOffer.discountPercent}
                  onChange={(e) =>
                    onUpdateNodeData(activeOffer.nodeId, {
                      discountPercent: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-violet-600"
                />
              </div>
            )}

            {activeOffer.offerType === 'dollar_off' && (
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-neutral-600 dark:text-neutral-300">Dollar Discount</span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {formatMoney(activeOffer.discountDollar, { currency })} off
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={Math.max(10, Math.floor(activeOffer.avgOrderValue * 0.7))}
                  step={0.5}
                  value={activeOffer.discountDollar}
                  onChange={(e) =>
                    onUpdateNodeData(activeOffer.nodeId, {
                      discountDollar: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-violet-600"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-neutral-600 dark:text-neutral-300">Expected Order Lift</span>
                <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                  +{activeOffer.volumeLiftPercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={activeOffer.volumeLiftPercent}
                onChange={(e) =>
                  onUpdateNodeData(activeOffer.nodeId, {
                    volumeLiftPercent: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-neutral-600 dark:text-neutral-300">Share of Orders Using Offer</span>
                <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                  {activeOffer.applySharePercent}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={activeOffer.applySharePercent}
                onChange={(e) =>
                  onUpdateNodeData(activeOffer.nodeId, {
                    applySharePercent: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-amber-600"
              />
            </div>
          </div>

          {/* Profit Delta Curve */}
          <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Profit Delta Curve (0% → +100% Order Lift)
              </h2>
              <span className="text-[11px] font-mono text-neutral-500">
                Break-even: {activeOffer.breakEvenLiftPct !== null ? `+${activeOffer.breakEvenLiftPct.toFixed(1)}%` : 'Unviable'}
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto min-w-[460px]">
                {/* Break-even zero line */}
                <line
                  x1={pad.left}
                  y1={zeroY}
                  x2={pad.left + plotW}
                  y2={zeroY}
                  stroke="#9CA3AF"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <text x={pad.left - 8} y={zeroY + 4} textAnchor="end" className="fill-neutral-500 font-mono text-[10px]">
                  {formatMoney(0, { currency }).replace(/\.00$/, '')}
                </text>
                <text x={pad.left - 8} y={pad.top + 4} textAnchor="end" className="fill-neutral-400 font-mono text-[10px]">
                  {formatMoney(maxD, { currency, compact: true, signed: true })}
                </text>
                <text x={pad.left - 8} y={pad.top + plotH} textAnchor="end" className="fill-neutral-400 font-mono text-[10px]">
                  {formatMoney(minD, { currency, compact: true })}
                </text>

                {/* Break-even vertical guide */}
                {activeOffer.breakEvenLiftPct !== null &&
                  activeOffer.breakEvenLiftPct >= 0 &&
                  activeOffer.breakEvenLiftPct <= 100 && (
                    <g>
                      <line
                        x1={toX(activeOffer.breakEvenLiftPct)}
                        y1={pad.top}
                        x2={toX(activeOffer.breakEvenLiftPct)}
                        y2={pad.top + plotH}
                        stroke="#16A34A"
                        strokeDasharray="3 3"
                        strokeWidth={1.2}
                      />
                      <text
                        x={toX(activeOffer.breakEvenLiftPct)}
                        y={pad.top + 11}
                        textAnchor="middle"
                        className="fill-emerald-700 dark:fill-emerald-400 font-mono text-[10px] font-medium"
                      >
                        BE +{activeOffer.breakEvenLiftPct.toFixed(0)}%
                      </text>
                    </g>
                  )}

                {/* Curve line */}
                <path
                  d={linePath}
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Current modeled lift dot */}
                <circle
                  cx={toX(Math.min(100, Math.max(0, activeOffer.volumeLiftPercent)))}
                  cy={toY(activeOffer.profitDelta)}
                  r={6}
                  fill={activeOffer.profitDelta >= 0 ? '#16A34A' : '#DC2626'}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />

                {/* X axis ticks */}
                {[0, 25, 50, 75, 100].map((t) => (
                  <text
                    key={t}
                    x={toX(t)}
                    y={pad.top + plotH + 18}
                    textAnchor="middle"
                    className="fill-neutral-500 font-mono text-[10px]"
                  >
                    +{t}%
                  </text>
                ))}
                <text x={pad.left + plotW / 2} y={svgH - 4} textAnchor="middle" className="fill-neutral-500 text-[11px]">
                  Extra Order Volume Lift (%)
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Before vs After Exact Penny Table */}
        <div className="rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-[#242A35]">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Before vs After Offer Breakdown (to the penny)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-100 dark:border-[#242A35] text-neutral-500 dark:text-neutral-400 text-[11px]">
                  <th className="text-left font-medium px-5 py-2.5">Metric</th>
                  <th className="text-right font-medium px-4 py-2.5">Without Offer</th>
                  <th className="text-right font-medium px-4 py-2.5">With Offer</th>
                  <th className="text-right font-medium px-5 py-2.5">Exact Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#222833] font-mono tabular-nums">
                <tr>
                  <td className="px-5 py-2.5 font-sans text-neutral-700 dark:text-neutral-300">Monthly Orders</td>
                  <td className="px-4 py-2.5 text-right">{activeOffer.baselineOrders.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right">{activeOffer.adjustedOrders.toLocaleString()}</td>
                  <td className="px-5 py-2.5 text-right text-blue-600 dark:text-blue-400">
                    +{(activeOffer.adjustedOrders - activeOffer.baselineOrders).toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-sans text-neutral-700 dark:text-neutral-300">Net Revenue (after discount)</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(activeOffer.baselineRevenue, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(activeOffer.adjustedRevenue, { currency })}</td>
                  <td className="px-5 py-2.5 text-right">
                    {formatMoney(activeOffer.adjustedRevenue - activeOffer.baselineRevenue, { currency, signed: true })}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-sans text-neutral-700 dark:text-neutral-300">Discount Given Away</td>
                  <td className="px-4 py-2.5 text-right">$0.00</td>
                  <td className="px-4 py-2.5 text-right text-violet-600 dark:text-violet-400">
                    −{formatMoney(activeOffer.discountGiven, { currency })}
                  </td>
                  <td className="px-5 py-2.5 text-right text-violet-600 dark:text-violet-400">
                    −{formatMoney(activeOffer.discountGiven, { currency })}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-sans text-neutral-700 dark:text-neutral-300">Food Cost (COGS)</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(activeOffer.baselineCogs, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(activeOffer.adjustedCogs, { currency })}</td>
                  <td className="px-5 py-2.5 text-right text-amber-700 dark:text-amber-400">
                    {formatMoney(activeOffer.adjustedCogs - activeOffer.baselineCogs, { currency, signed: true })}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-sans text-neutral-700 dark:text-neutral-300">Extra Promo Packaging</td>
                  <td className="px-4 py-2.5 text-right">$0.00</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(activeOffer.extraPackagingCost, { currency })}</td>
                  <td className="px-5 py-2.5 text-right">{formatMoney(activeOffer.extraPackagingCost, { currency, signed: true })}</td>
                </tr>
                <tr className="bg-neutral-50/70 dark:bg-[#1B202A] font-semibold">
                  <td className="px-5 py-3 font-sans text-neutral-900 dark:text-neutral-100">Gross Profit Kept</td>
                  <td className="px-4 py-3 text-right">{formatMoney(activeOffer.baselineProfit, { currency })}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(activeOffer.adjustedProfit, { currency })}</td>
                  <td
                    className={`px-5 py-3 text-right ${
                      activeOffer.profitDelta >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatMoney(activeOffer.profitDelta, { currency, signed: true })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="px-5 py-2.5 text-[11px] text-neutral-500 dark:text-neutral-400 border-t border-neutral-100 dark:border-[#242A35]">
            Effective gross margin after discount: <span className="font-mono">{formatPct(activeOffer.effectiveMarginAfterDiscountPct)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
