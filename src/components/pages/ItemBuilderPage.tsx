import React from 'react';
import { Plus, Trash2, Check, Sparkles, Clock, Package, Users, Layers } from 'lucide-react';
import type {
  ComputedBusinessOS,
  DietTag,
  MasterIngredient,
  MenuItemSpec,
  PackingCostLine,
  RecipeIngredientLine,
  StorageType,
} from '../../types/business';
import { currencySymbol, formatMoney, formatPct, uid } from '../../utils/format';

interface ItemBuilderPageProps {
  computed: ComputedBusinessOS;
  masterIngredients: MasterIngredient[];
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onAddNewItem: (subMenuId?: string) => void;
  onUpdateItem: (id: string, patch: Partial<MenuItemSpec>) => void;
  onDeleteItem: (id: string) => void;
}

const UNITS: Array<RecipeIngredientLine['unit']> = ['g', 'kg', 'ml', 'L', 'pc', 'bunch', 'pack'];

export const ItemBuilderPage: React.FC<ItemBuilderPageProps> = ({
  computed,
  masterIngredients,
  selectedItemId,
  onSelectItem,
  onAddNewItem,
  onUpdateItem,
  onDeleteItem,
}) => {
  const currency = computed.profile.currency;
  const sym = currencySymbol(currency);
  const selectedComputed =
    (selectedItemId && computed.itemsById[selectedItemId]) || computed.items[0] || null;

  if (!selectedComputed) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0E1116] p-8">
        <div className="text-center space-y-3 max-w-sm">
          <h2 className="text-base font-bold text-neutral-900 dark:text-white">No menu items yet</h2>
          <p className="text-xs text-neutral-500">
            Create your first menu item to calculate ingredients, batch yield, packing, prep time, shelf life, overhead count, and 30% margin price.
          </p>
          <button
            type="button"
            onClick={() => onAddNewItem()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add First Menu Item
          </button>
        </div>
      </div>
    );
  }

  const it = selectedComputed.item;
  const c = selectedComputed;

  const updateIngredientLine = (lineId: string, patch: Partial<RecipeIngredientLine>) => {
    const next = it.ingredients.map((l) => (l.id === lineId ? { ...l, ...patch } : l));
    onUpdateItem(it.id, { ingredients: next });
  };

  const addIngredientLine = () => {
    const next: RecipeIngredientLine[] = [
      ...it.ingredients,
      { id: uid('rl'), name: 'New Ingredient', qty: 100, unit: 'g', batchCost: 25, wastePct: 0 },
    ];
    onUpdateItem(it.id, { ingredients: next });
  };

  const removeIngredientLine = (lineId: string) => {
    onUpdateItem(it.id, { ingredients: it.ingredients.filter((l) => l.id !== lineId) });
  };

  const updatePackingLine = (pkId: string, patch: Partial<PackingCostLine>) => {
    const next = it.packingItems.map((p) => (p.id === pkId ? { ...p, ...patch } : p));
    onUpdateItem(it.id, { packingItems: next });
  };

  const addPackingLine = () => {
    onUpdateItem(it.id, {
      packingItems: [...it.packingItems, { id: uid('pk'), name: 'Carry bag / box', costPerItem: 2 }],
    });
  };

  const removePackingLine = (pkId: string) => {
    onUpdateItem(it.id, { packingItems: it.packingItems.filter((p) => p.id !== pkId) });
  };

  const costTotal = Math.max(0.01, c.fullMakingCostPerItem);

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#F6F7F9] dark:bg-[#0E1116]">
      {/* Left Item Picker Rail */}
      <aside className="w-[238px] shrink-0 h-full border-r border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] flex flex-col">
        <div className="p-3 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
            Menu Items ({computed.items.length})
          </span>
          <button
            type="button"
            onClick={() => onAddNewItem(it.subMenuId)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-[10px] font-semibold"
          >
            <Plus className="w-3 h-3" />
            New Item
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-2 space-y-3">
          {computed.subMenus.map((sm) => (
            <div key={sm.subMenu.id} className="space-y-1">
              <div className="flex items-center gap-1.5 px-2 text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                <span
                  className="w-2 h-2 rounded-[2px]"
                  style={{ backgroundColor: sm.subMenu.color }}
                />
                <span className="truncate">{sm.subMenu.name}</span>
              </div>
              {sm.items.map((row) => {
                const active = row.item.id === it.id;
                return (
                  <button
                    key={row.item.id}
                    type="button"
                    onClick={() => onSelectItem(row.item.id)}
                    className={`w-full px-2.5 py-2 rounded-lg text-left transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70'
                        : 'hover:bg-neutral-100 dark:hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                        {row.item.name}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                          row.actualMarginPct >= 30
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.actualMarginPct >= 15
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {row.actualMarginPct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 mt-0.5 tabular-nums">
                      <span>Cost {formatMoney(row.fullMakingCostPerItem, { currency })}</span>
                      <span>Sell {formatMoney(row.item.sellingPrice, { currency })}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      {/* Main Item Costing Workspace */}
      <div className="flex-1 h-full overflow-y-auto studio-scroll">
        <div className="max-w-[1160px] mx-auto px-5 py-5 grid grid-cols-1 xl:grid-cols-[1fr_330px] gap-5 items-start">
          {/* LEFT: Full Detailed Form */}
          <div className="space-y-4">
            {/* Header & Identity */}
            <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-[200px]">
                  <div className="text-[10px] font-mono text-neutral-400">
                    PAGE 04 · COMPLETE ITEM COSTING & RECIPE CARD
                  </div>
                  <input
                    type="text"
                    value={it.name}
                    aria-label="Menu item name"
                    onChange={(e) => onUpdateItem(it.id, { name: e.target.value })}
                    className="mt-0.5 w-full bg-transparent text-lg font-bold text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 rounded px-1 -mx-1"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteItem(it.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-[11px] font-medium hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Item
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Sub-Menu</span>
                  <select
                    value={it.subMenuId}
                    onChange={(e) => onUpdateItem(it.id, { subMenuId: e.target.value })}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C]"
                  >
                    {computed.subMenus.map((sm) => (
                      <option key={sm.subMenu.id} value={sm.subMenu.id}>
                        {sm.subMenu.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Diet Tag</span>
                  <select
                    value={it.diet}
                    onChange={(e) => onUpdateItem(it.id, { diet: e.target.value as DietTag })}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C]"
                  >
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                    <option value="vegan">Vegan</option>
                    <option value="egg">Egg</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Station</span>
                  <input
                    type="text"
                    value={it.station}
                    onChange={(e) => onUpdateItem(it.id, { station: e.target.value })}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Selling Unit</span>
                  <input
                    type="text"
                    value={it.unitLabel}
                    onChange={(e) => onUpdateItem(it.id, { unitLabel: e.target.value })}
                    placeholder="plate / pc / bowl"
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C]"
                  />
                </label>
              </div>
            </section>

            {/* 1. INGREDIENTS & INGREDIENT COST */}
            <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-900 dark:text-white">
                    1. Batch Ingredients & Ingredient Cost
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold tabular-nums text-amber-700 dark:text-amber-400">
                    Batch: {formatMoney(c.batchIngredientCost, { currency })}
                  </span>
                  <button
                    type="button"
                    onClick={addIngredientLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold"
                  >
                    <Plus className="w-3 h-3" />
                    Add Ingredient
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-[#242A35] text-[10px] font-medium text-neutral-500 uppercase">
                      <th className="text-left px-3 py-2">Ingredient (Link to Master)</th>
                      <th className="text-right px-2 py-2">Qty</th>
                      <th className="text-left px-2 py-2">Unit</th>
                      <th className="text-right px-2 py-2">Waste %</th>
                      <th className="text-right px-2 py-2">Cost ({sym})</th>
                      <th className="text-right px-2 py-2">Share</th>
                      <th className="px-2 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-[#1F2530]">
                    {c.ingredientLines.map(({ line, resolvedCost, sharePct, linkedIngredient }) => (
                      <tr key={line.id} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                        <td className="px-3 py-1.5 space-y-1">
                          <select
                            value={line.ingredientId ?? ''}
                            onChange={(e) => {
                              const mid = e.target.value || undefined;
                              const master = masterIngredients.find((m) => m.id === mid);
                              updateIngredientLine(line.id, {
                                ingredientId: mid,
                                name: master ? master.name : line.name,
                                unit: master ? master.unit : line.unit,
                              });
                            }}
                            className="w-full max-w-[210px] px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-[11px]"
                          >
                            <option value="">Custom (manual cost)</option>
                            {masterIngredients.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({sym}{m.packPrice}/{m.packUnit})
                              </option>
                            ))}
                          </select>
                          {!line.ingredientId && (
                            <input
                              type="text"
                              value={line.name}
                              onChange={(e) => updateIngredientLine(line.id, { name: e.target.value })}
                              className="w-full max-w-[210px] px-2 py-0.5 rounded border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#151A22] text-[11px]"
                            />
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <input
                            type="number"
                            step="5"
                            value={line.qty}
                            onChange={(e) => updateIngredientLine(line.id, { qty: Math.max(0, parseFloat(e.target.value) || 0) })}
                            className="w-16 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={line.unit}
                            onChange={(e) => updateIngredientLine(line.id, { unit: e.target.value as RecipeIngredientLine['unit'] })}
                            className="px-1.5 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono text-[11px]"
                          >
                            {UNITS.map((u) => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <input
                            type="number"
                            step="1"
                            value={line.wastePct}
                            onChange={(e) => updateIngredientLine(line.id, { wastePct: Math.max(0, Math.min(80, parseFloat(e.target.value) || 0)) })}
                            className="w-12 px-1 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {linkedIngredient ? (
                            <span className="font-semibold text-neutral-900 dark:text-white" title="Auto-calculated from Master Ingredient supplier price">
                              {formatMoney(resolvedCost, { currency })}
                            </span>
                          ) : (
                            <input
                              type="number"
                              step="0.5"
                              value={line.batchCost}
                              onChange={(e) => updateIngredientLine(line.id, { batchCost: Math.max(0, parseFloat(e.target.value) || 0) })}
                              className="w-16 px-1.5 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                            />
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums text-neutral-500">
                          {sharePct.toFixed(0)}%
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeIngredientLine(line.id)}
                            className="p-1 text-neutral-400 hover:text-red-600"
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

            {/* 2. HOW MANY ITEMS CAN BE MADE (BATCH YIELD) */}
            <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-900 dark:text-white">
                  2. Batch Yield — How Many Items Can Be Made
                </h2>
                <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {c.sellablePlatesPerBatch} full {it.unitLabel}s / batch
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Total Pieces Made</span>
                  <input
                    type="number"
                    min={1}
                    value={it.batchYieldCount}
                    onChange={(e) => onUpdateItem(it.id, { batchYieldCount: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums font-semibold"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Pieces / {it.unitLabel}</span>
                  <input
                    type="number"
                    min={1}
                    value={it.piecesPerServing}
                    onChange={(e) => onUpdateItem(it.id, { piecesPerServing: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Cooked Wt (g)</span>
                  <input
                    type="number"
                    step="50"
                    value={it.cookedYieldGrams}
                    onChange={(e) => onUpdateItem(it.id, { cookedYieldGrams: Math.max(0, parseFloat(e.target.value) || 0) })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-neutral-500">Extra Gas/Fuel ({sym})</span>
                  <input
                    type="number"
                    step="1"
                    value={it.batchExtraFuelCost}
                    onChange={(e) => onUpdateItem(it.id, { batchExtraFuelCost: Math.max(0, parseFloat(e.target.value) || 0) })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                  />
                </label>
                <div className="p-2 rounded-lg bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200/70 dark:border-teal-900/50">
                  <div className="text-[10px] text-teal-800 dark:text-teal-300">Cost / {it.pieceLabel}</div>
                  <div className="font-mono text-sm font-bold text-neutral-900 dark:text-white mt-0.5">
                    {formatMoney(c.costPerPiece, { currency })}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-neutral-500 font-mono tabular-nums flex flex-wrap gap-x-4">
                <span>Total batch cost: <strong>{formatMoney(c.batchTotalCost, { currency })}</strong></span>
                <span>Food making cost / {it.unitLabel}: <strong>{formatMoney(c.foodMakingCostPerItem, { currency })}</strong></span>
                {c.leftoverPieces > 0 && <span>Leftover: {c.leftoverPieces} {it.pieceLabel}s</span>}
              </div>
            </section>

            {/* 3. PACKING COST */}
            <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-orange-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-900 dark:text-white">
                    3. Packing Cost per {it.unitLabel}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-orange-700 dark:text-orange-400">
                    {formatMoney(c.packingCostPerItem, { currency })} / {it.unitLabel}
                  </span>
                  <button
                    type="button"
                    onClick={addPackingLine}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-neutral-200 dark:border-[#2C3442] text-[11px] font-medium hover:bg-neutral-50 dark:hover:bg-white/5"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                {it.packingItems.map((pk) => (
                  <div key={pk.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="text"
                      value={pk.name}
                      onChange={(e) => updatePackingLine(pk.id, { name: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C]"
                    />
                    <span className="text-[11px] font-mono text-neutral-400">{sym}</span>
                    <input
                      type="number"
                      step="0.5"
                      value={pk.costPerItem}
                      onChange={(e) => updatePackingLine(pk.id, { costPerItem: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="w-20 px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-right font-mono tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => removePackingLine(pk.id)}
                      className="p-1 text-neutral-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 4. PREP TIME, SHELF LIFE, MANPOWER & OVERHEAD COUNT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-900 dark:text-white">
                    4. Prep Time & Shelf Life
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Batch Prep (mins)</span>
                    <input
                      type="number"
                      min={0}
                      value={it.prepTimeBatchMins}
                      onChange={(e) => onUpdateItem(it.id, { prepTimeBatchMins: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Serve/Order (mins)</span>
                    <input
                      type="number"
                      min={0}
                      value={it.cookTimePerOrderMins}
                      onChange={(e) => onUpdateItem(it.id, { cookTimePerOrderMins: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Shelf Life (hours)</span>
                    <input
                      type="number"
                      min={1}
                      value={it.shelfLifeHours}
                      onChange={(e) => onUpdateItem(it.id, { shelfLifeHours: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Storage Mode</span>
                    <select
                      value={it.storageNote}
                      onChange={(e) => onUpdateItem(it.id, { storageNote: e.target.value as StorageType })}
                      className="mt-1 w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C]"
                    >
                      <option value="ambient">Ambient / Hot</option>
                      <option value="chilled">Chilled (0–4°C)</option>
                      <option value="frozen">Frozen (-18°C)</option>
                    </select>
                  </label>
                </div>
              </section>

              <section className="rounded-xl border border-neutral-200 dark:border-[#242A35] bg-white dark:bg-[#141820] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-red-500" />
                  <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-900 dark:text-white">
                    5. Manpower & Overhead Count
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Labor / item (blank=auto)</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder={c.laborCostPerItem.toFixed(2)}
                      value={it.manualLaborPerItem ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onUpdateItem(it.id, { manualLaborPerItem: raw === '' ? null : Math.max(0, parseFloat(raw) || 0) });
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Overhead / item (auto)</span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder={c.overheadCostPerItem.toFixed(2)}
                      value={it.manualOverheadPerItem ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onUpdateItem(it.id, { manualOverheadPerItem: raw === '' ? null : Math.max(0, parseFloat(raw) || 0) });
                      }}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Overhead Weight Factor</span>
                    <input
                      type="number"
                      step="0.1"
                      min={0.1}
                      value={it.overheadCountFactor}
                      onChange={(e) => onUpdateItem(it.id, { overheadCountFactor: Math.max(0.1, parseFloat(e.target.value) || 1) })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-neutral-500">Projected Sales / Day</span>
                    <input
                      type="number"
                      min={0}
                      value={it.dailyProjectedQty}
                      onChange={(e) => onUpdateItem(it.id, { dailyProjectedQty: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] font-mono tabular-nums font-semibold"
                    />
                  </label>
                </div>
              </section>
            </div>
          </div>

          {/* RIGHT: Sticky Full Cost Breakdown & 30% Margin Price Engine */}
          <div className="xl:sticky xl:top-5 space-y-4">
            <section className="rounded-2xl border-2 border-neutral-900 dark:border-white/25 bg-white dark:bg-[#141820] p-4 shadow-md space-y-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Full Making Cost / {it.unitLabel}
                </div>
                <div className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white mt-0.5">
                  {formatMoney(c.fullMakingCostPerItem, { currency })}
                </div>
                {/* Visual cost stack */}
                <div className="h-3 w-full rounded overflow-hidden flex bg-neutral-100 dark:bg-[#222833] mt-2">
                  <div style={{ width: `${(c.foodMakingCostPerItem / costTotal) * 100}%` }} className="bg-amber-500" title="Food" />
                  <div style={{ width: `${(c.packingCostPerItem / costTotal) * 100}%` }} className="bg-orange-500" title="Packing" />
                  <div style={{ width: `${(c.wasteCostPerItem / costTotal) * 100}%` }} className="bg-yellow-400" title="Waste" />
                  <div style={{ width: `${(c.laborCostPerItem / costTotal) * 100}%` }} className="bg-red-500" title="Manpower" />
                  <div style={{ width: `${(c.overheadCostPerItem / costTotal) * 100}%` }} className="bg-slate-500" title="Overhead" />
                </div>
              </div>

              <div className="space-y-1.5 text-xs font-mono tabular-nums pt-2 border-t border-neutral-100 dark:border-[#222833]">
                {[
                  { label: 'Food making cost', val: c.foodMakingCostPerItem, dot: 'bg-amber-500' },
                  { label: 'Packing cost', val: c.packingCostPerItem, dot: 'bg-orange-500' },
                  { label: 'Kitchen waste reserve', val: c.wasteCostPerItem, dot: 'bg-yellow-400' },
                  { label: 'Manpower share', val: c.laborCostPerItem, dot: 'bg-red-500' },
                  { label: 'Overhead count share', val: c.overheadCostPerItem, dot: 'bg-slate-500' },
                ].map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-sans text-neutral-600 dark:text-neutral-300">
                      <span className={`w-2 h-2 rounded-[2px] ${r.dot}`} />
                      <span>{r.label}</span>
                    </div>
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      {formatMoney(r.val, { currency })}
                    </span>
                  </div>
                ))}
              </div>

              {/* Target Margin Pricing Calculator (30% default!) */}
              <div className="pt-3 border-t border-neutral-200 dark:border-[#2A313D] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900 dark:text-white">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    Target Margin Pricing
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {it.targetMarginPct}%
                  </span>
                </div>

                <input
                  type="range"
                  min={10}
                  max={70}
                  step={1}
                  value={it.targetMarginPct}
                  onChange={(e) => onUpdateItem(it.id, { targetMarginPct: parseInt(e.target.value, 10) })}
                  className="w-full h-1.5 bg-neutral-200 dark:bg-[#2A3240] rounded-lg accent-emerald-600 cursor-pointer"
                />
                <div className="flex gap-1">
                  {[20, 30, 40, 50].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateItem(it.id, { targetMarginPct: m })}
                      className={`flex-1 py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                        it.targetMarginPct === m
                          ? 'bg-emerald-600 text-white'
                          : 'bg-neutral-100 dark:bg-[#1F2632] text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {m}%
                    </button>
                  ))}
                </div>

                {/* Recommended Selling Price with 30% Margin */}
                <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                      Suggested Price ({it.targetMarginPct}% margin)
                    </span>
                    <span className="font-mono text-lg font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                      {formatMoney(Math.ceil(c.suggestedPriceAtTargetMargin), { currency })}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-emerald-800/80 dark:text-emerald-300/80">
                    Exact: {formatMoney(c.suggestedPriceAtTargetMargin, { currency })} · Full cost ÷ (1 − {it.targetMarginPct}%)
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateItem(it.id, { sellingPrice: Math.ceil(c.suggestedPriceAtTargetMargin) })}
                    className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Apply {formatMoney(Math.ceil(c.suggestedPriceAtTargetMargin), { currency })} Selling Price
                  </button>
                </div>

                {/* Actual Selling Price Input */}
                <label className="block pt-1">
                  <span className="text-[11px] font-medium text-neutral-500">Your Actual Selling Price ({sym})</span>
                  <input
                    type="number"
                    step="1"
                    min={0}
                    value={it.sellingPrice}
                    onChange={(e) => onUpdateItem(it.id, { sellingPrice: Math.max(0, parseFloat(e.target.value) || 0) })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border-2 border-blue-500/70 bg-neutral-50 dark:bg-[#1C222C] font-mono text-base font-bold tabular-nums text-neutral-900 dark:text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-mono tabular-nums">
                  <div className="p-2 rounded-lg bg-neutral-50 dark:bg-[#1B202A]">
                    <div className="font-sans text-[10px] text-neutral-500">Actual Net Margin</div>
                    <div
                      className={`text-sm font-bold mt-0.5 ${
                        c.actualMarginPct >= it.targetMarginPct
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : c.actualMarginPct >= 15
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatPct(c.actualMarginPct)}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-neutral-50 dark:bg-[#1B202A]">
                    <div className="font-sans text-[10px] text-neutral-500">Net Profit / {it.unitLabel}</div>
                    <div
                      className={`text-sm font-bold mt-0.5 ${
                        c.actualProfitPerItem >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatMoney(c.actualProfitPerItem, { currency })}
                    </div>
                  </div>
                </div>

                {/* Monthly Impact */}
                <div className="pt-2 border-t border-neutral-100 dark:border-[#222833] text-[11px] font-mono tabular-nums space-y-1">
                  <div className="flex justify-between">
                    <span className="font-sans text-neutral-500">Monthly Qty ({it.dailyProjectedQty}/day)</span>
                    <span>{c.monthlyQty.toLocaleString()} {it.unitLabel}s</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-neutral-500">Monthly Sales</span>
                    <span>{formatMoney(c.monthlyRevenue, { currency })}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="font-sans text-neutral-800 dark:text-neutral-200">Monthly Net Profit</span>
                    <span className={c.monthlyProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                      {formatMoney(c.monthlyProfit, { currency })}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
