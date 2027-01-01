import React from 'react';
import type { BusinessProfile, ComputedBusinessOS, MenuItemSpec } from '../../types/business';
import { formatMoney, formatPct } from '../../utils/format';

interface ProjectionsPageProps {
  computed: ComputedBusinessOS;
  onUpdateProfile: (patch: Partial<BusinessProfile>) => void;
  onUpdateItem: (id: string, patch: Partial<MenuItemSpec>) => void;
}

export const ProjectionsPage: React.FC<ProjectionsPageProps> = ({
  computed,
  onUpdateProfile,
  onUpdateItem,
}) => {
  const { profile, monthlyProjection } = computed;
  const currency = profile.currency;

  const maxSales = Math.max(1000, ...monthlyProjection.map((m) => m.sales));
  const annualSales = monthlyProjection.reduce((s, m) => s + m.sales, 0);
  const annualProfit = monthlyProjection.reduce((s, m) => s + m.profit, 0);

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1340px] mx-auto px-5 py-5 space-y-5">
        <div>
          <div className="text-[11px] font-mono text-neutral-500">
            PAGE 08 · SALES PROJECTIONS & CHANNEL MIX
          </div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
            12-Month Growth Forecast & Daily Demand Planner
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Adjust monthly growth %, delivery commission, or any item&apos;s daily sales count to project full-year cash flow and operating leverage.
          </p>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Projected 12-Mo Sales</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {formatMoney(annualSales, { currency, compact: true })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Projected 12-Mo Profit</div>
            <div className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${annualProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatMoney(annualProfit, { currency, compact: true })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="flex items-center justify-between text-[11px] text-neutral-500">
              <span>Monthly Growth %</span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                {profile.monthlyGrowthPct}%/mo
              </span>
            </div>
            <input
              type="range"
              min={-10}
              max={20}
              step={0.5}
              value={profile.monthlyGrowthPct}
              onChange={(e) => onUpdateProfile({ monthlyGrowthPct: parseFloat(e.target.value) })}
              className="w-full mt-2 accent-blue-600 cursor-pointer"
            />
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Delivery Commission</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono text-xs text-neutral-500">
                {profile.channels.deliveryPct}% orders @
              </span>
              <input
                type="number"
                step="1"
                value={profile.channels.deliveryCommissionPct}
                onChange={(e) =>
                  onUpdateProfile({
                    channels: {
                      ...profile.channels,
                      deliveryCommissionPct: Math.max(0, Math.min(50, parseFloat(e.target.value) || 0)),
                    },
                  })
                }
                className="w-14 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono text-xs text-right"
              />
              <span className="text-xs font-mono text-neutral-500">%</span>
            </div>
          </div>
        </div>

        {/* Crisp Bar Chart: 12-Month Net Sales vs Net Profit */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              12-Month Sales vs Net Profit Trajectory
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-neutral-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-blue-500/80" /> Net Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500" /> Net Profit
              </span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2 items-end h-[210px] pt-4">
            {monthlyProjection.map((m) => {
              const salesH = Math.max(4, (m.sales / maxSales) * 100);
              const profitH = Math.max(0, (m.profit / maxSales) * 100);
              return (
                <div key={m.month} className="flex flex-col items-center h-full justify-end gap-1 group">
                  <div className="text-[9px] font-mono tabular-nums text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {formatMoney(m.profit, { currency, compact: true })}
                  </div>
                  <div className="w-full flex items-end justify-center gap-0.5 h-[170px]">
                    <div
                      title={`${m.month} Sales: ${formatMoney(m.sales, { currency })}`}
                      style={{ height: `${salesH}%` }}
                      className="w-1/2 max-w-[18px] rounded-t bg-blue-500/75 dark:bg-blue-500/65"
                    />
                    <div
                      title={`${m.month} Profit: ${formatMoney(m.profit, { currency })}`}
                      style={{ height: `${profitH}%` }}
                      className={`w-1/2 max-w-[18px] rounded-t ${m.profit >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500">{m.month}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Channel Mix Controls */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <label className="block">
            <span className="text-[11px] font-medium text-neutral-500">Dine-In Share %</span>
            <input
              type="number"
              value={profile.channels.dineInPct}
              onChange={(e) => onUpdateProfile({ channels: { ...profile.channels, dineInPct: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) } })}
              className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-neutral-500">Takeout Share %</span>
            <input
              type="number"
              value={profile.channels.takeoutPct}
              onChange={(e) => onUpdateProfile({ channels: { ...profile.channels, takeoutPct: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) } })}
              className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-neutral-500">Delivery Share %</span>
            <input
              type="number"
              value={profile.channels.deliveryPct}
              onChange={(e) => onUpdateProfile({ channels: { ...profile.channels, deliveryPct: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) } })}
              className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
            />
          </label>
        </section>

        {/* Per-Item Daily Sales Volume Editor */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#242A35]">
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              Item-Level Sales Forecast
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-semibold uppercase text-neutral-500">
                  <th className="text-left px-4 py-2">Item</th>
                  <th className="text-left px-2 py-2">Sub-Menu</th>
                  <th className="text-right px-2 py-2">Daily Qty</th>
                  <th className="text-right px-2 py-2">Monthly Qty</th>
                  <th className="text-right px-2 py-2">Sell Price</th>
                  <th className="text-right px-2 py-2">Monthly Sales</th>
                  <th className="text-right px-4 py-2">Monthly Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                {computed.items.map((ci) => (
                  <tr key={ci.item.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-2 font-semibold text-neutral-900 dark:text-white">{ci.item.name}</td>
                    <td className="px-2 py-2 text-neutral-500">{ci.subMenuName}</td>
                    <td className="px-2 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        value={ci.item.dailyProjectedQty}
                        onChange={(e) => onUpdateItem(ci.item.id, { dailyProjectedQty: Math.max(0, parseFloat(e.target.value) || 0) })}
                        className="w-16 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{ci.monthlyQty.toLocaleString()}</td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{formatMoney(ci.item.sellingPrice, { currency })}</td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums font-semibold">{formatMoney(ci.monthlyRevenue, { currency })}</td>
                    <td className={`px-4 py-2 text-right font-mono tabular-nums font-semibold ${ci.monthlyProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatMoney(ci.monthlyProfit, { currency })} ({formatPct(ci.actualMarginPct)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
