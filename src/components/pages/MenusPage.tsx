import React from 'react';
import { Plus, Trash2, ChevronRight, ArrowRight } from 'lucide-react';
import type { ComputedBusinessOS, SubMenu } from '../../types/business';
import { COLOR_SWATCHES } from '../../engine/nodeDefs';
import { formatMoney, formatPct } from '../../utils/format';

interface MenusPageProps {
  computed: ComputedBusinessOS;
  onAddSubMenu: () => void;
  onUpdateSubMenu: (id: string, patch: Partial<SubMenu>) => void;
  onDeleteSubMenu: (id: string) => void;
  onAddItemToSubMenu: (subMenuId: string) => void;
  onSelectItem: (itemId: string) => void;
}

export const MenusPage: React.FC<MenusPageProps> = ({
  computed,
  onAddSubMenu,
  onUpdateSubMenu,
  onDeleteSubMenu,
  onAddItemToSubMenu,
  onSelectItem,
}) => {
  const currency = computed.profile.currency;

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1340px] mx-auto px-5 py-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
              PAGE 03 · MAIN MENU & SUB-MENUS
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
              Menus, Categories & Roll-Up Profitability
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Create sub-menus (e.g., Tiffin, Fast Food, Beverages), add menu items inside each, and compare Total Menu Cost, Manpower, Food Cost & Profitability side by side.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddSubMenu}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Create New Sub-Menu
          </button>
        </div>

        {/* Sub-Menu Cards */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {computed.subMenus.map((sm) => (
            <section
              key={sm.subMenu.id}
              className="rounded-2xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden shadow-xs flex flex-col"
            >
              {/* Header */}
              <div className="p-4 border-b border-neutral-100 dark:border-[#222833] space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="w-3.5 h-3.5 rounded-[4px] shrink-0"
                      style={{ backgroundColor: sm.subMenu.color }}
                    />
                    <input
                      type="text"
                      value={sm.subMenu.name}
                      aria-label="Sub-menu name"
                      onChange={(e) => onUpdateSubMenu(sm.subMenu.id, { name: e.target.value })}
                      className="bg-transparent text-sm font-bold text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500/40 rounded px-1 -mx-1 flex-1 min-w-0"
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddItemToSubMenu(sm.subMenu.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      Add Item
                    </button>
                    {computed.subMenus.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSubMenu(sm.subMenu.id)}
                        title="Delete sub-menu"
                        className="p-1.5 rounded-md text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={sm.subMenu.station}
                    placeholder="Kitchen station"
                    onChange={(e) => onUpdateSubMenu(sm.subMenu.id, { station: e.target.value })}
                    className="px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-[11px] text-neutral-700 dark:text-neutral-200 w-36"
                  />
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.slice(0, 6).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onUpdateSubMenu(sm.subMenu.id, { color: hex })}
                        style={{ backgroundColor: hex }}
                        aria-label={`Set color ${hex}`}
                        className={`w-4 h-4 rounded-sm transition-transform ${
                          sm.subMenu.color === hex
                            ? 'ring-2 ring-offset-1 ring-neutral-900 dark:ring-white dark:ring-offset-[#141820]'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Roll-up Metrics (matches screenshot: Total Menu Cost -> Manpower / Food Cost / Profitability) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-neutral-50/70 dark:bg-[#181D26] border-b border-neutral-100 dark:border-[#222833] font-mono tabular-nums">
                <div className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200/70 dark:border-[#262D3B]">
                  <div className="font-sans text-[10px] text-neutral-500">Total Menu Cost</div>
                  <div className="text-xs font-bold text-neutral-900 dark:text-white mt-0.5">
                    {formatMoney(sm.totalMenuCost, { currency, compact: true })}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200/70 dark:border-[#262D3B]">
                  <div className="font-sans text-[10px] text-neutral-500">Menu Manpower</div>
                  <div className="text-xs font-bold text-red-600 dark:text-red-400 mt-0.5">
                    {formatMoney(sm.totalManpowerCost, { currency, compact: true })}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200/70 dark:border-[#262D3B]">
                  <div className="font-sans text-[10px] text-neutral-500">Menu Food Cost</div>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                    {formatMoney(sm.totalFoodCost, { currency, compact: true })} ({sm.foodCostPct.toFixed(0)}%)
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#141820] border border-neutral-200/70 dark:border-[#262D3B]">
                  <div className="font-sans text-[10px] text-neutral-500">Profitability</div>
                  <div
                    className={`text-xs font-bold mt-0.5 ${
                      sm.totalProfit >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatMoney(sm.totalProfit, { currency, compact: true })} ({formatPct(sm.profitMarginPct)})
                  </div>
                </div>
              </div>

              {/* Items inside this Sub-Menu */}
              <div className="p-3 space-y-1.5 flex-1">
                {sm.items.length === 0 ? (
                  <div className="py-6 text-center text-xs text-neutral-400">
                    No items in this menu yet. Click <strong>Add Item</strong> to fill ingredients, yield, packing, prep time & 30% margin price.
                  </div>
                ) : (
                  sm.items.map((ci) => (
                    <button
                      key={ci.item.id}
                      type="button"
                      onClick={() => onSelectItem(ci.item.id)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-neutral-200/80 dark:border-[#262D3B] hover:border-blue-500 bg-white dark:bg-[#171C25] transition-colors text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                            {ci.item.name}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-400">
                            {ci.sellablePlatesPerBatch} {ci.item.unitLabel}s/batch
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>{ci.item.ingredients.length} ingr</span>
                          <span>·</span>
                          <span>Prep {ci.item.prepTimeBatchMins}m</span>
                          <span>·</span>
                          <span>Shelf {ci.item.shelfLifeHours}h</span>
                          <span>·</span>
                          <span>{ci.item.dailyProjectedQty}/day</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums shrink-0">
                        <div className="text-right">
                          <div className="text-neutral-400 text-[10px] font-sans">Full Cost</div>
                          <div className="text-amber-700 dark:text-amber-400 font-semibold">
                            {formatMoney(ci.fullMakingCostPerItem, { currency })}
                          </div>
                        </div>
                        <ArrowRight className="w-3 h-3 text-neutral-300" />
                        <div className="text-right">
                          <div className="text-neutral-400 text-[10px] font-sans">Sell Price</div>
                          <div className="text-neutral-900 dark:text-white font-bold">
                            {formatMoney(ci.item.sellingPrice, { currency })}
                          </div>
                        </div>
                        <div className="text-right w-11">
                          <div className="text-neutral-400 text-[10px] font-sans">Margin</div>
                          <div
                            className={`font-bold ${
                              ci.actualMarginPct >= 30
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : ci.actualMarginPct >= 15
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {ci.actualMarginPct.toFixed(0)}%
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
                      </div>
                    </button>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-2 bg-neutral-50/70 dark:bg-[#11151C] border-t border-neutral-100 dark:border-[#222833] flex items-center justify-between text-[11px] font-mono text-neutral-500">
                <span>Sales: {formatMoney(sm.totalMonthlySales, { currency })}/mo ({sm.salesSharePct.toFixed(1)}%)</span>
                <span>Prep load: {(sm.dailyPrepMins / 60).toFixed(1)} hrs/day</span>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
