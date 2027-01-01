import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ComputedBusinessOS, StaffRole } from '../../types/business';
import { currencySymbol, formatMoney, formatPct } from '../../utils/format';

interface ManpowerPageProps {
  computed: ComputedBusinessOS;
  staff: StaffRole[];
  onAddRole: () => void;
  onUpdateRole: (id: string, patch: Partial<StaffRole>) => void;
  onDeleteRole: (id: string) => void;
}

export const ManpowerPage: React.FC<ManpowerPageProps> = ({
  computed,
  staff,
  onAddRole,
  onUpdateRole,
  onDeleteRole,
}) => {
  const currency = computed.profile.currency;
  const sym = currencySymbol(currency);
  const laborPct =
    computed.netSalesMonthly > 0
      ? (computed.totalManpowerMonthly / computed.netSalesMonthly) * 100
      : 0;
  const costPerHour =
    computed.totalLaborHoursPerDay > 0
      ? computed.totalManpowerMonthly / (computed.totalLaborHoursPerDay * Math.max(1, computed.profile.openDaysPerMonth))
      : 0;

  const toggleSubMenu = (role: StaffRole, smId: string) => {
    const exists = role.subMenuIds.includes(smId);
    const next = exists ? role.subMenuIds.filter((x) => x !== smId) : [...role.subMenuIds, smId];
    onUpdateRole(role.id, { subMenuIds: next });
  };

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1320px] mx-auto px-5 py-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-neutral-500">
              PAGE 06 · MANPOWER, ROLES & SHIFTS
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
              Staffing Cost & Sub-Menu Manpower Allocation
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Assign roles to specific sub-menus (or leave unselected for shared kitchen staff). Payroll flows straight into every menu item&apos;s labor cost.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddRole}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Staff Role
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Total Headcount</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {computed.totalHeadcount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Monthly Payroll</div>
            <div className="font-mono text-xl font-bold tabular-nums text-red-600 dark:text-red-400 mt-0.5">
              {formatMoney(computed.totalManpowerMonthly, { currency })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Labor % of Net Sales</div>
            <div className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${laborPct > 30 ? 'text-red-600 dark:text-red-400' : 'text-neutral-900 dark:text-white'}`}>
              {formatPct(laborPct)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Avg Cost / Labor Hour</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {formatMoney(costPerHour, { currency })}
            </div>
          </div>
        </div>

        {/* Staff Table */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-semibold uppercase text-neutral-500">
                  <th className="text-left px-4 py-2.5">Role</th>
                  <th className="text-right px-2 py-2.5">Count</th>
                  <th className="text-right px-2 py-2.5">Salary / Person ({sym})</th>
                  <th className="text-right px-2 py-2.5">Hrs / Day</th>
                  <th className="text-left px-3 py-2.5">Assigned Sub-Menus (empty = Shared)</th>
                  <th className="text-right px-3 py-2.5">Monthly Total</th>
                  <th className="px-3 py-2.5 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                {staff.map((role) => (
                  <tr key={role.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={role.role}
                        onChange={(e) => onUpdateRole(role.id, { role: e.target.value })}
                        className="w-40 bg-transparent font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500/40 rounded px-1 -mx-1"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={role.headcount}
                        onChange={(e) => onUpdateRole(role.id, { headcount: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                        className="w-14 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        step="500"
                        min={0}
                        value={role.monthlySalaryPerPerson}
                        onChange={(e) => onUpdateRole(role.id, { monthlySalaryPerPerson: Math.max(0, parseFloat(e.target.value) || 0) })}
                        className="w-24 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={role.hoursPerDay}
                        onChange={(e) => onUpdateRole(role.id, { hoursPerDay: Math.max(1, parseFloat(e.target.value) || 8) })}
                        className="w-14 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {computed.subMenus.map((sm) => {
                          const assigned = role.subMenuIds.includes(sm.subMenu.id);
                          return (
                            <button
                              key={sm.subMenu.id}
                              type="button"
                              onClick={() => toggleSubMenu(role, sm.subMenu.id)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border transition-colors ${
                                assigned
                                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white'
                                  : 'border-neutral-200 dark:border-[#2C3442] text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/5'
                              }`}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: sm.subMenu.color }}
                              />
                              {sm.subMenu.code}
                            </button>
                          );
                        })}
                        {role.subMenuIds.length === 0 && (
                          <span className="text-[10px] text-neutral-400 self-center ml-1">Shared across all</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-neutral-900 dark:text-white">
                      {formatMoney(role.headcount * role.monthlySalaryPerPerson, { currency })}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteRole(role.id)}
                        className="p-1 text-neutral-400 hover:text-red-600"
                        title="Remove role"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Sub-menu Manpower Allocation Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {computed.subMenus.map((sm) => (
            <div key={sm.subMenu.id} className="p-4 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: sm.subMenu.color }} />
                <span className="text-xs font-bold text-neutral-900 dark:text-white">{sm.subMenu.name}</span>
              </div>
              <div className="font-mono text-lg font-bold tabular-nums text-red-600 dark:text-red-400">
                {formatMoney(sm.totalManpowerCost, { currency })}/mo
              </div>
              <div className="text-[11px] text-neutral-500">
                {sm.totalMonthlySales > 0
                  ? `${((sm.totalManpowerCost / sm.totalMonthlySales) * 100).toFixed(1)}% of menu sales`
                  : 'No sales yet'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
