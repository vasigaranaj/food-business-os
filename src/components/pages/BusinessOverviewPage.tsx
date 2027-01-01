import React from 'react';
import {
  ArrowRight,
  Plus,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  ChevronRight,
  GitBranch,
} from 'lucide-react';
import type { BusinessPageId, BusinessProfile, ComputedBusinessOS } from '../../types/business';
import { formatMoney, formatPayback, formatPct } from '../../utils/format';

interface BusinessOverviewPageProps {
  computed: ComputedBusinessOS;
  onUpdateProfile: (patch: Partial<BusinessProfile>) => void;
  onNavigate: (page: BusinessPageId) => void;
  onSelectItem: (itemId: string) => void;
  onAddNewMenu: () => void;
  onSyncCanvas: () => void;
}

export const BusinessOverviewPage: React.FC<BusinessOverviewPageProps> = ({
  computed,
  onUpdateProfile,
  onNavigate,
  onSelectItem,
  onAddNewMenu,
  onSyncCanvas,
}) => {
  const { profile } = computed;
  const currency = profile.currency;

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1340px] mx-auto px-5 py-5 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
              PAGE 01 · WHOLE BUSINESS ARCHITECTURE
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <input
                type="text"
                value={profile.name}
                aria-label="Business name"
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                className="bg-transparent text-xl font-bold tracking-tight text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 rounded px-1 -mx-1"
              />
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Click any block in the hierarchy below to drill straight into menus, items, ingredients, manpower, overhead, or projections.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSyncCanvas}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#171B22] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5"
            >
              <GitBranch className="w-3.5 h-3.5" />
              Open in Node Canvas
            </button>
            <button
              type="button"
              onClick={onAddNewMenu}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              New Sub-Menu
            </button>
          </div>
        </div>

        {/* Executive KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Gross Sales / mo', val: formatMoney(computed.grossSalesMonthly, { currency, compact: true }), sub: `${formatMoney(computed.dailySales, { currency, compact: true })}/day`, page: 'projections' as BusinessPageId },
            { label: 'Net Sales / mo', val: formatMoney(computed.netSalesMonthly, { currency, compact: true }), sub: `After ${formatMoney(computed.deliveryFeesMonthly, { currency, compact: true })} fees`, page: 'reports' as BusinessPageId },
            { label: 'Total Cost / mo', val: formatMoney(computed.totalCostMonthly, { currency, compact: true }), sub: `Prime ${formatPct(computed.primeCostPct)}`, page: 'expenses' as BusinessPageId },
            { label: 'Food Cost %', val: formatPct(computed.foodCostPct), sub: formatMoney(computed.totalFoodCostMonthly, { currency, compact: true }), page: 'ingredients' as BusinessPageId },
            {
              label: 'Net Profit / mo',
              val: formatMoney(computed.netProfitMonthly, { currency, compact: true }),
              sub: `${formatPct(computed.netMarginPct)} margin`,
              page: 'reports' as BusinessPageId,
              tone: computed.netProfitMonthly >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
            },
            { label: 'Annual ROI', val: formatPct(computed.annualRoiPct), sub: `Payback ${formatPayback(computed.paybackMonths)}`, page: 'reports' as BusinessPageId },
          ].map((k) => (
            <button
              key={k.label}
              type="button"
              onClick={() => onNavigate(k.page)}
              className="text-left p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] hover:border-neutral-300 dark:hover:border-neutral-600 transition-colors"
            >
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">{k.label}</div>
              <div className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${k.tone ?? 'text-neutral-900 dark:text-white'}`}>
                {k.val}
              </div>
              <div className="text-[10px] font-mono text-neutral-400 mt-0.5">{k.sub}</div>
            </button>
          ))}
        </div>

        {/* INTERACTIVE HIERARCHY MAP (Matches User's Uploaded Diagram!) */}
        <section className="rounded-2xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-5 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-[#222833]">
            <div>
              <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
                Master Restaurant Flow Map
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Top-down tree: Gross Sale / Net Sale / Profit ← Sales ← Total Cost & Expenses ← Main Menu → Sub-Menus → Items → Ingredients Cost
              </p>
            </div>
            <span className="text-[11px] font-mono text-neutral-500">
              Target Net Margin: {profile.targetNetMarginPct}%
            </span>
          </div>

          {/* Tier 1: Gross Sale | Net Sale | Profit */}
          <div className="flex flex-col items-center">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-[780px]">
              <button
                type="button"
                onClick={() => onNavigate('projections')}
                className="p-3 rounded-xl border-2 border-amber-400/90 bg-amber-50/70 dark:bg-amber-950/25 hover:shadow-md transition-shadow text-left"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Gross Sale
                </div>
                <div className="font-mono text-lg font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(computed.grossSalesMonthly, { currency })}
                </div>
                <div className="text-[10px] text-neutral-500">{computed.dailyOrders.toFixed(0)} orders / day</div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="p-3 rounded-xl border-2 border-blue-400/90 bg-blue-50/70 dark:bg-blue-950/25 hover:shadow-md transition-shadow text-left"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                  Net Sale
                </div>
                <div className="font-mono text-lg font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(computed.netSalesMonthly, { currency })}
                </div>
                <div className="text-[10px] text-neutral-500">After delivery commissions</div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className={`p-3 rounded-xl border-2 hover:shadow-md transition-shadow text-left ${
                  computed.netProfitMonthly >= 0
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/25'
                    : 'border-red-500 bg-red-50/70 dark:bg-red-950/25'
                }`}
              >
                <div
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    computed.netProfitMonthly >= 0
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-red-700 dark:text-red-300'
                  }`}
                >
                  Net Profit
                </div>
                <div className="font-mono text-lg font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(computed.netProfitMonthly, { currency })}
                </div>
                <div className="text-[10px] font-mono text-neutral-600 dark:text-neutral-300">
                  {formatPct(computed.netMarginPct)} margin
                </div>
              </button>
            </div>

            {/* Vertical connector */}
            <div className="w-0.5 h-5 bg-neutral-300 dark:bg-neutral-700" />

            {/* Tier 2: Sales <- Total Cost -> Expenses */}
            <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-[780px]">
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="flex-1 min-w-[200px] p-3 rounded-xl border-2 border-neutral-300 dark:border-[#3A4354] bg-neutral-50 dark:bg-[#191E27] hover:border-neutral-500 transition-colors text-center"
              >
                <div className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wide">
                  Total Business Cost
                </div>
                <div className="font-mono text-base font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(computed.totalCostMonthly, { currency })}
                </div>
                <div className="text-[10px] text-neutral-500">
                  Food + Packing + Manpower + Overhead
                </div>
              </button>

              <ArrowRight className="w-4 h-4 text-neutral-400 hidden sm:block shrink-0" />

              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="flex-1 min-w-[200px] p-3 rounded-xl border-2 border-red-300 dark:border-red-900/70 bg-red-50/50 dark:bg-red-950/20 hover:border-red-500 transition-colors text-center"
              >
                <div className="text-[11px] font-bold text-red-700 dark:text-red-300 uppercase tracking-wide">
                  Expenses & Overhead
                </div>
                <div className="font-mono text-base font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(computed.totalFixedOverheadMonthly + computed.totalVariableExpensesMonthly, { currency })}
                </div>
                <div className="text-[10px] text-neutral-500">
                  {formatMoney(computed.dailyOverheadBurn, { currency, compact: true })}/day burn · Rent, EB, Gas
                </div>
              </button>

              <ArrowRight className="w-4 h-4 text-neutral-400 hidden sm:block shrink-0" />

              <button
                type="button"
                onClick={() => onNavigate('projections')}
                className="flex-1 min-w-[200px] p-3 rounded-xl border-2 border-teal-300 dark:border-teal-800/70 bg-teal-50/50 dark:bg-teal-950/20 hover:border-teal-500 transition-colors text-center"
              >
                <div className="text-[11px] font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wide">
                  Total Sale Projection
                </div>
                <div className="font-mono text-base font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(computed.monthlyProjection[11]?.sales ?? computed.netSalesMonthly, { currency, compact: true })}/mo
                </div>
                <div className="text-[10px] text-neutral-500">
                  Month 12 @ +{profile.monthlyGrowthPct}%/mo growth
                </div>
              </button>
            </div>

            <div className="w-0.5 h-5 bg-neutral-300 dark:bg-neutral-700" />

            {/* Tier 3: Main Menu Hub -> Sub Menus -> Items -> Ingredients */}
            <div className="w-full space-y-4">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => onNavigate('menus')}
                  className="px-6 py-2.5 rounded-xl border-2 border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold tracking-wide shadow-sm hover:opacity-90"
                >
                  MAIN MENU ({computed.subMenus.length} Sub-Menus · {computed.items.length} Items)
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {computed.subMenus.map((sm) => (
                  <div
                    key={sm.subMenu.id}
                    style={{ borderColor: `${sm.subMenu.color}80` }}
                    className="rounded-2xl border-2 bg-neutral-50/70 dark:bg-[#191E27]/70 p-4 space-y-3"
                  >
                    {/* Sub-Menu Header */}
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('menus')}
                        className="text-left group"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                            style={{ backgroundColor: sm.subMenu.color }}
                          />
                          <span className="text-sm font-bold text-neutral-900 dark:text-white group-hover:underline">
                            {sm.subMenu.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          Station: {sm.subMenu.station} · {sm.dailyQty.toFixed(0)} plates/day · {sm.salesSharePct.toFixed(0)}% of sales
                        </div>
                      </button>
                      <span className="font-mono text-sm font-bold tabular-nums text-neutral-900 dark:text-white">
                        {formatMoney(sm.totalMonthlySales, { currency, compact: true })}
                      </span>
                    </div>

                    {/* Roll-up Trio (Matches Screenshot: Menu Manpower / Menu Food Cost / Menu Profitability) */}
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => onNavigate('manpower')}
                        className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200 dark:border-[#2A313D] text-left hover:border-red-400"
                      >
                        <div className="font-sans text-[10px] text-neutral-500">Manpower</div>
                        <div className="font-semibold text-neutral-900 dark:text-white mt-0.5">
                          {formatMoney(sm.totalManpowerCost, { currency, compact: true })}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('ingredients')}
                        className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200 dark:border-[#2A313D] text-left hover:border-amber-400"
                      >
                        <div className="font-sans text-[10px] text-neutral-500">Food Cost</div>
                        <div className="font-semibold text-amber-700 dark:text-amber-400 mt-0.5">
                          {formatMoney(sm.totalFoodCost, { currency, compact: true })}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('menus')}
                        className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200 dark:border-[#2A313D] text-left hover:border-emerald-400"
                      >
                        <div className="font-sans text-[10px] text-neutral-500">Profitability</div>
                        <div
                          className={`font-semibold mt-0.5 ${
                            sm.totalProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {formatPct(sm.profitMarginPct)}
                        </div>
                      </button>
                    </div>

                    {/* Item -> Ingredients -> Ingredients Cost chain */}
                    <div className="space-y-1.5 pt-1">
                      {sm.items.map((ci) => (
                        <button
                          key={ci.item.id}
                          type="button"
                          onClick={() => onSelectItem(ci.item.id)}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200 dark:border-[#262D3B] hover:border-blue-500 transition-colors text-left"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                              {ci.item.name}
                            </span>
                            <ArrowRight className="w-3 h-3 text-neutral-300 shrink-0 hidden sm:block" />
                            <span className="text-[11px] text-neutral-500 hidden sm:inline truncate">
                              {ci.item.ingredients.length} ingr · {ci.sellablePlatesPerBatch} {ci.item.unitLabel}s/batch
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums shrink-0">
                            <span className="text-amber-700 dark:text-amber-400">
                              {formatMoney(ci.foodMakingCostPerItem, { currency })}
                            </span>
                            <span className="text-neutral-400">→</span>
                            <span className="font-semibold text-neutral-900 dark:text-white">
                              {formatMoney(ci.item.sellingPrice, { currency })}
                            </span>
                            <span
                              className={`font-semibold w-12 text-right ${
                                ci.actualMarginPct >= 30
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : ci.actualMarginPct >= 15
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {ci.actualMarginPct.toFixed(0)}%
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-neutral-300" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Bottom 2-col: Key Business Settings & Live Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-3">
            <h3 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wide">
              Quick Business Controls
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <label className="block">
                <span className="text-[11px] text-neutral-500">Open Days / mo</span>
                <input
                  type="number"
                  value={profile.openDaysPerMonth}
                  onChange={(e) => onUpdateProfile({ openDaysPerMonth: Math.max(1, Math.min(31, Number(e.target.value) || 30)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-neutral-500">Open Hrs / day</span>
                <input
                  type="number"
                  value={profile.openHoursPerDay}
                  onChange={(e) => onUpdateProfile({ openHoursPerDay: Math.max(1, Math.min(24, Number(e.target.value) || 12)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-neutral-500">Kitchen Waste %</span>
                <input
                  type="number"
                  step="0.5"
                  value={profile.wastageAllowancePct}
                  onChange={(e) => onUpdateProfile({ wastageAllowancePct: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-neutral-500">Initial Investment</span>
                <input
                  type="number"
                  step="10000"
                  value={profile.initialInvestment}
                  onChange={(e) => onUpdateProfile({ initialInvestment: Math.max(0, Number(e.target.value) || 0) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-neutral-500">Tax Rate %</span>
                <input
                  type="number"
                  step="1"
                  value={profile.taxRatePct}
                  onChange={(e) => onUpdateProfile({ taxRatePct: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-neutral-500">Overhead Split</span>
                <select
                  value={profile.overheadMethod}
                  onChange={(e) => onUpdateProfile({ overheadMethod: e.target.value as BusinessProfile['overheadMethod'] })}
                  className="mt-1 w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs"
                >
                  <option value="sales_share">By Sales Share</option>
                  <option value="prep_time">By Prep Time</option>
                  <option value="equal_split">Equal Per Item</option>
                  <option value="manual">By Factor Weight</option>
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wide">
              Action & Margin Alerts
            </h3>
            <div className="space-y-2 max-h-[210px] overflow-y-auto studio-scroll">
              {computed.alerts.slice(0, 6).map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => {
                    if (alert.itemId) onSelectItem(alert.itemId);
                    else onNavigate(alert.targetPage);
                  }}
                  className="w-full flex items-start gap-2.5 p-2.5 rounded-lg border border-neutral-150 dark:border-[#262D3B] hover:bg-neutral-50 dark:hover:bg-white/[0.03] text-left transition-colors"
                >
                  {alert.severity === 'good' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : alert.severity === 'high' ? (
                    <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  ) : (
                    <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                      {alert.title}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {alert.detail}
                    </p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-1" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
