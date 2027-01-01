import React, { useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import type { ComputedBusinessOS } from '../../types/business';
import { currencySymbol, formatMoney, formatPayback, formatPct } from '../../utils/format';

interface ReportsPageProps {
  computed: ComputedBusinessOS;
  baseComputed: ComputedBusinessOS;
  simulationActive: boolean;
  onSelectItem: (id: string) => void;
  onExportFullCsv: () => void;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  computed,
  baseComputed,
  simulationActive,
  onSelectItem,
  onExportFullCsv,
}) => {
  const [tab, setTab] = useState<'pnl' | 'sheet' | 'roi'>('pnl');
  const currency = computed.profile.currency;
  const sym = currencySymbol(currency);

  const pnlRows = [
    { label: 'Gross Sales', base: baseComputed.grossSalesMonthly, live: computed.grossSalesMonthly, bold: false, invert: false },
    { label: 'Less: Delivery Platform Commissions', base: -baseComputed.deliveryFeesMonthly, live: -computed.deliveryFeesMonthly, bold: false, invert: true },
    { label: 'Net Sales', base: baseComputed.netSalesMonthly, live: computed.netSalesMonthly, bold: true, invert: false },
    { label: 'Less: Raw Food Cost (COGS)', base: -baseComputed.totalFoodCostMonthly, live: -computed.totalFoodCostMonthly, bold: false, invert: true },
    { label: 'Less: Packing Cost', base: -baseComputed.totalPackingCostMonthly, live: -computed.totalPackingCostMonthly, bold: false, invert: true },
    { label: 'Less: Kitchen Waste Reserve', base: -baseComputed.totalWasteCostMonthly, live: -computed.totalWasteCostMonthly, bold: false, invert: true },
    {
      label: 'Gross Profit',
      base: baseComputed.netSalesMonthly - baseComputed.totalFoodCostMonthly - baseComputed.totalPackingCostMonthly - baseComputed.totalWasteCostMonthly,
      live: computed.netSalesMonthly - computed.totalFoodCostMonthly - computed.totalPackingCostMonthly - computed.totalWasteCostMonthly,
      bold: true,
      invert: false,
    },
    { label: 'Less: Total Manpower / Payroll', base: -baseComputed.totalManpowerMonthly, live: -computed.totalManpowerMonthly, bold: false, invert: true },
    { label: 'Less: Fixed Overhead (Rent, EB, Gas, Admin)', base: -baseComputed.totalFixedOverheadMonthly, live: -computed.totalFixedOverheadMonthly, bold: false, invert: true },
    { label: 'Less: Variable Marketing / % Expenses', base: -baseComputed.totalVariableExpensesMonthly, live: -computed.totalVariableExpensesMonthly, bold: false, invert: true },
    { label: 'EBITDA', base: baseComputed.ebitdaMonthly, live: computed.ebitdaMonthly, bold: true, invert: false },
    { label: 'Less: Depreciation & Amortization', base: -baseComputed.depreciationMonthly, live: -computed.depreciationMonthly, bold: false, invert: true },
    { label: 'Less: Loan Interest', base: -baseComputed.loanInterestMonthly, live: -computed.loanInterestMonthly, bold: false, invert: true },
    { label: `Less: Income Tax (${computed.profile.taxRatePct}%)`, base: -baseComputed.taxMonthly, live: -computed.taxMonthly, bold: false, invert: true },
    { label: 'Net Profit (Bottom Line)', base: baseComputed.netProfitMonthly, live: computed.netProfitMonthly, bold: true, invert: false, highlight: true },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1360px] mx-auto px-5 py-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-neutral-500">
              PAGE 10 · MASTER P&amp;L, FULL COSTING SHEET &amp; ROI
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
              Penny-by-Penny Profit Statement &amp; Complete Spreadsheet
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-lg bg-neutral-200/70 dark:bg-[#1C222C] text-xs font-medium">
              {([
                { id: 'pnl', label: 'Penny P&L' },
                { id: 'sheet', label: 'Full Item Sheet' },
                { id: 'roi', label: 'ROI & Break-Even' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1 rounded-md transition-colors ${
                    tab === t.id
                      ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onExportFullCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Tab 1: Penny P&L */}
        {tab === 'pnl' && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-semibold uppercase text-neutral-500">
                    <th className="text-left px-4 py-2.5">P&amp;L Line Item</th>
                    <th className="text-right px-3 py-2.5">Base / mo</th>
                    <th className="text-right px-3 py-2.5">Live / mo</th>
                    <th className="text-right px-3 py-2.5">Difference</th>
                    <th className="text-right px-3 py-2.5">Annual</th>
                    <th className="text-right px-3 py-2.5">% of Net Sales</th>
                    <th className="text-right px-4 py-2.5">Per {sym}1.00</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530] font-mono tabular-nums">
                  {pnlRows.map((row) => {
                    const diff = row.live - row.base;
                    const pct = computed.netSalesMonthly > 0 ? (row.live / computed.netSalesMonthly) * 100 : 0;
                    const goodDiff = row.invert ? diff < 0 : diff > 0;
                    return (
                      <tr
                        key={row.label}
                        className={
                          row.highlight
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                            : row.bold
                              ? 'bg-neutral-50/70 dark:bg-white/[0.02]'
                              : 'hover:bg-neutral-50/50 dark:hover:bg-white/[0.02]'
                        }
                      >
                        <td className={`font-sans px-4 py-2.5 ${row.bold ? 'font-bold text-neutral-900 dark:text-white' : 'text-neutral-600 dark:text-neutral-300'}`}>
                          {row.label}
                        </td>
                        <td className="text-right px-3 py-2.5 text-neutral-500">
                          {formatMoney(row.base, { currency })}
                        </td>
                        <td className={`text-right px-3 py-2.5 ${row.bold ? 'font-bold text-neutral-900 dark:text-white' : 'text-neutral-800 dark:text-neutral-200'}`}>
                          {formatMoney(row.live, { currency })}
                        </td>
                        <td className="text-right px-3 py-2.5">
                          {simulationActive && Math.abs(diff) >= 0.01 ? (
                            <span className={goodDiff ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-red-600 dark:text-red-400 font-semibold'}>
                              {formatMoney(diff, { currency, signed: true })}
                            </span>
                          ) : (
                            <span className="text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="text-right px-3 py-2.5 text-neutral-500">
                          {formatMoney(row.live * 12, { currency, compact: true })}
                        </td>
                        <td className="text-right px-3 py-2.5 text-neutral-500">
                          {Math.abs(pct).toFixed(1)}%
                        </td>
                        <td className="text-right px-4 py-2.5 text-neutral-500">
                          {pct.toFixed(1)}¢
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 2: Complete End-to-End Item Sheet */}
        {tab === 'sheet' && (
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-semibold uppercase text-neutral-500 whitespace-nowrap">
                    <th className="text-left px-3 py-2.5">Item</th>
                    <th className="text-left px-2 py-2.5">Sub-Menu</th>
                    <th className="text-right px-2 py-2.5">Yield</th>
                    <th className="text-right px-2 py-2.5">Food Cost</th>
                    <th className="text-right px-2 py-2.5">Packing</th>
                    <th className="text-right px-2 py-2.5">Labor</th>
                    <th className="text-right px-2 py-2.5">Overhead</th>
                    <th className="text-right px-2 py-2.5">Full Cost</th>
                    <th className="text-right px-2 py-2.5">Prep</th>
                    <th className="text-right px-2 py-2.5">Shelf</th>
                    <th className="text-right px-2 py-2.5">30% Price</th>
                    <th className="text-right px-2 py-2.5">Sell Price</th>
                    <th className="text-right px-2 py-2.5">Net %</th>
                    <th className="text-right px-3 py-2.5">Profit/mo</th>
                    <th className="px-2 py-2.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530] font-mono tabular-nums">
                  {computed.items.map((ci) => (
                    <tr key={ci.item.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                      <td className="font-sans font-semibold px-3 py-2 text-neutral-900 dark:text-white whitespace-nowrap">
                        {ci.item.name}
                      </td>
                      <td className="font-sans px-2 py-2 text-neutral-500 whitespace-nowrap">
                        {ci.subMenuName}
                      </td>
                      <td className="text-right px-2 py-2">{ci.sellablePlatesPerBatch}</td>
                      <td className="text-right px-2 py-2 text-amber-700 dark:text-amber-400">
                        {formatMoney(ci.foodMakingCostPerItem, { currency })}
                      </td>
                      <td className="text-right px-2 py-2">
                        {formatMoney(ci.packingCostPerItem, { currency })}
                      </td>
                      <td className="text-right px-2 py-2">
                        {formatMoney(ci.laborCostPerItem, { currency })}
                      </td>
                      <td className="text-right px-2 py-2">
                        {formatMoney(ci.overheadCostPerItem, { currency })}
                      </td>
                      <td className="text-right px-2 py-2 font-bold text-neutral-900 dark:text-white">
                        {formatMoney(ci.fullMakingCostPerItem, { currency })}
                      </td>
                      <td className="text-right px-2 py-2 text-neutral-500">
                        {ci.item.prepTimeBatchMins}m
                      </td>
                      <td className="text-right px-2 py-2 text-neutral-500">
                        {ci.item.shelfLifeHours}h
                      </td>
                      <td className="text-right px-2 py-2 text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatMoney(Math.ceil(ci.suggestedPrice30Margin), { currency })}
                      </td>
                      <td className="text-right px-2 py-2 font-bold">
                        {formatMoney(ci.item.sellingPrice, { currency })}
                      </td>
                      <td className={`text-right px-2 py-2 font-bold ${ci.actualMarginPct >= 30 ? 'text-emerald-700 dark:text-emerald-400' : ci.actualMarginPct >= 15 ? 'text-amber-600' : 'text-red-600'}`}>
                        {ci.actualMarginPct.toFixed(0)}%
                      </td>
                      <td className={`text-right px-3 py-2 font-bold ${ci.monthlyProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
                        {formatMoney(ci.monthlyProfit, { currency, compact: true })}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button type="button" onClick={() => onSelectItem(ci.item.id)} className="p-1 text-neutral-400 hover:text-blue-600">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 3: ROI & Break-Even */}
        {tab === 'roi' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
              <div className="text-xs text-neutral-500">Initial Capital Invested</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white mt-1">
                {formatMoney(computed.profile.initialInvestment, { currency })}
              </div>
            </div>
            <div className="p-5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
              <div className="text-xs text-neutral-500">Annual Net Profit</div>
              <div className={`font-mono text-2xl font-bold tabular-nums mt-1 ${computed.annualProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
                {formatMoney(computed.annualProfit, { currency })}
              </div>
            </div>
            <div className="p-5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
              <div className="text-xs text-neutral-500">Annual ROI %</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {formatPct(computed.annualRoiPct)}
              </div>
              <div className="text-[11px] text-neutral-500 mt-1">Payback: {formatPayback(computed.paybackMonths)}</div>
            </div>
            <div className="p-5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
              <div className="text-xs text-neutral-500">Break-Even Point</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white mt-1">
                {formatMoney(computed.breakEvenMonthlySales, { currency, compact: true })}/mo
              </div>
              <div className="text-[11px] text-neutral-500 mt-1">
                {Math.ceil(computed.breakEvenDailyOrders)} orders / day needed
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
