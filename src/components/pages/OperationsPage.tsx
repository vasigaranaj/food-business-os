import React from 'react';
import { Clock, Flame, AlertTriangle, ExternalLink } from 'lucide-react';
import type { BusinessProfile, ComputedBusinessOS } from '../../types/business';
import { formatMoney } from '../../utils/format';

interface OperationsPageProps {
  computed: ComputedBusinessOS;
  onUpdateProfile: (patch: Partial<BusinessProfile>) => void;
  onSelectItem: (itemId: string) => void;
}

export const OperationsPage: React.FC<OperationsPageProps> = ({
  computed,
  onUpdateProfile,
  onSelectItem,
}) => {
  const { profile } = computed;
  const currency = profile.currency;

  // Group prep workload by station
  const stationMap: Record<string, { prepMins: number; orders: number; items: string[]; batches: number }> = {};
  computed.items.forEach((ci) => {
    if (ci.item.active === false) return;
    const st = ci.item.station || 'Main Kitchen';
    if (!stationMap[st]) stationMap[st] = { prepMins: 0, orders: 0, items: [], batches: 0 };
    stationMap[st].prepMins += ci.dailyPrepMins;
    stationMap[st].orders += ci.item.dailyProjectedQty;
    stationMap[st].batches += ci.dailyBatchesNeeded;
    stationMap[st].items.push(ci.item.name);
  });

  const stations = Object.entries(stationMap).sort((a, b) => b[1].prepMins - a[1].prepMins);
  const maxStationMins = Math.max(60, ...stations.map((s) => s[1].prepMins));

  const sortedByShelfLife = [...computed.items].sort(
    (a, b) => a.item.shelfLifeHours - b.item.shelfLifeHours
  );

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1340px] mx-auto px-5 py-5 space-y-5">
        <div>
          <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
            PAGE 02 · OPERATIONS & KITCHEN CAPACITY
          </div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
            Daily Prep Load, Stations & Shelf-Life Control
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Calculated automatically from every menu item&apos;s batch yield, prep minutes, cook time, shelf life, and daily projected demand.
          </p>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Daily Prep & Cook</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {computed.dailyPrepHoursTotal.toFixed(1)} hrs
            </div>
            <div className="text-[10px] font-mono text-neutral-400">{computed.dailyPrepMinsTotal} mins / day</div>
          </div>

          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Staff Shift Capacity</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {computed.totalLaborHoursPerDay.toFixed(1)} hrs
            </div>
            <div className="text-[10px] font-mono text-neutral-400">{computed.totalHeadcount} total staff</div>
          </div>

          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Kitchen Utilization</div>
            <div
              className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
                computed.kitchenUtilizationPct > 85
                  ? 'text-red-600 dark:text-red-400'
                  : computed.kitchenUtilizationPct > 65
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {computed.kitchenUtilizationPct.toFixed(0)}%
            </div>
            <div className="text-[10px] text-neutral-400">Optimal range: 50–80%</div>
          </div>

          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Overhead Burn / hr</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {formatMoney(computed.hourlyOverheadRate, { currency })}
            </div>
            <div className="text-[10px] font-mono text-neutral-400">
              {formatMoney(computed.overheadPerOrder, { currency })}/order
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Daily Orders</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {computed.dailyOrders.toFixed(0)}
            </div>
            <div className="text-[10px] font-mono text-neutral-400">
              Break-even: {Math.ceil(computed.breakEvenDailyOrders)}/day
            </div>
          </div>
        </div>

        {/* Operating Parameters */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="block">
              <span className="text-[11px] font-medium text-neutral-500">Open Hours / Day</span>
              <input
                type="number"
                value={profile.openHoursPerDay}
                onChange={(e) => onUpdateProfile({ openHoursPerDay: Math.max(1, Math.min(24, Number(e.target.value) || 12)) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-neutral-500">Open Days / Month</span>
              <input
                type="number"
                value={profile.openDaysPerMonth}
                onChange={(e) => onUpdateProfile({ openDaysPerMonth: Math.max(1, Math.min(31, Number(e.target.value) || 30)) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-neutral-500">Dining Seats</span>
              <input
                type="number"
                value={profile.seats}
                onChange={(e) => onUpdateProfile({ seats: Math.max(0, Number(e.target.value) || 0) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-neutral-500">Kitchen Wastage %</span>
              <input
                type="number"
                step="0.5"
                value={profile.wastageAllowancePct}
                onChange={(e) => onUpdateProfile({ wastageAllowancePct: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono"
              />
            </label>
          </div>
        </section>

        {/* Station Workload Bars */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" />
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              Station Prep Load Breakdown
            </h2>
          </div>
          <div className="space-y-3">
            {stations.map(([stName, info]) => (
              <div key={stName} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-neutral-900 dark:text-white">{stName}</span>
                    <span className="text-neutral-500 ml-2">{info.items.join(', ')}</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-neutral-700 dark:text-neutral-300 shrink-0">
                    {(info.prepMins / 60).toFixed(1)} hrs · {info.batches.toFixed(1)} batches · {info.orders.toFixed(0)} orders
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-md bg-neutral-100 dark:bg-[#222833] overflow-hidden">
                  <div
                    className="h-full bg-orange-500 rounded-md"
                    style={{ width: `${Math.max(4, (info.prepMins / maxStationMins) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Production Batch & Shelf-Life Schedule */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 dark:border-[#242A35] flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white">
              Daily Batch Schedule, Prep Time & Shelf-Life Matrix
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[11px] font-medium text-neutral-500">
                  <th className="text-left px-4 py-2">Item</th>
                  <th className="text-left px-2 py-2">Station</th>
                  <th className="text-right px-2 py-2">Batch Yield</th>
                  <th className="text-right px-2 py-2">Daily Orders</th>
                  <th className="text-right px-2 py-2">Batches/Day</th>
                  <th className="text-right px-2 py-2">Batch Prep</th>
                  <th className="text-right px-2 py-2">Order Time</th>
                  <th className="text-right px-2 py-2">Shelf Life</th>
                  <th className="text-left px-2 py-2">Storage</th>
                  <th className="text-right px-4 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                {sortedByShelfLife.map((ci) => {
                  const lowShelf = ci.item.shelfLifeHours <= 6;
                  return (
                    <tr key={ci.item.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-2 font-semibold text-neutral-900 dark:text-white">
                        {ci.item.name}
                      </td>
                      <td className="px-2 py-2 text-neutral-500">{ci.item.station}</td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums">
                        {ci.sellablePlatesPerBatch} {ci.item.unitLabel}s
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums">
                        {ci.item.dailyProjectedQty}
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums font-semibold">
                        {ci.dailyBatchesNeeded.toFixed(1)}×
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums">
                        {ci.item.prepTimeBatchMins}m
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums">
                        {ci.item.cookTimePerOrderMins}m
                      </td>
                      <td
                        className={`px-2 py-2 text-right font-mono tabular-nums font-semibold ${
                          lowShelf ? 'text-amber-700 dark:text-amber-400' : 'text-neutral-700 dark:text-neutral-200'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 justify-end">
                          {lowShelf && <AlertTriangle className="w-3 h-3" />}
                          {ci.item.shelfLifeHours}h
                        </span>
                      </td>
                      <td className="px-2 py-2 capitalize text-neutral-500">{ci.item.storageNote}</td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectItem(ci.item.id)}
                          title="Edit in Item Builder"
                          className="p-1 text-neutral-400 hover:text-blue-600"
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
        </section>
      </div>
    </div>
  );
};
