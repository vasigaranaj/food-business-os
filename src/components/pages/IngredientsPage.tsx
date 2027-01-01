import React, { useState } from 'react';
import { Plus, Trash2, AlertTriangle, Search } from 'lucide-react';
import type { ComputedBusinessOS, MasterIngredient, StorageType } from '../../types/business';
import { currencySymbol, formatMoney } from '../../utils/format';

interface IngredientsPageProps {
  computed: ComputedBusinessOS;
  onAddIngredient: () => void;
  onUpdateIngredient: (id: string, patch: Partial<MasterIngredient>) => void;
  onDeleteIngredient: (id: string) => void;
}

export const IngredientsPage: React.FC<IngredientsPageProps> = ({
  computed,
  onAddIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
}) => {
  const currency = computed.profile.currency;
  const sym = currencySymbol(currency);
  const [query, setQuery] = useState('');

  const rows = computed.ingredientUsage.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.ingredient.name.toLowerCase().includes(q) ||
      u.ingredient.supplier.toLowerCase().includes(q) ||
      u.ingredient.category.toLowerCase().includes(q)
    );
  });

  const totalMonthlySpend = computed.ingredientUsage.reduce((s, u) => s + u.monthlySpend, 0);
  const lowStockCount = computed.ingredientUsage.filter((u) => u.needsReorder).length;

  return (
    <div className="flex-1 h-full overflow-y-auto studio-scroll bg-[#F6F7F9] dark:bg-[#0E1116]">
      <div className="max-w-[1360px] mx-auto px-5 py-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-neutral-500">
              PAGE 05 · MASTER INGREDIENTS & INVENTORY
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white mt-0.5">
              Supplier Prices, Stock Days & Live Cost Sync
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Edit a supplier pack price once here — every dish linked to that ingredient updates its making cost and 30% selling price instantaneously.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddIngredient}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Master Ingredient
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Tracked Ingredients</div>
            <div className="font-mono text-xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
              {computed.ingredientUsage.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Est. Monthly Spend</div>
            <div className="font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
              {formatMoney(totalMonthlySpend, { currency, compact: true })}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820]">
            <div className="text-[11px] text-neutral-500">Low Stock Alerts</div>
            <div
              className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
                lowStockCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {lowStockCount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] flex items-center">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter ingredient or supplier..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs"
              />
            </div>
          </div>
        </div>

        {/* Editable Ledger Table */}
        <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-semibold uppercase text-neutral-500">
                  <th className="text-left px-3 py-2.5">Ingredient</th>
                  <th className="text-left px-2 py-2.5">Supplier</th>
                  <th className="text-right px-2 py-2.5">Pack Price ({sym})</th>
                  <th className="text-right px-2 py-2.5">Pack Size</th>
                  <th className="text-right px-2 py-2.5">Waste %</th>
                  <th className="text-right px-2 py-2.5">In Stock</th>
                  <th className="text-right px-2 py-2.5">Daily Use</th>
                  <th className="text-right px-2 py-2.5">Days Left</th>
                  <th className="text-right px-2 py-2.5">Shelf (d)</th>
                  <th className="text-left px-2 py-2.5">Storage</th>
                  <th className="text-right px-2 py-2.5">Monthly Spend</th>
                  <th className="px-2 py-2.5 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                {rows.map((u) => {
                  const ing = u.ingredient;
                  return (
                    <tr key={ing.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={ing.name}
                          onChange={(e) => onUpdateIngredient(ing.id, { name: e.target.value })}
                          className="w-36 bg-transparent font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500/40 rounded px-1 -mx-1"
                        />
                        {u.usedInItems.length > 0 && (
                          <div className="text-[10px] text-neutral-400 truncate max-w-[160px]">
                            Used in: {u.usedInItems.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={ing.supplier}
                          onChange={(e) => onUpdateIngredient(ing.id, { supplier: e.target.value })}
                          className="w-28 px-1.5 py-1 rounded border border-transparent hover:border-neutral-300 dark:hover:border-[#303949] bg-transparent text-[11px]"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          step="1"
                          value={ing.packPrice}
                          onChange={(e) => onUpdateIngredient(ing.id, { packPrice: Math.max(0, parseFloat(e.target.value) || 0) })}
                          className="w-16 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono font-semibold tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-neutral-500">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            value={ing.packSize}
                            onChange={(e) => onUpdateIngredient(ing.id, { packSize: Math.max(0.1, parseFloat(e.target.value) || 1) })}
                            className="w-14 px-1 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                          />
                          <span>{ing.unit}</span>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={ing.wastePct}
                          onChange={(e) => onUpdateIngredient(ing.id, { wastePct: Math.max(0, Math.min(80, parseFloat(e.target.value) || 0)) })}
                          className="w-11 px-1 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={ing.currentStockQty}
                          onChange={(e) => onUpdateIngredient(ing.id, { currentStockQty: Math.max(0, parseFloat(e.target.value) || 0) })}
                          className="w-16 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                        {u.dailyQtyUsed > 0 ? `${u.dailyQtyUsed.toFixed(0)} ${ing.unit}` : '—'}
                      </td>
                      <td
                        className={`px-2 py-2 text-right font-mono tabular-nums font-semibold ${
                          u.needsReorder ? 'text-red-600 dark:text-red-400' : 'text-neutral-700 dark:text-neutral-200'
                        }`}
                      >
                        {u.daysOfStockLeft !== null ? (
                          <span className="inline-flex items-center gap-1 justify-end">
                            {u.needsReorder && <AlertTriangle className="w-3 h-3" />}
                            {u.daysOfStockLeft.toFixed(1)}d
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <input
                          type="number"
                          value={ing.shelfLifeDays}
                          onChange={(e) => onUpdateIngredient(ing.id, { shelfLifeDays: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                          className="w-12 px-1 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={ing.storage}
                          onChange={(e) => onUpdateIngredient(ing.id, { storage: e.target.value as StorageType })}
                          className="px-1.5 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-[11px]"
                        >
                          <option value="ambient">Ambient</option>
                          <option value="chilled">Chilled</option>
                          <option value="frozen">Frozen</option>
                        </select>
                      </td>
                      <td className="px-2 py-2 text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                        {formatMoney(u.monthlySpend, { currency })}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteIngredient(ing.id)}
                          className="p-1 text-neutral-400 hover:text-red-600"
                          title="Delete ingredient"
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
      </div>
    </div>
  );
};
