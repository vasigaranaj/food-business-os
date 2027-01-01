import React from 'react';
import {
  PanelRightClose,
  Plus,
  Trash2,
  Copy,
  Unlink,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import type {
  EvaluationResult,
  ExpenseCategory,
  FlowEdge,
  FlowNode,
  GroupCategory,
  IngredientItem,
  MathOp,
  NodeData,
  NodeGroup,
  OfferType,
  SubLineItem,
} from '../types/flow';
import {
  COLOR_SWATCHES,
  EXPENSE_CATEGORY_LABELS,
  MATH_OP_LABELS,
  NODE_TYPE_META,
} from '../engine/nodeDefs';
import { currencySymbol, formatMoney, formatPayback, formatPct, roundPenny, uid } from '../utils/format';

interface InspectorPanelProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups: NodeGroup[];
  evaluation: EvaluationResult;
  currency: string;
  selectedNode: FlowNode | null;
  selectedEdge: FlowEdge | null;
  onClose: () => void;
  onSelectNode: (id: string | null) => void;
  onUpdateNode: (id: string, patch: Partial<FlowNode>) => void;
  onUpdateNodeData: (id: string, dataPatch: Partial<NodeData>) => void;
  onDuplicateNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onUpdateEdge: (id: string, patch: Partial<FlowEdge>) => void;
  onDeleteEdge: (id: string) => void;
  onAssignNodeGroup: (nodeId: string, groupId: string | undefined) => void;
  onCreateGroup: (name: string, color: string, category: GroupCategory) => string;
  onToggleGroup: (groupId: string) => void;
  onUpdateGroup: (groupId: string, patch: Partial<NodeGroup>) => void;
}

