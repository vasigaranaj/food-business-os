import React from 'react';
import { Download, AlertTriangle, CheckCircle2, TrendingUp } from 'lucide-react';
import type { EvaluationResult } from '../types/flow';
import { EXPENSE_CATEGORY_LABELS } from '../engine/nodeDefs';
import {
  currencySymbol,
  formatCents,
  formatMoney,
  formatPayback,
  formatPct,
} from '../utils/format';

interface PennyPnlViewProps {
  evaluation: EvaluationResult;
  currency: string;
  onExportCsv: () => void;
  onInspectNodeOnCanvas: (id: string) => void;
}

export const PennyPnlView: React.FC<PennyPnlViewProps> = ({
  evaluation,
  currency,
  onExportCsv,
  onInspectNodeOnCanvas,
}) => {
  const hub = evaluation.primaryHub;
  const roi = evaluation.primaryRoi;

  if (!hub) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-[#F3F4F6] dark:bg-[#0E1116]">
        <div className="max-w-md text-center p-8 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            No Business Hub connected
          </h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
            Add a Business Hub node on the Canvas and wire your revenue, food cost, and expenses into it to generate your penny-by-penny P&L statement.
          </p>
        </div>
      </div>
    );
  }

  const perDollar = (amt: number) => (hub.netRevenue > 0 ? amt / hub.netRevenue : 0);
  const pct = (amt: number) => (hub.netRevenue > 0 ? (amt / hub.netRevenue) * 100 : 0);

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#F3F4F6] dark:bg-[#0E1116]">
      <div className="max-w-[1260px] mx-auto px-6 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              {hub.hubTitle} — Penny-by-Penny P&L
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Full restaurant income statement from Gross Sales down to EBITDA, Net Profit, ROI, and break-even covers.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Penny CSV
          </button>
        </div>

        {/* Unit Economics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Net Revenue', value: formatMoney(hub.netRevenue, { currency }), sub: `${hub.monthlyOrders.toLocaleString()} orders` },
            { label: 'Prime Cost %', value: formatPct(hub.primeCostPct), sub: 'Food + Labor (target ≤60%)' },
            { label: 'EBITDA', value: formatMoney(hub.ebitda, { currency }), sub: `${formatPct(hub.ebitdaMarginPct)} margin` },
            { label: 'Net Profit', value: formatMoney(hub.netProfit, { currency }), sub: `${formatPct(hub.netMarginPct)} margin` },
            { label: 'Break-Even / Day', value: `${hub.breakEvenDailyCovers} covers`, sub: `${formatMoney(hub.breakEvenMonthlyRevenue, { currency, compact: true })}/mo` },
            { label: 'Annual ROI', value: roi ? formatPct(roi.annualRoiPct) : '—', sub: roi ? `Payback ${formatPayback(roi.paybackMonths)}` : 'Add ROI node' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3.5 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D]"
            >
              <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {stat.label}
              </div>
              <div className="font-mono text-base font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 mt-1 truncate">
                {stat.value}
              </div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                {stat.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Full Income Statement Table */}
        <div className="rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-[#242A35] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Complete Income Statement
            </h2>
            <span className="text-[11px] font-mono text-neutral-400">
              Avg Check: {formatMoney(hub.avgTicket, { currency })} · {hub.daysPerMonth} days/mo
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-100 dark:border-[#242A35] text-neutral-500 dark:text-neutral-400 text-[11px]">
                  <th className="text-left font-medium px-5 py-2.5">Line Item</th>
                  <th className="text-right font-medium px-4 py-2.5">Monthly ({currencySymbol(currency)})</th>
                  <th className="text-right font-medium px-4 py-2.5">Annual ({currencySymbol(currency)})</th>
                  <th className="text-right font-medium px-4 py-2.5">% of Sales</th>
                  <th className="text-right font-medium px-5 py-2.5">Per {currencySymbol(currency)}1.00</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#222833] font-mono tabular-nums">
                {/* Revenue */}
                <tr className="bg-neutral-50/70 dark:bg-[#1B202A] font-semibold">
                  <td className="px-5 py-2.5 font-sans text-neutral-900 dark:text-neutral-100">Gross Revenue</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(hub.grossRevenue, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(hub.grossRevenue * 12, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatPct(pct(hub.grossRevenue))}</td>
                  <td className="px-5 py-2.5 text-right">{formatCents(perDollar(hub.grossRevenue))}</td>
                </tr>
                {hub.revenueBreakdown.map((r, i) => (
                  <tr key={`rev-${i}`} className="text-neutral-600 dark:text-neutral-400">
                    <td className="pl-10 pr-4 py-2 font-sans">{r.name}</td>
                    <td className="px-4 py-2 text-right">{formatMoney(r.amount, { currency })}</td>
                    <td className="px-4 py-2 text-right">{formatMoney(r.amount * 12, { currency })}</td>
                    <td className="px-4 py-2 text-right">{formatPct(pct(r.amount))}</td>
                    <td className="px-5 py-2 text-right">{formatCents(perDollar(r.amount))}</td>
                  </tr>
                ))}

                {/* Offers / Discounts */}
                {hub.discountTotal > 0 && (
                  <tr className="text-violet-700 dark:text-violet-400">
                    <td className="px-5 py-2.5 font-sans font-medium">Less: Offers & Discounts</td>
                    <td className="px-4 py-2.5 text-right">−{formatMoney(hub.discountTotal, { currency })}</td>
                    <td className="px-4 py-2.5 text-right">−{formatMoney(hub.discountTotal * 12, { currency })}</td>
                    <td className="px-4 py-2.5 text-right">−{formatPct(pct(hub.discountTotal))}</td>
                    <td className="px-5 py-2.5 text-right">−{formatCents(perDollar(hub.discountTotal))}</td>
                  </tr>
                )}

                {/* Net Revenue */}
                <tr className="bg-blue-50/40 dark:bg-blue-950/20 font-semibold text-neutral-900 dark:text-neutral-100">
                  <td className="px-5 py-2.5 font-sans">Net Revenue</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(hub.netRevenue, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(hub.netRevenue * 12, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">100.0%</td>
                  <td className="px-5 py-2.5 text-right">100.0¢</td>
                </tr>

                {/* COGS */}
                <tr className="text-amber-700 dark:text-amber-400 font-semibold">
                  <td className="px-5 py-2.5 font-sans">Cost of Goods Sold (Food & Packaging)</td>
                  <td className="px-4 py-2.5 text-right">−{formatMoney(hub.cogsTotal, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">−{formatMoney(hub.cogsTotal * 12, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatPct(hub.foodCostPct)}</td>
                  <td className="px-5 py-2.5 text-right">{formatCents(perDollar(hub.cogsTotal))}</td>
                </tr>

                {/* Gross Profit */}
                <tr className="bg-neutral-50/70 dark:bg-[#1B202A] font-semibold">
                  <td className="px-5 py-2.5 font-sans text-neutral-900 dark:text-neutral-100">Gross Profit</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(hub.grossProfit, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatMoney(hub.grossProfit * 12, { currency })}</td>
                  <td className="px-4 py-2.5 text-right">{formatPct(hub.grossMarginPct)}</td>
                  <td className="px-5 py-2.5 text-right">{formatCents(perDollar(hub.grossProfit))}</td>
                </tr>

                {/* Operating Expenses */}
                {hub.expenseBreakdown.map((exp, i) => (
                  <React.Fragment key={`exp-${i}`}>
                    <tr className="text-neutral-700 dark:text-neutral-200">
                      <td className="px-5 py-2 font-sans">
                        <span className="font-medium">{exp.name}</span>
                        <span className="text-[11px] text-neutral-400 ml-2">
                          {EXPENSE_CATEGORY_LABELS[exp.category]} · {exp.isFixed ? 'Fixed' : 'Variable'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right text-red-600 dark:text-red-400">
                        −{formatMoney(exp.amount, { currency })}
                      </td>
                      <td className="px-4 py-2 text-right text-red-600 dark:text-red-400">
                        −{formatMoney(exp.amount * 12, { currency })}
                      </td>
                      <td className="px-4 py-2 text-right">{formatPct(pct(exp.amount))}</td>
                      <td className="px-5 py-2 text-right">{formatCents(perDollar(exp.amount))}</td>
                    </tr>
                    {exp.subItems.map((sub) => (
                      <tr key={sub.id} className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        <td className="pl-10 pr-4 py-1.5 font-sans">{sub.name}</td>
                        <td className="px-4 py-1.5 text-right">−{formatMoney(sub.amount, { currency })}</td>
                        <td className="px-4 py-1.5 text-right">−{formatMoney(sub.amount * 12, { currency })}</td>
                        <td className="px-4 py-1.5 text-right">{formatPct(pct(sub.amount))}</td>
                        <td className="px-5 py-1.5 text-right">{formatCents(perDollar(sub.amount))}</td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}

                {/* EBITDA */}
                <tr className="bg-emerald-50/40 dark:bg-emerald-950/20 font-semibold text-neutral-900 dark:text-neutral-100">
                  <td className="px-5 py-3 font-sans">EBITDA</td>
                  <td className="px-4 py-3 text-right">{formatMoney(hub.ebitda, { currency })}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(hub.ebitda * 12, { currency })}</td>
                  <td className="px-4 py-3 text-right">{formatPct(hub.ebitdaMarginPct)}</td>
                  <td className="px-5 py-3 text-right">{formatCents(perDollar(hub.ebitda))}</td>
                </tr>

                {/* D&A, Interest, Tax */}
                <tr>
                  <td className="px-5 py-2 font-sans text-neutral-600 dark:text-neutral-400">Less: Depreciation & Amortization</td>
                  <td className="px-4 py-2 text-right">−{formatMoney(hub.depreciation, { currency })}</td>
                  <td className="px-4 py-2 text-right">−{formatMoney(hub.depreciation * 12, { currency })}</td>
                  <td className="px-4 py-2 text-right">{formatPct(pct(hub.depreciation))}</td>
                  <td className="px-5 py-2 text-right">{formatCents(perDollar(hub.depreciation))}</td>
                </tr>
                <tr>
                  <td className="px-5 py-2 font-sans text-neutral-600 dark:text-neutral-400">Less: Interest Expense</td>
                  <td className="px-4 py-2 text-right">−{formatMoney(hub.interest, { currency })}</td>
                  <td className="px-4 py-2 text-right">−{formatMoney(hub.interest * 12, { currency })}</td>
                  <td className="px-4 py-2 text-right">{formatPct(pct(hub.interest))}</td>
                  <td className="px-5 py-2 text-right">{formatCents(perDollar(hub.interest))}</td>
                </tr>
                <tr>
                  <td className="px-5 py-2 font-sans text-neutral-600 dark:text-neutral-400">
                    Less: Income Tax ({hub.taxRate}%)
                  </td>
                  <td className="px-4 py-2 text-right">−{formatMoney(hub.taxAmount, { currency })}</td>
                  <td className="px-4 py-2 text-right">−{formatMoney(hub.taxAmount * 12, { currency })}</td>
                  <td className="px-4 py-2 text-right">{formatPct(pct(hub.taxAmount))}</td>
                  <td className="px-5 py-2 text-right">{formatCents(perDollar(hub.taxAmount))}</td>
                </tr>

                {/* Net Profit */}
                <tr className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold text-[13px]">
                  <td className="px-5 py-3.5 font-sans">Net Profit (Bottom Line)</td>
                  <td className="px-4 py-3.5 text-right">{formatMoney(hub.netProfit, { currency })}</td>
                  <td className="px-4 py-3.5 text-right">{formatMoney(hub.netProfit * 12, { currency })}</td>
                  <td className="px-4 py-3.5 text-right">{formatPct(hub.netMarginPct)}</td>
                  <td className="px-5 py-3.5 text-right">{formatCents(perDollar(hub.netProfit))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Focus Diagnostics */}
        {evaluation.focusAlerts.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Highest-Leverage Profit Opportunities
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {evaluation.focusAlerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => alert.nodeId && onInspectNodeOnCanvas(alert.nodeId)}
                  className="text-left p-4 rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] hover:border-neutral-400 dark:hover:border-neutral-500 transition-colors"
                >
                  <div className="flex items-start gap-2.5">
                    {alert.severity === 'good' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    ) : alert.severity === 'high' ? (
                      <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                    ) : (
                      <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {alert.title}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                        {alert.detail}
                      </p>
                      <div className="text-[11px] font-mono tabular-nums text-neutral-800 dark:text-neutral-200 mt-2">
                        {alert.severity === 'good' ? 'Monthly kept' : 'Monthly impact'}:{' '}
                        {formatMoney(alert.impactPerMonth, { currency })}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
