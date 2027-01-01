import React from 'react';
import {
  Building2,
  Gauge,
  UtensilsCrossed,
  Calculator,
  Package,
  Users,
  Receipt,
  TrendingUp,
  GitBranch,
  FileSpreadsheet,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type { BusinessPageId, ComputedBusinessOS } from '../types/business';
import { formatMoney } from '../utils/format';

interface BusinessSidebarProps {
  activePage: BusinessPageId;
  computed: ComputedBusinessOS;
  collapsed: boolean;
  onSelectPage: (page: BusinessPageId) => void;
  onToggleCollapse: () => void;
}

export const BUSINESS_PAGES: Array<{
  id: BusinessPageId;
  num: string;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', num: '01', label: 'Whole Business', sublabel: 'Master flow map', icon: Building2 },
  { id: 'operations', num: '02', label: 'Operations', sublabel: 'Capacity & prep', icon: Gauge },
  { id: 'menus', num: '03', label: 'Menus & Sub-Menus', sublabel: 'Category roll-up', icon: UtensilsCrossed },
  { id: 'item_builder', num: '04', label: 'Item Builder', sublabel: 'Recipe & 30% price', icon: Calculator },
  { id: 'ingredients', num: '05', label: 'Ingredients', sublabel: 'Stock & suppliers', icon: Package },
  { id: 'manpower', num: '06', label: 'Manpower', sublabel: 'Roles & shifts', icon: Users },
  { id: 'expenses', num: '07', label: 'Expenses', sublabel: 'Rent, EB & overhead', icon: Receipt },
  { id: 'projections', num: '08', label: 'Sales Projection', sublabel: '12-month forecast', icon: TrendingUp },
  { id: 'canvas', num: '09', label: 'Node Canvas', sublabel: 'Visual math & offers', icon: GitBranch },
  { id: 'reports', num: '10', label: 'P&L, Sheet & ROI', sublabel: 'Penny ledger', icon: FileSpreadsheet },
];

export const BusinessSidebar: React.FC<BusinessSidebarProps> = ({
  activePage,
  computed,
  collapsed,
  onSelectPage,
  onToggleCollapse,
}) => {
  const currency = computed.profile.currency;

  const badgeFor = (id: BusinessPageId): string | null => {
    switch (id) {
      case 'overview':
        return `${computed.netMarginPct.toFixed(0)}%`;
      case 'operations':
        return `${computed.dailyPrepHoursTotal.toFixed(1)}h`;
      case 'menus':
        return `${computed.subMenus.length}`;
      case 'item_builder':
        return `${computed.items.length}`;
      case 'ingredients':
        return `${computed.ingredientUsage.length}`;
      case 'manpower':
        return `${computed.totalHeadcount}`;
      case 'expenses':
        return formatMoney(computed.totalFixedOverheadMonthly, { currency, compact: true });
      case 'projections':
        return formatMoney(computed.netSalesMonthly, { currency, compact: true });
      default:
        return null;
    }
  };

  if (collapsed) {
    return (
      <aside className="w-[54px] shrink-0 h-full bg-white dark:bg-[#141820] border-r border-neutral-200 dark:border-[#242A35] flex flex-col items-center py-2.5 gap-1 z-30">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Business Pages"
          className="p-2 mb-1 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
        <div className="w-6 h-px bg-neutral-200 dark:bg-[#242A35] mb-1" />
        <div className="flex-1 overflow-y-auto studio-scroll flex flex-col items-center gap-1 w-full px-1">
          {BUSINESS_PAGES.map((p) => {
            const Icon = p.icon;
            const active = activePage === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPage(p.id)}
                title={`${p.num} · ${p.label}`}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/5 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-[232px] shrink-0 h-full bg-white dark:bg-[#141820] border-r border-neutral-200 dark:border-[#242A35] flex flex-col z-30">
      <div className="px-3.5 py-2.5 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold tracking-wide text-neutral-500 dark:text-neutral-400 uppercase">
            Business Pages
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse sidebar"
          className="p-1 rounded-md text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-white/5"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto studio-scroll p-2 space-y-0.5">
        {BUSINESS_PAGES.map((p) => {
          const Icon = p.icon;
          const active = activePage === p.id;
          const badge = badgeFor(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPage(p.id)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'opacity-100' : 'text-neutral-400'}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'opacity-65' : 'text-neutral-400'
                    }`}
                  >
                    {p.num}
                  </span>
                  <span className="text-[12px] font-semibold truncate">{p.label}</span>
                </div>
                <div
                  className={`text-[10px] truncate ${
                    active ? 'opacity-75' : 'text-neutral-400 dark:text-neutral-500'
                  }`}
                >
                  {p.sublabel}
                </div>
              </div>
              {badge && (
                <span
                  className={`font-mono text-[10px] tabular-nums shrink-0 ${
                    active ? 'opacity-80' : 'text-neutral-400 dark:text-neutral-500'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Mini Business Pulse */}
      <div className="p-3 border-t border-neutral-100 dark:border-[#222833] bg-neutral-50/70 dark:bg-[#11151C] space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-neutral-500 dark:text-neutral-400">Monthly Profit</span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              computed.netProfitMonthly >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatMoney(computed.netProfitMonthly, { currency, compact: true })}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-500 dark:text-neutral-400">Food Cost %</span>
          <span className="font-mono font-medium tabular-nums text-neutral-800 dark:text-neutral-200">
            {computed.foodCostPct.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-neutral-500 dark:text-neutral-400">Break-Even</span>
          <span className="font-mono font-medium tabular-nums text-neutral-800 dark:text-neutral-200">
            {Math.ceil(computed.breakEvenDailyOrders)}/day
          </span>
        </div>
      </div>
    </aside>
  );
};
