import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  BizExpenseCategory,
  BusinessExpense,
  BusinessProfile,
  ComputedBusinessOS,
} from '../../types/business';
import { currencySymbol, formatMoney } from '../../utils/format';

interface ExpensesPageProps {
  computed: ComputedBusinessOS;
  expenses: BusinessExpense[];
  onUpdateProfile: (patch: Partial<BusinessProfile>) => void;
  onAddExpense: () => void;
  onUpdateExpense: (id: string, patch: Partial<BusinessExpense>) => void;
  onDeleteExpense: (id: string) => void;
}

const CATEGORY_LABELS: Record<BizExpenseCategory, string> = {
  occupancy: 'Occupancy / Rent',
  utilities: 'Utilities (EB / Gas / Water)',
  marketing: 'Marketing & Ads',
  platform_fee: 'Platform Fees',
  packaging_bulk: 'Bulk Packaging Stock',
  maintenance: 'Repairs & Maintenance',
  software_admin: 'POS, Internet & Admin',
  other: 'Other Overhead',
};

export const ExpensesPage: React.FC<ExpensesPageProps> = ({
  computed,
  expenses,
  onUpdateProfile,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
}) => {
  const { profile } = computed;
  const currency = profile.currency;
  const sym = currencySymbol(currency);

  const overheadTotal = computed.totalFixedOverheadMonthly + computed.totalVariableExpensesMonthly;

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1320px] mx-auto px-5 py-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-neutral-500">
              PAGE 07 · EXPENSES & FIXED OVERHEAD
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
              Rent, EB, Gas, Marketing & Overhead Burn Rate
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Every rupee added here flows into your business P&amp;L and automatically allocates overhead share across menu items.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddExpense}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Expense Line
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Total Overhead / mo</div>
            <div className="font-mono text-xl font-bold tabular-nums text-red-600 dark:text-red-400 mt-0.5">
              {formatMoney(overheadTotal, { currency })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Daily Fixed Burn (incl. Staff)</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {formatMoney(computed.dailyOverheadBurn, { currency })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Overhead Per Order</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {formatMoney(computed.overheadPerOrder, { currency })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Allocation Method</div>
            <select
              value={profile.overheadMethod}
              onChange={(e) => onUpdateProfile({ overheadMethod: e.target.value as BusinessProfile['overheadMethod'] })}
              className="mt-1 w-full px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs font-medium"
            >
              <option value="sales_share">Sales Share</option>
              <option value="prep_time">Prep Time Weighted</option>
              <option value="equal_split">Equal Per Item</option>
              <option value="manual">Manual Weight Factor</option>
            </select>
          </div>
        </div>

        {/* Expenses Table */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-semibold uppercase text-neutral-500">
                  <th className="text-left px-4 py-2.5">Expense Item</th>
                  <th className="text-left px-2 py-2.5">Category</th>
                  <th className="text-left px-2 py-2.5">Mode</th>
                  <th className="text-right px-2 py-2.5">Value</th>
                  <th className="text-right px-3 py-2.5">Calculated / mo</th>
                  <th className="text-right px-3 py-2.5">% of Sales</th>
                  <th className="px-3 py-2.5 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                {expenses.map((ex) => {
                  const amt =
                    ex.mode === 'percent_of_sales'
                      ? (computed.grossSalesMonthly * ex.percentOfSales) / 100
                      : ex.monthlyAmount;
                  const pct = computed.grossSalesMonthly > 0 ? (amt / computed.grossSalesMonthly) * 100 : 0;
                  return (
                    <tr key={ex.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={ex.name}
                          onChange={(e) => onUpdateExpense(ex.id, { name: e.target.value })}
                          className="w-48 bg-transparent font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500/40 rounded px-1 -mx-1"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={ex.category}
                          onChange={(e) => onUpdateExpense(ex.id, { category: e.target.value as BizExpenseCategory })}
                          className="px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-[11px]"
                        >
                          {(Object.keys(CATEGORY_LABELS) as BizExpenseCategory[]).map((cat) => (
                            <option key={cat} value={cat}>{CATEGORY_LABELS[cat]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={ex.mode}
                          onChange={(e) => onUpdateExpense(ex.id, { mode: e.target.value as BusinessExpense['mode'] })}
                          className="px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-[11px]"
                        >
                          <option value="fixed">Fixed ({sym})</option>
                          <option value="percent_of_sales">% of Sales</option>
                        </select>
                      </td>
                      <td className="px-2 py-2 text-right">
                        {ex.mode === 'percent_of_sales' ? (
                          <input
                            type="number"
                            step="0.5"
                            value={ex.percentOfSales}
                            onChange={(e) => onUpdateExpense(ex.id, { percentOfSales: Math.max(0, parseFloat(e.target.value) || 0) })}
                            className="w-16 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                          />
                        ) : (
                          <input
                            type="number"
                            step="100"
                            value={ex.monthlyAmount}
                            onChange={(e) => onUpdateExpense(ex.id, { monthlyAmount: Math.max(0, parseFloat(e.target.value) || 0) })}
                            className="w-24 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                          />
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-neutral-900 dark:text-white">
                        {formatMoney(amt, { currency })}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-neutral-500">
                        {pct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(ex.id)}
                          className="p-1 text-neutral-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Below-EBITDA Financing & Tax */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-900 dark:text-white mb-3">
            Depreciation, Loan Interest & Tax
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="block">
              <span className="text-[11px] text-neutral-500">Monthly Depreciation (D&amp;A)</span>
              <input
                type="number"
                step="500"
                value={profile.depreciationMonthly}
                onChange={(e) => onUpdateProfile({ depreciationMonthly: Math.max(0, parseFloat(e.target.value) || 0) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-neutral-500">Monthly Loan Interest</span>
              <input
                type="number"
                step="500"
                value={profile.loanInterestMonthly}
                onChange={(e) => onUpdateProfile({ loanInterestMonthly: Math.max(0, parseFloat(e.target.value) || 0) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-neutral-500">Effective Tax Rate %</span>
              <input
                type="number"
                step="1"
                value={profile.taxRatePct}
                onChange={(e) => onUpdateProfile({ taxRatePct: Math.max(0, Math.min(50, parseFloat(e.target.value) || 0)) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