function NumberField({
  label,
  value,
  onChange,
  step = '0.01',
  prefix,
  suffix,
  min,
}: {
  label: string;
  value: number | undefined;
  onChange: (val: number) => void;
  step?: string;
  prefix?: string;
  suffix?: string;
  min?: number;
}) {
  return (
    <label className="block">
      <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
        {label}
      </span>
      <div className="relative flex items-center">
        {prefix && (
          <span className="absolute left-2.5 text-[11px] font-mono text-neutral-400 pointer-events-none">
            {prefix}
          </span>
        )}
        <input
          type="number"
          step={step}
          min={min}
          value={value ?? 0}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className={`w-full py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 ${
            prefix ? 'pl-6' : 'pl-2.5'
          } ${suffix ? 'pr-7' : 'pr-2.5'}`}
        />
        {suffix && (
          <span className="absolute right-2.5 text-[11px] font-mono text-neutral-400 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  nodes,
  edges,
  groups,
  evaluation,
  currency,
  selectedNode,
  selectedEdge,
  onClose,
  onSelectNode,
  onUpdateNode,
  onUpdateNodeData,
  onDuplicateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
  onAssignNodeGroup,
  onCreateGroup,
  onToggleGroup,
  onUpdateGroup,
}) => {
  const sym = currencySymbol(currency);

  // 1. Selected Wire Inspector
  if (selectedEdge) {
    const src = nodes.find((n) => n.id === selectedEdge.sourceId);
    const dst = nodes.find((n) => n.id === selectedEdge.targetId);
    const val = evaluation.edgeValues[selectedEdge.id] ?? 0;
    const split = selectedEdge.splitPercent ?? 100;

    return (
      <aside className="w-[304px] shrink-0 h-full bg-white dark:bg-[#141820] border-l border-neutral-200 dark:border-[#242A35] flex flex-col z-20">
        <div className="px-4 py-3 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between">
          <span className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
            Connection
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto studio-scroll flex-1">
          <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#2A313D] space-y-2">
            <div className="flex items-center gap-2 text-xs text-neutral-800 dark:text-neutral-100 font-medium">
              <span className="truncate">{src?.title ?? 'Source'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <span className="truncate">{dst?.title ?? 'Target'}</span>
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
              {selectedEdge.sourcePort} → {selectedEdge.targetPort}
            </div>
            <div className="pt-2 border-t border-neutral-200 dark:border-[#2A313D] flex justify-between items-baseline">
              <span className="text-[11px] text-neutral-500">Flowing value</span>
              <span className="font-mono text-base font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {formatMoney(val, { currency })}
              </span>
            </div>
          </div>

          <div>
            <NumberField
              label="Split / Allocation % (e.g., 40% to Delivery)"
              value={split}
              step="1"
              min={0}
              suffix="%"
              onChange={(v) => onUpdateEdge(selectedEdge.id, { splitPercent: Math.max(0, Math.min(200, v)) })}
            />
            <div className="flex gap-1.5 mt-2">
              {[25, 40, 50, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onUpdateEdge(selectedEdge.id, { splitPercent: pct })}
                  className={`flex-1 py-1 text-[11px] font-mono rounded border transition-colors ${
                    split === pct
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white'
                      : 'border-neutral-200 dark:border-[#2C3442] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-white/5'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDeleteEdge(selectedEdge.id)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium transition-colors"
          >
            <Unlink className="w-3.5 h-3.5" />
            Unplug Wire
          </button>
        </div>
      </aside>
    );
  }

  // 2. Empty Selection -> Executive Penny Summary
  if (!selectedNode) {
    const hub = evaluation.primaryHub;
    const roi = evaluation.primaryRoi;

    const rev = hub?.netRevenue ?? 0;
    const foodPct = rev > 0 ? (hub!.cogsTotal / rev) * 100 : 0;
    const laborPct = rev > 0 ? (hub!.laborTotal / rev) * 100 : 0;
    const otherExpPct = rev > 0 ? ((hub!.operatingExpensesTotal - hub!.laborTotal) / rev) * 100 : 0;
    const taxDnAPct = rev > 0 ? ((hub!.depreciation + hub!.interest + hub!.taxAmount) / rev) * 100 : 0;
    const netPct = rev > 0 ? (hub!.netProfit / rev) * 100 : 0;

    return (
      <aside className="w-[304px] shrink-0 h-full bg-white dark:bg-[#141820] border-l border-neutral-200 dark:border-[#242A35] flex flex-col z-20">
        <div className="px-4 py-3 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between">
          <span className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
            Profit Snapshot
          </span>
          <button
            type="button"
            onClick={onClose}
            title="Hide inspector"
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-5 overflow-y-auto studio-scroll flex-1">
          {hub ? (
            <>
              <div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Monthly Net Profit
                </div>
                <div
                  className={`font-mono text-2xl font-semibold tabular-nums tracking-tight mt-0.5 ${
                    hub.netProfit >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatMoney(hub.netProfit, { currency })}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 font-mono tabular-nums">
                  <span>{formatPct(hub.netMarginPct)} margin</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatMoney(hub.netProfit * 12, { currency, compact: true })}/yr</span>
                </div>
              </div>

              {/* Core Grid */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-neutral-100 dark:border-[#222833]">
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Net Revenue</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 mt-0.5">
                    {formatMoney(hub.netRevenue, { currency })}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">EBITDA</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 mt-0.5">
                    {formatMoney(hub.ebitda, { currency })}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Prime Cost</div>
                  <div
                    className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${
                      hub.primeCostPct > 65
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-neutral-900 dark:text-neutral-100'
                    }`}
                  >
                    {formatPct(hub.primeCostPct)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">Annual ROI</div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 mt-0.5">
                    {roi ? formatPct(roi.annualRoiPct) : '—'}
                  </div>
                </div>
              </div>

              {/* Every $1.00 Earned Breakdown */}
              <div className="pt-3 border-t border-neutral-100 dark:border-[#222833]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                    Where every {sym}1.00 goes
                  </span>
                  <span className="font-mono text-[10px] text-neutral-400">100.0¢</span>
                </div>

                <div className="h-3 w-full rounded overflow-hidden flex bg-neutral-100 dark:bg-neutral-800 mb-3">
                  <div style={{ width: `${Math.max(0, foodPct)}%` }} className="bg-amber-500" />
                  <div style={{ width: `${Math.max(0, laborPct)}%` }} className="bg-red-500" />
                  <div style={{ width: `${Math.max(0, otherExpPct)}%` }} className="bg-slate-500" />
                  <div style={{ width: `${Math.max(0, taxDnAPct)}%` }} className="bg-violet-500" />
                  {netPct > 0 && (
                    <div style={{ width: `${Math.max(0, netPct)}%` }} className="bg-emerald-500" />
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  {[
                    { label: 'Food Cost (COGS)', color: 'bg-amber-500', cents: foodPct, amt: hub.cogsTotal },
                    { label: 'Labor & Payroll', color: 'bg-red-500', cents: laborPct, amt: hub.laborTotal },
                    {
                      label: 'Rent, Fees & Ops',
                      color: 'bg-slate-500',
                      cents: otherExpPct,
                      amt: hub.operatingExpensesTotal - hub.laborTotal,
                    },
                    {
                      label: 'D&A, Interest & Tax',
                      color: 'bg-violet-500',
                      cents: taxDnAPct,
                      amt: hub.depreciation + hub.interest + hub.taxAmount,
                    },
                    {
                      label: 'Net Profit Kept',
                      color: hub.netProfit >= 0 ? 'bg-emerald-500' : 'bg-red-600',
                      cents: netPct,
                      amt: hub.netProfit,
                    },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-[2px] shrink-0 ${row.color}`} />
                        <span className="text-neutral-600 dark:text-neutral-300 truncate">
                          {row.label}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-neutral-900 dark:text-neutral-100 shrink-0">
                        {row.cents.toFixed(1)}¢
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Focus Priorities */}
              <div className="pt-3 border-t border-neutral-100 dark:border-[#222833] space-y-2">
                <div className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                  Where to focus
                </div>
                {evaluation.focusAlerts.length > 0 ? (
                  evaluation.focusAlerts.slice(0, 3).map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => alert.nodeId && onSelectNode(alert.nodeId)}
                      className="w-full text-left p-2.5 rounded-lg border border-neutral-200 dark:border-[#28303E] hover:bg-neutral-50 dark:hover:bg-[#1B202A] transition-colors"
                    >
                      <div className="flex items-start gap-2">
                        {alert.severity === 'good' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                        ) : alert.severity === 'high' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                        ) : (
                          <TrendingUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-neutral-900 dark:text-neutral-100">
                            {alert.title}
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug mt-0.5">
                            {alert.detail}
                          </p>
                          <div className="text-[10px] font-mono tabular-nums text-neutral-700 dark:text-neutral-300 mt-1">
                            {alert.severity === 'good' ? 'Kept' : 'Est. impact'}:{' '}
                            {formatMoney(alert.impactPerMonth, { currency })}/mo
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Connect menu items and expenses to see profit optimization priorities.
                  </p>
                )}
              </div>

              {roi && (
                <div className="pt-3 border-t border-neutral-100 dark:border-[#222833] text-xs flex justify-between items-center">
                  <span className="text-neutral-500 dark:text-neutral-400">Payback period</span>
                  <span className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                    {formatPayback(roi.paybackMonths)}
                  </span>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Add a <strong>Business Hub</strong> node to your canvas and plug in your revenue,
              menu items, and expense blocks to see live penny-by-penny profit breakdown.
            </p>
          )}
        </div>
      </aside>
    );
  }

  // 3. Selected Node Inspector
  const meta = NODE_TYPE_META[selectedNode.type];
  const d = selectedNode.data;
  const ev = evaluation.nodes[selectedNode.id];
  const incomingEdges = edges.filter((e) => e.targetId === selectedNode.id);
  const outgoingEdges = edges.filter((e) => e.sourceId === selectedNode.id);

  const updateIngredient = (id: string, patch: Partial<IngredientItem>) => {
    const next = (d.ingredients ?? []).map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onUpdateNodeData(selectedNode.id, { ingredients: next });
  };

  const addIngredient = () => {
    const next = [
      ...(d.ingredients ?? []),
      { id: uid('ing'), name: 'Ingredient', cost: 0.5, unit: '50g' },
    ];
    onUpdateNodeData(selectedNode.id, { ingredients: next });
  };

  const removeIngredient = (id: string) => {
    onUpdateNodeData(selectedNode.id, {
      ingredients: (d.ingredients ?? []).filter((item) => item.id !== id),
    });
  };

  const updateSubItem = (id: string, patch: Partial<SubLineItem>) => {
    const next = (d.subItems ?? []).map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onUpdateNodeData(selectedNode.id, { subItems: next });
  };

  const addSubItem = () => {
    const next = [...(d.subItems ?? []), { id: uid('sub'), name: 'Cost item', amount: 250 }];
    onUpdateNodeData(selectedNode.id, { subItems: next, useSubItems: true });
  };

  const removeSubItem = (id: string) => {
    onUpdateNodeData(selectedNode.id, {
      subItems: (d.subItems ?? []).filter((item) => item.id !== id),
    });
  };

  return (
    <aside className="w-[304px] shrink-0 h-full bg-white dark:bg-[#141820] border-l border-neutral-200 dark:border-[#242A35] flex flex-col z-20">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
            style={{ backgroundColor: selectedNode.color }}
          />
          <span className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100 truncate">
            {meta.label}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicateNode(selectedNode.id)}
            title="Duplicate"
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-500"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteNode(selectedNode.id)}
            title="Delete node"
            className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-neutral-500 hover:text-red-600"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Hide inspector"
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-400"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-4">
        {/* Title & Accent Color */}
        <div className="space-y-2.5">
          <label className="block">
            <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
              Block Name
            </span>
            <input
              type="text"
              value={selectedNode.title}
              onChange={(e) => onUpdateNode(selectedNode.id, { title: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs font-medium text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </label>

          <div className="flex items-center gap-1.5">
            {COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => onUpdateNode(selectedNode.id, { color: hex })}
                style={{ backgroundColor: hex }}
                aria-label={`Set accent color ${hex}`}
                className={`w-5 h-5 rounded-md transition-transform ${
                  selectedNode.color === hex
                    ? 'ring-2 ring-offset-2 ring-neutral-900 dark:ring-white dark:ring-offset-[#141820] scale-105'
                    : 'hover:scale-105 opacity-80'
                }`}
              />
            ))}
          </div>

          {/* Group / Category Assignment */}
          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Group / Category
              </span>
              <button
                type="button"
                onClick={() => {
                  const defaultCat: GroupCategory =
                    selectedNode.type === 'ingredient'
                      ? 'ingredients'
                      : selectedNode.type === 'batch_prep'
                        ? 'prep'
                        : selectedNode.type === 'portion_plate'
                          ? 'plate'
                          : selectedNode.type === 'expense'
                            ? 'overhead'
                            : selectedNode.type === 'offer'
                              ? 'promo'
                              : selectedNode.type === 'business_hub' || selectedNode.type === 'roi'
                                ? 'profit'
                                : 'sales';
                  const newId = onCreateGroup(`${selectedNode.title} Group`, selectedNode.color || '#2563EB', defaultCat);
                  onAssignNodeGroup(selectedNode.id, newId);
                }}
                className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                + New group
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={selectedNode.groupId ?? ''}
                onChange={(e) => onAssignNodeGroup(selectedNode.id, e.target.value || undefined)}
                className="flex-1 min-w-0 px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100"
              >
                <option value="">Ungrouped</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              {selectedNode.groupId && (() => {
                const grp = groups.find((g) => g.id === selectedNode.groupId);
                if (!grp) return null;
                return (
                  <button
                    type="button"
                    onClick={() => onToggleGroup(grp.id)}
                    className="px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5 whitespace-nowrap"
                  >
                    {grp.collapsed ? 'Expand' : 'Collapse'}
                  </button>
                );
              })()}
            </div>
            {selectedNode.groupId && (() => {
              const grp = groups.find((g) => g.id === selectedNode.groupId);
              if (!grp) return null;
              return (
                <div className="flex items-center gap-1 pt-0.5">
                  <input
                    type="text"
                    value={grp.name}
                    onChange={(e) => onUpdateGroup(grp.id, { name: e.target.value })}
                    aria-label="Edit group name"
                    className="flex-1 min-w-0 px-2 py-1 rounded border border-neutral-200 dark:border-[#2C3442] bg-white dark:bg-[#171B22] text-[11px] text-neutral-700 dark:text-neutral-200"
                  />
                  <input
                    type="color"
                    value={grp.color}
                    onChange={(e) => onUpdateGroup(grp.id, { color: e.target.value })}
                    aria-label="Edit group color"
                    className="w-6 h-6 rounded border border-neutral-200 dark:border-[#2C3442] cursor-pointer bg-transparent p-0"
                  />
                </div>
              );
            })()}
          </div>
        </div>

        <div className="h-px bg-neutral-100 dark:bg-[#222833]" />

        {/* Type-specific Controls */}
        {selectedNode.type === 'ingredient' && (
          <div className="space-y-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Quantity Label
              </span>
              <input
                type="text"
                value={d.purchaseQtyLabel ?? ''}
                placeholder="e.g., 1 kg, 40 g, 1 bunch"
                onChange={(e) => onUpdateNodeData(selectedNode.id, { purchaseQtyLabel: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label="Total Cost"
                prefix={sym}
                step="0.5"
                min={0}
                value={d.ingredientCost}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { ingredientCost: v })}
              />
              <NumberField
                label="Weight (grams)"
                suffix="g"
                step="5"
                min={0}
                value={d.weightGrams}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { weightGrams: v })}
              />
            </div>

            <NumberField
              label="Trim / Prep Waste %"
              suffix="%"
              step="1"
              min={0}
              value={d.wastePct}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { wastePct: Math.max(0, Math.min(90, v)) })}
            />

            {(d.weightGrams ?? 0) > 0 && (
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#28303E] text-[11px] font-mono tabular-nums space-y-1">
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Usable weight</span>
                  <span>
                    {Math.round((d.weightGrams ?? 0) * (1 - (d.wastePct ?? 0) / 100)).toLocaleString()}g
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Cost per 100g</span>
                  <span>
                    {formatMoney(
                      ((d.ingredientCost ?? 0) /
                        Math.max(1, (d.weightGrams ?? 1) * (1 - (d.wastePct ?? 0) / 100))) *
                        100,
                      { currency }
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedNode.type === 'batch_prep' && (
          <div className="space-y-3">
            <NumberField
              label="Actual Cooked Yield (grams)"
              suffix="g"
              step="25"
              min={0}
              value={d.yieldGramsOverride ?? ev?.batchComputed?.actualYieldGrams ?? 0}
              onChange={(v) =>
                onUpdateNodeData(selectedNode.id, { yieldGramsOverride: v > 0 ? v : null })
              }
            />
            <button
              type="button"
              onClick={() => onUpdateNodeData(selectedNode.id, { yieldGramsOverride: null })}
              className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
            >
              Auto-use sum of raw ingredient weights
            </button>

            <NumberField
              label="Extra Batch Cost (fuel / oil / spice)"
              prefix={sym}
              step="1"
              min={0}
              value={d.batchExtraCost}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { batchExtraCost: v })}
            />

            {ev?.batchComputed && (
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#28303E] space-y-2 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Total Making Cost</span>
                  <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                    {formatMoney(ev.batchComputed.totalBatchCost, { currency })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Raw → Cooked Yield</span>
                  <span>
                    {Math.round(ev.batchComputed.rawWeightGrams).toLocaleString()}g →{' '}
                    {Math.round(ev.batchComputed.actualYieldGrams).toLocaleString()}g
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Cooking Shrinkage</span>
                  <span className={ev.batchComputed.shrinkagePct > 15 ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''}>
                    {ev.batchComputed.shrinkagePct.toFixed(1)}% ({Math.round(ev.batchComputed.shrinkageGrams)}g)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Cost per Gram / 100g</span>
                  <span>
                    {ev.batchComputed.costPerGram.toFixed(3)} · {formatMoney(ev.batchComputed.costPer100g, { currency })}
                  </span>
                </div>

                {ev.batchComputed.ingredients.length > 0 && (
                  <div className="pt-2 border-t border-neutral-200 dark:border-[#2C3442] space-y-1.5">
                    <div className="font-sans font-semibold text-neutral-700 dark:text-neutral-200">
                      Ingredient Cost Share
                    </div>
                    {ev.batchComputed.ingredients.map((item, idx) => (
                      <button
                        key={item.nodeId ?? idx}
                        type="button"
                        onClick={() => item.nodeId && onSelectNode(item.nodeId)}
                        className="w-full text-left space-y-0.5 hover:opacity-80"
                      >
                        <div className="flex justify-between gap-2 text-[10px]">
                          <span className="font-sans truncate text-neutral-700 dark:text-neutral-300">
                            {item.name}
                          </span>
                          <span className="shrink-0">
                            {formatMoney(item.cost, { currency })} ({item.sharePct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${Math.max(2, item.sharePct)}%` }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {selectedNode.type === 'portion_plate' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  Piece Name
                </span>
                <input
                  type="text"
                  value={d.pieceLabel ?? 'pc'}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { pieceLabel: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100"
                />
              </label>
              <NumberField
                label="Target Grams / Piece"
                suffix="g"
                step="0.5"
                min={1}
                value={d.targetGramsPerPiece}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { targetGramsPerPiece: Math.max(1, v) })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Min Range (g)"
                suffix="g"
                step="0.5"
                min={1}
                value={d.minGramsPerPiece}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { minGramsPerPiece: Math.max(1, v) })}
              />
              <NumberField
                label="Max Range (g)"
                suffix="g"
                step="0.5"
                min={1}
                value={d.maxGramsPerPiece}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { maxGramsPerPiece: Math.max(1, v) })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Pieces / Plate"
                step="1"
                min={1}
                value={d.piecesPerPlate}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { piecesPerPlate: Math.max(1, Math.round(v)) })}
              />
              <NumberField
                label="Selling Price / Plate"
                prefix={sym}
                step="1"
                min={0}
                value={d.plateSellPrice}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { plateSellPrice: v })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Plates Sold / Day"
                step="1"
                min={0}
                value={d.dailyPlates}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { dailyPlates: Math.max(0, v) })}
              />
              <label className="block">
                <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  Round Plate Cost
                </span>
                <select
                  value={d.roundStep ?? 0}
                  onChange={(e) =>
                    onUpdateNodeData(selectedNode.id, { roundStep: parseFloat(e.target.value) })
                  }
                  className="w-full px-2 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs font-mono text-neutral-900 dark:text-neutral-100"
                >
                  <option value={0}>Exact</option>
                  <option value={0.5}>Nearest 0.50</option>
                  <option value={1}>Nearest 1.00</option>
                </select>
              </label>
            </div>

            {/* Extra Per-Plate Add-ons (Maida, Chutney, Gas, Box) */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                  Per-Plate Add-ons (Maida, Gas, Box)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = [
                      ...(d.extraPerPlateItems ?? []),
                      { id: uid('ex'), name: 'Maida / chutney', cost: 2, unit: '1 plate' },
                    ];
                    onUpdateNodeData(selectedNode.id, { extraPerPlateItems: next });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>
              {(d.extraPerPlateItems ?? []).map((ex) => (
                <div key={ex.id} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={ex.name}
                    onChange={(e) => {
                      const next = (d.extraPerPlateItems ?? []).map((i) =>
                        i.id === ex.id ? { ...i, name: e.target.value } : i
                      );
                      onUpdateNodeData(selectedNode.id, { extraPerPlateItems: next });
                    }}
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-neutral-900 dark:text-neutral-100"
                  />
                  <input
                    type="number"
                    step="0.25"
                    value={ex.cost}
                    onChange={(e) => {
                      const next = (d.extraPerPlateItems ?? []).map((i) =>
                        i.id === ex.id ? { ...i, cost: parseFloat(e.target.value) || 0 } : i
                      );
                      onUpdateNodeData(selectedNode.id, { extraPerPlateItems: next });
                    }}
                    className="w-[68px] px-1.5 py-1 text-[11px] font-mono tabular-nums text-right rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-neutral-900 dark:text-neutral-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (d.extraPerPlateItems ?? []).filter((i) => i.id !== ex.id);
                      onUpdateNodeData(selectedNode.id, { extraPerPlateItems: next });
                    }}
                    className="p-1 text-neutral-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            {ev?.portionComputed && (
              <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#28303E] space-y-1.5 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Yield from batch</span>
                  <span className="font-semibold">
                    {ev.portionComputed.piecesMade} {ev.portionComputed.pieceLabel}s ({ev.portionComputed.leftoverGrams}g left)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Cost per {ev.portionComputed.pieceLabel}</span>
                  <span>{formatMoney(ev.portionComputed.costPerPiece, { currency })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Filling cost / plate</span>
                  <span>
                    {formatMoney(ev.portionComputed.fillingCostPerPlate, { currency })}
                    {ev.portionComputed.roundedFillingCostPerPlate !== ev.portionComputed.fillingCostPerPlate
                      ? ` (rnd ${formatMoney(ev.portionComputed.roundedFillingCostPerPlate, { currency })})`
                      : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Full plates / batch</span>
                  <span>
                    {ev.portionComputed.platesPerBatch} (+{ev.portionComputed.leftoverPieces} pc)
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-neutral-200 dark:border-[#2C3442]">
                  <span className="font-sans text-neutral-700 dark:text-neutral-200 font-semibold">
                    Gross profit / plate
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatMoney(ev.portionComputed.grossProfitPerPlate, { currency })}
                  </span>
                </div>
                <div className="flex justify-between text-[10px] text-neutral-500">
                  <span className="font-sans">
                    Range {ev.portionComputed.minGrams}–{ev.portionComputed.maxGrams}g yield
                  </span>
                  <span>
                    {ev.portionComputed.piecesAtMin} → {ev.portionComputed.piecesAtMax} pcs
                  </span>
                </div>
                {ev.portionComputed.monthlyVarianceCost > 0 && (
                  <div className="text-[10px] text-amber-700 dark:text-amber-400 pt-1">
                    Over-stuffing at {ev.portionComputed.maxGrams}g costs +{formatMoney(ev.portionComputed.monthlyVarianceCost, { currency })}/mo
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {selectedNode.type === 'menu_item' && (
          <div className="space-y-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Category
              </span>
              <input
                type="text"
                value={d.category ?? ''}
                onChange={(e) => onUpdateNodeData(selectedNode.id, { category: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <NumberField
                label="Sell Price"
                prefix={sym}
                value={d.sellPrice}
                step="0.05"
                min={0}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { sellPrice: v })}
              />
              <NumberField
                label="Monthly Qty"
                value={d.monthlyQty}
                step="10"
                min={0}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { monthlyQty: Math.round(v) })}
              />
            </div>

            {ev?.menuComputed && (
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#28303E] grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                <div>
                  <div className="text-neutral-400 font-sans">Unit Food Cost</div>
                  <div className="font-semibold text-amber-700 dark:text-amber-400">
                    {formatMoney(ev.menuComputed.unitCost, { currency })} ({ev.menuComputed.foodCostPct.toFixed(1)}%)
                  </div>
                </div>
                <div>
                  <div className="text-neutral-400 font-sans">Unit Profit</div>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatMoney(ev.menuComputed.unitProfit, { currency })}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                  Recipe Cost Breakdown (per dish)
                </span>
                <button
                  type="button"
                  onClick={addIngredient}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              </div>
              <div className="space-y-1.5">
                {(d.ingredients ?? []).map((ing) => (
                  <div key={ing.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={ing.name}
                      onChange={(e) => updateIngredient(ing.id, { name: e.target.value })}
                      className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-neutral-900 dark:text-neutral-100"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={ing.cost}
                      onChange={(e) =>
                        updateIngredient(ing.id, { cost: parseFloat(e.target.value) || 0 })
                      }
                      className="w-[68px] px-1.5 py-1 text-[11px] font-mono tabular-nums text-right rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-neutral-900 dark:text-neutral-100"
                    />
                    <button
                      type="button"
                      onClick={() => removeIngredient(ing.id)}
                      aria-label="Remove ingredient"
                      className="p-1 text-neutral-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedNode.type === 'revenue' && (
          <div className="space-y-3">
            <NumberField
              label="Direct Monthly Revenue"
              prefix={sym}
              step="100"
              value={d.baseRevenue}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { baseRevenue: v })}
            />
            <NumberField
              label="Average Check"
              prefix={sym}
              step="0.5"
              value={d.avgCheck}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { avgCheck: v })}
            />
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Any Menu Items wired into <strong>+ Add Sales</strong> are summed automatically on top of direct revenue.
            </p>
          </div>
        )}

        {selectedNode.type === 'expense' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-[#1C222C]">
              <button
                type="button"
                onClick={() => onUpdateNodeData(selectedNode.id, { expenseMode: 'fixed' })}
                className={`py-1 text-[11px] font-medium rounded-md transition-colors ${
                  (d.expenseMode ?? 'fixed') === 'fixed'
                    ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-500'
                }`}
              >
                Fixed $
              </button>
              <button
                type="button"
                onClick={() => onUpdateNodeData(selectedNode.id, { expenseMode: 'percent_of_revenue' })}
                className={`py-1 text-[11px] font-medium rounded-md transition-colors ${
                  d.expenseMode === 'percent_of_revenue'
                    ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-500'
                }`}
              >
                % of Sales
              </button>
            </div>

            <label className="block">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Category
              </span>
              <select
                value={d.expenseCategory ?? 'overhead'}
                onChange={(e) =>
                  onUpdateNodeData(selectedNode.id, {
                    expenseCategory: e.target.value as ExpenseCategory,
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100"
              >
                {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>

            {d.expenseMode === 'percent_of_revenue' ? (
              <>
                <NumberField
                  label="Percentage of Wired Revenue"
                  suffix="%"
                  step="0.1"
                  value={d.expensePercent}
                  onChange={(v) => onUpdateNodeData(selectedNode.id, { expensePercent: v })}
                />
                <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1B202A] text-[11px] font-mono flex justify-between">
                  <span className="text-neutral-500 font-sans">Calculated amount</span>
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    {formatMoney(ev?.expenseTotal ?? 0, { currency })}
                  </span>
                </div>
              </>
            ) : (
              <>
                <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(d.useSubItems)}
                    onChange={(e) =>
                      onUpdateNodeData(selectedNode.id, {
                        useSubItems: e.target.checked,
                        subItems:
                          d.subItems && d.subItems.length > 0
                            ? d.subItems
                            : [{ id: uid('sub'), name: selectedNode.title, amount: d.expenseAmount ?? 0 }],
                      })
                    }
                    className="rounded border-neutral-300 text-blue-600"
                  />
                  <span>Break down into line items</span>
                </label>

                {d.useSubItems ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-neutral-500">Monthly items</span>
                      <button
                        type="button"
                        onClick={addSubItem}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <Plus className="w-3 h-3" /> Add
                      </button>
                    </div>
                    {(d.subItems ?? []).map((sub) => (
                      <div key={sub.id} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={sub.name}
                          onChange={(e) => updateSubItem(sub.id, { name: e.target.value })}
                          className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-neutral-900 dark:text-neutral-100"
                        />
                        <input
                          type="number"
                          step="10"
                          value={sub.amount}
                          onChange={(e) =>
                            updateSubItem(sub.id, { amount: parseFloat(e.target.value) || 0 })
                          }
                          className="w-[78px] px-1.5 py-1 text-[11px] font-mono tabular-nums text-right rounded border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-neutral-900 dark:text-neutral-100"
                        />
                        <button
                          type="button"
                          onClick={() => removeSubItem(sub.id)}
                          className="p-1 text-neutral-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <NumberField
                    label="Monthly Fixed Amount"
                    prefix={sym}
                    step="50"
                    value={d.expenseAmount}
                    onChange={(v) => onUpdateNodeData(selectedNode.id, { expenseAmount: v })}
                  />
                )}
              </>
            )}
          </div>
        )}

        {selectedNode.type === 'offer' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-[#1C222C]">
              {(
                [
                  { id: 'percent_off', label: '% Off' },
                  { id: 'dollar_off', label: '$ Off' },
                  { id: 'bogo', label: 'BOGO' },
                ] as Array<{ id: OfferType; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateNodeData(selectedNode.id, { offerType: opt.id })}
                  className={`py-1 text-[11px] font-medium rounded-md transition-colors ${
                    (d.offerType ?? 'percent_off') === opt.id
                      ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-sm'
                      : 'text-neutral-500'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {d.offerType === 'dollar_off' ? (
              <NumberField
                label="Discount per order"
                prefix={sym}
                step="0.5"
                value={d.discountDollar}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { discountDollar: v })}
              />
            ) : d.offerType === 'bogo' ? (
              <div className="text-[11px] text-neutral-500 bg-neutral-50 dark:bg-[#1B202A] p-2 rounded-md">
                Buy One Get One = effective 50% off eligible promo orders.
              </div>
            ) : (
              <NumberField
                label="Discount %"
                suffix="%"
                step="1"
                value={d.discountPercent}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { discountPercent: v })}
              />
            )}

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Volume Lift %"
                suffix="%"
                step="1"
                value={d.volumeLiftPercent}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { volumeLiftPercent: v })}
              />
              <NumberField
                label="Orders w/ Promo"
                suffix="%"
                step="5"
                value={d.applySharePercent}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { applySharePercent: v })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Avg Order Value"
                prefix={sym}
                step="0.5"
                value={d.avgOrderValue}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { avgOrderValue: v })}
              />
              <NumberField
                label="Extra Packaging"
                prefix={sym}
                step="0.05"
                value={d.packagingPerOrder}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { packagingPerOrder: v })}
              />
            </div>

            {ev?.offerComputed && (
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#28303E] space-y-1 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Net profit delta</span>
                  <span
                    className={`font-semibold ${
                      ev.offerComputed.profitDelta >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatMoney(ev.offerComputed.profitDelta, { currency, signed: true })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Break-even lift</span>
                  <span className="text-neutral-900 dark:text-neutral-100">
                    {ev.offerComputed.breakEvenLiftPct !== null
                      ? `+${ev.offerComputed.breakEvenLiftPct.toFixed(1)}%`
                      : 'Unviable'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedNode.type === 'math' && (
          <div className="space-y-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Operation
              </span>
              <select
                value={d.mathOp ?? 'sub'}
                onChange={(e) =>
                  onUpdateNodeData(selectedNode.id, { mathOp: e.target.value as MathOp })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100"
              >
                {(Object.keys(MATH_OP_LABELS) as MathOp[]).map((op) => (
                  <option key={op} value={op}>
                    {MATH_OP_LABELS[op].label}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Manual A"
                value={d.manualA}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { manualA: v })}
              />
              <NumberField
                label="Manual B"
                value={d.manualB}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { manualB: v })}
              />
            </div>
            <label className="block">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Format Output
              </span>
              <select
                value={d.formatOutput ?? 'currency'}
                onChange={(e) =>
                  onUpdateNodeData(selectedNode.id, {
                    formatOutput: e.target.value as 'currency' | 'percent' | 'number',
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100"
              >
                <option value="currency">Currency ($0.00)</option>
                <option value="percent">Percent (0.0%)</option>
                <option value="number">Plain Number</option>
              </select>
            </label>
          </div>
        )}

        {selectedNode.type === 'business_hub' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Depreciation (D&A)"
                prefix={sym}
                step="50"
                value={d.depreciation}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { depreciation: v })}
              />
              <NumberField
                label="Loan Interest"
                prefix={sym}
                step="50"
                value={d.interest}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { interest: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Tax Rate"
                suffix="%"
                step="0.5"
                value={d.taxRate}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { taxRate: v })}
              />
              <NumberField
                label="Days / Month"
                step="1"
                min={1}
                value={d.daysPerMonth}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { daysPerMonth: Math.max(1, Math.round(v)) })}
              />
            </div>
            <div className="pt-2 border-t border-neutral-100 dark:border-[#222833] space-y-2">
              <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Optional manual adjustments
              </div>
              <NumberField
                label="Extra Revenue"
                prefix={sym}
                step="100"
                value={d.manualRevenue}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { manualRevenue: v })}
              />
              <NumberField
                label="Extra Food Cost"
                prefix={sym}
                step="100"
                value={d.manualCogs}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { manualCogs: v })}
              />
              <NumberField
                label="Extra Overhead"
                prefix={sym}
                step="100"
                value={d.manualExpenses}
                onChange={(v) => onUpdateNodeData(selectedNode.id, { manualExpenses: v })}
              />
            </div>
          </div>
        )}

        {selectedNode.type === 'roi' && (
          <div className="space-y-3">
            <NumberField
              label="Total Initial Investment"
              prefix={sym}
              step="5000"
              value={d.initialInvestment}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { initialInvestment: v })}
            />
            <NumberField
              label="Monthly Cash Adjustment"
              prefix={sym}
              step="100"
              value={d.monthlyWorkingCapital}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { monthlyWorkingCapital: v })}
            />
            <NumberField
              label="Fallback Monthly Profit"
              prefix={sym}
              step="100"
              value={d.manualMonthlyProfit}
              onChange={(v) => onUpdateNodeData(selectedNode.id, { manualMonthlyProfit: v })}
            />
            {ev?.roiMetrics && (
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#1B202A] border border-neutral-200 dark:border-[#28303E] space-y-1 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Annual Cash Flow</span>
                  <span>{formatMoney(ev.roiMetrics.annualNetCashFlow, { currency })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Cash-on-Cash / mo</span>
                  <span>{formatPct(ev.roiMetrics.monthlyCashOnCashPct, 2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-neutral-500">Payback Period</span>
                  <span className="font-semibold">{formatPayback(ev.roiMetrics.paybackMonths)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedNode.type === 'note' && (
          <div className="space-y-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Note Text
              </span>
              <textarea
                rows={5}
                value={d.noteBody ?? ''}
                onChange={(e) => onUpdateNodeData(selectedNode.id, { noteBody: e.target.value })}
                className="w-full px-2.5 py-2 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </label>
            <div className="flex gap-1.5">
              {(['amber', 'neutral', 'blue', 'emerald'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => onUpdateNodeData(selectedNode.id, { noteTone: tone })}
                  className={`flex-1 py-1 text-[11px] capitalize rounded border ${
                    (d.noteTone ?? 'amber') === tone
                      ? 'border-neutral-900 dark:border-white font-semibold'
                      : 'border-neutral-200 dark:border-[#2C3442] text-neutral-500'
                  }`}
                >
                  {tone}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Connected Wires List */}
        {(incomingEdges.length > 0 || outgoingEdges.length > 0) && (
          <>
            <div className="h-px bg-neutral-100 dark:bg-[#222833]" />
            <div className="space-y-3">
              {incomingEdges.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                    Plugged In ({incomingEdges.length})
                  </div>
                  <div className="space-y-1">
                    {incomingEdges.map((edge) => {
                      const src = nodes.find((n) => n.id === edge.sourceId);
                      return (
                        <div
                          key={edge.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-neutral-50 dark:bg-[#1B202A] text-[11px]"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectNode(edge.sourceId)}
                            className="truncate text-neutral-700 dark:text-neutral-200 hover:text-blue-600 text-left flex-1"
                          >
                            {src?.title ?? 'Node'}
                          </button>
                          <span className="font-mono tabular-nums text-neutral-500 shrink-0">
                            {formatMoney(roundPenny(evaluation.edgeValues[edge.id] ?? 0), {
                              currency,
                              compact: true,
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteEdge(edge.id)}
                            title="Unplug"
                            className="text-neutral-400 hover:text-red-600 shrink-0"
                          >
                            <Unlink className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {outgoingEdges.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5">
                    Feeds Into ({outgoingEdges.length})
                  </div>
                  <div className="space-y-1">
                    {outgoingEdges.map((edge) => {
                      const dst = nodes.find((n) => n.id === edge.targetId);
                      return (
                        <div
                          key={edge.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-neutral-50 dark:bg-[#1B202A] text-[11px]"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectNode(edge.targetId)}
                            className="truncate text-neutral-700 dark:text-neutral-200 hover:text-blue-600 text-left flex-1"
                          >
                            {dst?.title ?? 'Node'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEdge(edge.id)}
                            title="Unplug"
                            className="text-neutral-400 hover:text-red-600 shrink-0"
                          >
                            <Unlink className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
