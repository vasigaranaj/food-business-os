import React, { useLayoutEffect, useRef } from 'react';
import { Trash2, Copy, AlertTriangle } from 'lucide-react';
import type { EvaluatedNode, FlowNode, NodeData, PortDef } from '../types/flow';
import {
  EXPENSE_CATEGORY_LABELS,
  MATH_OP_LABELS,
  NODE_TYPE_META,
  NODE_WIDTH,
  PORT_COLORS,
} from '../engine/nodeDefs';
import { currencySymbol, formatMoney, formatNum, formatPayback, formatPct } from '../utils/format';

export interface PortOffsetMap {
  [key: string]: { x: number; y: number }; // key: `${nodeId}:${dir}:${portId}`
}

interface NodeCardProps {
  node: FlowNode;
  evaluated?: EvaluatedNode;
  currency: string;
  isSelected: boolean;
  isHighlighted: boolean;
  isCycleNode: boolean;
  isConnectingFrom?: { nodeId: string; portId: string } | null;
  connectedPorts: Set<string>; // `${dir}:${portId}`
  onSelect: (id: string, additive?: boolean) => void;
  onStartDrag: (id: string, e: React.PointerEvent) => void;
  onStartWire: (nodeId: string, portId: string, e: React.PointerEvent) => void;
  onCompleteWire: (nodeId: string, portId: string, e: React.PointerEvent) => void;
  onPortHover: (info: { nodeId: string; portId: string; dir: 'in' | 'out' } | null) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onUpdateNodeTitle: (id: string, title: string) => void;
  onUpdateNodeData: (id: string, dataPatch: Partial<NodeData>) => void;
  onReportPortOffsets: (nodeId: string, offsets: Record<string, { x: number; y: number }>) => void;
}

const NOTE_TONE_CLASSES: Record<string, string> = {
  neutral: 'bg-white dark:bg-[#1A1F29] border-neutral-200 dark:border-neutral-700',
  amber: 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60',
  blue: 'bg-blue-50/90 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/60',
  emerald: 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60',
};

interface InlineNumProps {
  value: number;
  onChange: (val: number) => void;
  prefix?: string;
  suffix?: string;
  step?: string;
  min?: number;
  widthClass?: string;
  align?: 'left' | 'right';
  ariaLabel: string;
  accentClass?: string;
}

function InlineNum({
  value,
  onChange,
  prefix,
  suffix,
  step = '1',
  min = 0,
  widthClass = 'w-[68px]',
  align = 'right',
  ariaLabel,
  accentClass = 'text-neutral-900 dark:text-neutral-100',
}: InlineNumProps) {
  return (
    <span
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center rounded border border-transparent hover:border-neutral-300 dark:hover:border-[#3A4354] focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-[#10141B] focus-within:ring-1 focus-within:ring-blue-500/40 bg-neutral-100/70 dark:bg-white/[0.04] px-1 py-0.5 transition-colors"
    >
      {prefix && (
        <span className="text-[10px] font-mono text-neutral-400 mr-0.5 select-none">{prefix}</span>
      )}
      <input
        type="number"
        step={step}
        min={min}
        aria-label={ariaLabel}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className={`${widthClass} bg-transparent font-mono text-[11px] font-semibold tabular-nums focus:outline-none ${
          align === 'right' ? 'text-right' : 'text-left'
        } ${accentClass} [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
      />
      {suffix && (
        <span className="text-[10px] font-mono text-neutral-400 ml-0.5 select-none">{suffix}</span>
      )}
    </span>
  );
}

export const NodeCard: React.FC<NodeCardProps> = React.memo(function NodeCard({
  node,
  evaluated,
  currency,
  isSelected,
  isHighlighted,
  isCycleNode,
  isConnectingFrom,
  connectedPorts,
  onSelect,
  onStartDrag,
  onStartWire,
  onCompleteWire,
  onPortHover,
  onDuplicate,
  onDelete,
  onUpdateNodeTitle,
  onUpdateNodeData,
  onReportPortOffsets,
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const portRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const meta = NODE_TYPE_META[node.type];
  const width = NODE_WIDTH[node.type];
  const sym = currencySymbol(currency);

  // Report local port center coordinates relative to the card top-left
  useLayoutEffect(() => {
    const cardEl = cardRef.current;
    if (!cardEl) return;

    const measure = () => {
      const cardRect = cardEl.getBoundingClientRect();
      if (cardRect.width === 0) return;
      const scaleX = cardRect.width / cardEl.offsetWidth || 1;
      const scaleY = cardRect.height / cardEl.offsetHeight || 1;

      const offsets: Record<string, { x: number; y: number }> = {};
      Object.entries(portRefs.current).forEach(([key, el]) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        offsets[key] = {
          x: (r.left + r.width / 2 - cardRect.left) / scaleX,
          y: (r.top + r.height / 2 - cardRect.top) / scaleY,
        };
      });
      onReportPortOffsets(node.id, offsets);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(cardEl);
    return () => ro.disconnect();
  }, [
    node.id,
    node.type,
    node.data,
    evaluated?.primaryValue,
    evaluated?.secondaryText,
    onReportPortOffsets,
  ]);

  const formatPortValue = (port: PortDef, val: number | undefined): string => {
    if (val === undefined) return '—';
    if (port.kind === 'weight') return `${Math.round(val).toLocaleString()}g`;
    if (port.kind === 'percent') return formatPct(val, 1);
    if (port.kind === 'number' && node.data.formatOutput === 'number') return formatNum(val, 2);
    if (port.kind === 'number' && node.data.formatOutput === 'percent') return formatPct(val, 1);
    return formatMoney(val, { currency, compact: Math.abs(val) >= 100000 });
  };

  if (node.type === 'note') {
    const toneClass = NOTE_TONE_CLASSES[node.data.noteTone ?? 'amber'] ?? NOTE_TONE_CLASSES.amber;
    return (
      <div
        ref={cardRef}
        data-node-id={node.id}
        style={{
          transform: `translate(${node.x}px, ${node.y}px)`,
          width,
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onSelect(node.id, e.shiftKey);
          onStartDrag(node.id, e);
        }}
        className={`absolute top-0 left-0 rounded-[10px] border p-3.5 select-none cursor-grab active:cursor-grabbing transition-shadow duration-150 ${toneClass} ${
          isSelected
            ? 'ring-2 ring-blue-500 shadow-lg'
            : 'shadow-sm hover:shadow-md'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-semibold tracking-wide text-neutral-700 dark:text-neutral-200 truncate">
            {node.title}
          </span>
          {isSelected && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(node.id);
              }}
              aria-label="Delete note"
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-neutral-500 hover:text-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-wrap">
          {node.data.noteBody || 'Double-click or use inspector to edit note.'}
        </p>
      </div>
    );
  }

  const maxRows = Math.max(meta.inputs.length, meta.outputs.length);
  const hub = evaluated?.hubMetrics;
  const menu = evaluated?.menuComputed;
  const batch = evaluated?.batchComputed;
  const portion = evaluated?.portionComputed;
  const offer = evaluated?.offerComputed;
  const roi = evaluated?.roiMetrics;

  return (
    <div
      ref={cardRef}
      data-node-id={node.id}
      style={{
        transform: `translate(${node.x}px, ${node.y}px)`,
        width,
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button[data-port-socket], input')) return;
        e.stopPropagation();
        onSelect(node.id, e.shiftKey);
        onStartDrag(node.id, e);
      }}
      className={`absolute top-0 left-0 rounded-[10px] border bg-white dark:bg-[#171B22] select-none transition-[box-shadow,border-color] duration-150 ${
        isCycleNode
          ? 'border-red-500 ring-2 ring-red-500/40 shadow-md'
          : isSelected
            ? 'border-blue-500 ring-2 ring-blue-500/25 shadow-lg'
            : isHighlighted
              ? 'border-neutral-400 dark:border-neutral-500 shadow-md'
              : 'border-neutral-200 dark:border-[#2A313D] shadow-sm hover:border-neutral-300 dark:hover:border-neutral-600'
      }`}
    >
      {/* Header strip */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-neutral-100 dark:border-[#242A35] cursor-grab active:cursor-grabbing rounded-t-[9px]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-[3px] shrink-0"
            style={{ backgroundColor: node.color || meta.defaultColor }}
          />
          <div className="min-w-0">
            <input
              type="text"
              value={node.title}
              aria-label="Node title"
              onChange={(e) => onUpdateNodeTitle(node.id, e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-[13px] font-semibold text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-blue-500/50 rounded px-0.5 -mx-0.5 truncate"
            />
            <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
              <span>{meta.label}</span>
              {node.type === 'expense' && node.data.expenseCategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{EXPENSE_CATEGORY_LABELS[node.data.expenseCategory]}</span>
                </>
              )}
              {node.type === 'math' && node.data.mathOp && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{MATH_OP_LABELS[node.data.mathOp].short}</span>
                </>
              )}
              {node.type === 'menu_item' && menu && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{menu.quadrant}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {isCycleNode && (
            <span title="Circular loop detected" className="text-red-500 p-0.5">
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
          )}
          {isSelected && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(node.id);
                }}
                title="Duplicate node"
                className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(node.id);
                }}
                title="Delete node"
                className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/50 text-neutral-500 hover:text-red-600"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Primary Metric Body (Inline Editable for instant reactivity) */}
      <div className="px-3 py-2.5 border-b border-neutral-100 dark:border-[#242A35]">
        {node.type === 'ingredient' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <InlineNum
                value={node.data.weightGrams ?? 0}
                onChange={(v) => onUpdateNodeData(node.id, { weightGrams: Math.max(0, v) })}
                suffix="g"
                step="5"
                widthClass="w-[54px]"
                ariaLabel={`${node.title} weight in grams`}
                accentClass="text-teal-700 dark:text-teal-400"
              />
              <InlineNum
                value={node.data.ingredientCost ?? 0}
                onChange={(v) => onUpdateNodeData(node.id, { ingredientCost: Math.max(0, v) })}
                prefix={sym}
                step="1"
                widthClass="w-[62px]"
                ariaLabel={`${node.title} cost`}
              />
            </div>
            {(node.data.wastePct ?? 0) > 0 && (
              <div className="text-[10px] font-mono text-amber-700 dark:text-amber-400">
                −{node.data.wastePct}% trim loss
              </div>
            )}
          </div>
        ) : node.type === 'batch_prep' && batch ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Total Making Cost</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {formatMoney(batch.totalBatchCost, { currency })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] pt-1.5 border-t border-neutral-100 dark:border-[#242A35] font-mono tabular-nums items-center">
              <div className="flex items-center justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Yield</span>
                <InlineNum
                  value={Math.round(node.data.yieldGramsOverride ?? batch.actualYieldGrams)}
                  onChange={(v) =>
                    onUpdateNodeData(node.id, { yieldGramsOverride: v > 0 ? v : null })
                  }
                  suffix="g"
                  step="25"
                  widthClass="w-[50px]"
                  ariaLabel="Cooked yield in grams"
                  accentClass="text-teal-700 dark:text-teal-400"
                />
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Items</span>
                <span className="text-neutral-800 dark:text-neutral-200">{batch.ingredients.length}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Per gram</span>
                <span className="text-neutral-800 dark:text-neutral-200">
                  {batch.costPerGram.toFixed(3)}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Shrink</span>
                <span
                  className={
                    batch.shrinkagePct > 15
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-neutral-600 dark:text-neutral-300'
                  }
                >
                  {batch.rawWeightGrams > 0 ? `${batch.shrinkagePct.toFixed(1)}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        ) : node.type === 'portion_plate' && portion ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Gross / Plate ({portion.piecesPerPlate} pc)
              </span>
              <span
                className={`font-mono text-lg font-semibold tabular-nums ${
                  portion.grossProfitPerPlate >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatMoney(portion.grossProfitPerPlate, { currency })}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] pt-1.5 border-t border-neutral-100 dark:border-[#242A35] font-mono tabular-nums items-center">
              <div className="flex items-center justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">g/pc</span>
                <InlineNum
                  value={node.data.targetGramsPerPiece ?? portion.targetGrams}
                  onChange={(v) =>
                    onUpdateNodeData(node.id, { targetGramsPerPiece: Math.max(1, v) })
                  }
                  suffix="g"
                  step="0.5"
                  min={1}
                  widthClass="w-[40px]"
                  ariaLabel="Target grams per piece"
                />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">pc/plt</span>
                <InlineNum
                  value={node.data.piecesPerPlate ?? portion.piecesPerPlate}
                  onChange={(v) =>
                    onUpdateNodeData(node.id, { piecesPerPlate: Math.max(1, Math.round(v)) })
                  }
                  step="1"
                  min={1}
                  widthClass="w-[38px]"
                  ariaLabel="Pieces per plate"
                />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Sell</span>
                <InlineNum
                  value={node.data.plateSellPrice ?? portion.sellPrice}
                  onChange={(v) => onUpdateNodeData(node.id, { plateSellPrice: Math.max(0, v) })}
                  prefix={sym}
                  step="1"
                  widthClass="w-[46px]"
                  ariaLabel="Plate selling price"
                  accentClass="text-blue-700 dark:text-blue-400"
                />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">/day</span>
                <InlineNum
                  value={node.data.dailyPlates ?? portion.dailyPlates}
                  onChange={(v) => onUpdateNodeData(node.id, { dailyPlates: Math.max(0, v) })}
                  step="5"
                  widthClass="w-[44px]"
                  ariaLabel="Daily plates sold"
                />
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Cost/pc</span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  {formatMoney(portion.costPerPiece, { currency })}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Plate</span>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  {formatMoney(portion.totalCostPerPlate, { currency })}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Batch</span>
                <span className="text-neutral-900 dark:text-neutral-100 font-semibold">
                  {portion.piecesMade} pcs
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Food %</span>
                <span className="text-neutral-900 dark:text-neutral-100 font-medium">
                  {formatPct(portion.foodCostPct)}
                </span>
              </div>
            </div>
          </div>
        ) : node.type === 'business_hub' && hub ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Net Profit</span>
              <span
                className={`font-mono text-lg font-semibold tabular-nums tracking-tight ${
                  hub.netProfit >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatMoney(hub.netProfit, { currency })}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-neutral-100 dark:border-[#242A35]">
              <div className="flex justify-between gap-1">
                <span className="text-neutral-500 dark:text-neutral-400">Net Rev</span>
                <span className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                  {formatMoney(hub.netRevenue, { currency, compact: true })}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-neutral-500 dark:text-neutral-400">Food %</span>
                <span className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                  {formatPct(hub.foodCostPct)}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-neutral-500 dark:text-neutral-400">EBITDA</span>
                <span className="font-mono tabular-nums font-medium text-neutral-900 dark:text-neutral-100">
                  {formatMoney(hub.ebitda, { currency, compact: true })}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-neutral-500 dark:text-neutral-400">Prime %</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    hub.primeCostPct > 65
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatPct(hub.primeCostPct)}
                </span>
              </div>
            </div>

            {/* Per-dollar mini visual split */}
            {hub.netRevenue > 0 && (
              <div className="pt-1">
                <div className="h-2 w-full rounded-sm overflow-hidden flex bg-neutral-100 dark:bg-neutral-800">
                  <div
                    style={{ width: `${Math.max(0, Math.min(100, (hub.cogsTotal / hub.netRevenue) * 100))}%` }}
                    className="bg-amber-500"
                    title="Food Cost"
                  />
                  <div
                    style={{ width: `${Math.max(0, Math.min(100, (hub.laborTotal / hub.netRevenue) * 100))}%` }}
                    className="bg-red-500"
                    title="Labor"
                  />
                  <div
                    style={{
                      width: `${Math.max(0, Math.min(100, ((hub.operatingExpensesTotal - hub.laborTotal) / hub.netRevenue) * 100))}%`,
                    }}
                    className="bg-slate-500"
                    title="Overhead & Fees"
                  />
                  {hub.netProfit > 0 && (
                    <div
                      style={{ width: `${Math.max(0, Math.min(100, (hub.netProfit / hub.netRevenue) * 100))}%` }}
                      className="bg-emerald-500"
                      title="Net Profit"
                    />
                  )}
                </div>
                <div className="flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 font-mono tabular-nums">
                  <span>{((hub.cogsTotal / hub.netRevenue) * 100).toFixed(0)}¢ food</span>
                  <span>{((hub.laborTotal / hub.netRevenue) * 100).toFixed(0)}¢ labor</span>
                  <span className={hub.netProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                    {((hub.netProfit / hub.netRevenue) * 100).toFixed(0)}¢ net
                  </span>
                </div>
              </div>
            )}
          </div>
        ) : node.type === 'menu_item' && menu ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <InlineNum
                value={node.data.sellPrice ?? menu.sellPrice}
                onChange={(v) => onUpdateNodeData(node.id, { sellPrice: Math.max(0, v) })}
                prefix={sym}
                step="0.5"
                widthClass="w-[58px]"
                ariaLabel={`${node.title} sell price`}
              />
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-neutral-400 font-mono">×</span>
                <InlineNum
                  value={node.data.monthlyQty ?? menu.monthlyQty}
                  onChange={(v) => onUpdateNodeData(node.id, { monthlyQty: Math.max(0, Math.round(v)) })}
                  step="10"
                  widthClass="w-[54px]"
                  ariaLabel={`${node.title} monthly quantity`}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-amber-700 dark:text-amber-400">
                Cost {formatMoney(menu.unitCost, { currency })} ({menu.foodCostPct.toFixed(1)}%)
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                +{formatMoney(menu.unitProfit, { currency })}
              </span>
            </div>
          </div>
        ) : node.type === 'revenue' ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Direct / mo</span>
            <InlineNum
              value={node.data.baseRevenue ?? 0}
              onChange={(v) => onUpdateNodeData(node.id, { baseRevenue: Math.max(0, v) })}
              prefix={sym}
              step="500"
              widthClass="w-[82px]"
              ariaLabel={`${node.title} base monthly revenue`}
              accentClass="text-blue-700 dark:text-blue-400"
            />
          </div>
        ) : node.type === 'expense' ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
              {node.data.expenseMode === 'percent_of_revenue'
                ? '% of sales'
                : node.data.useSubItems
                  ? `${(node.data.subItems ?? []).length} items`
                  : 'Monthly'}
            </span>
            {node.data.expenseMode === 'percent_of_revenue' ? (
              <InlineNum
                value={node.data.expensePercent ?? 0}
                onChange={(v) => onUpdateNodeData(node.id, { expensePercent: Math.max(0, v) })}
                suffix="%"
                step="0.5"
                widthClass="w-[56px]"
                ariaLabel={`${node.title} percent of sales`}
                accentClass="text-red-600 dark:text-red-400"
              />
            ) : node.data.useSubItems ? (
              <span className="font-mono text-[14px] font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {formatMoney(evaluated?.primaryValue ?? 0, { currency })}
              </span>
            ) : (
              <InlineNum
                value={node.data.expenseAmount ?? 0}
                onChange={(v) => onUpdateNodeData(node.id, { expenseAmount: Math.max(0, v) })}
                prefix={sym}
                step="100"
                widthClass="w-[80px]"
                ariaLabel={`${node.title} monthly amount`}
                accentClass="text-red-600 dark:text-red-400"
              />
            )}
          </div>
        ) : node.type === 'offer' && offer ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {offer.offerType === 'percent_off' ? (
                  <InlineNum
                    value={node.data.discountPercent ?? offer.discountPercent}
                    onChange={(v) => onUpdateNodeData(node.id, { discountPercent: Math.max(0, Math.min(90, v)) })}
                    suffix="%"
                    step="1"
                    widthClass="w-[38px]"
                    ariaLabel="Discount percent"
                  />
                ) : offer.offerType === 'dollar_off' ? (
                  <InlineNum
                    value={node.data.discountDollar ?? offer.discountDollar}
                    onChange={(v) => onUpdateNodeData(node.id, { discountDollar: Math.max(0, v) })}
                    prefix={sym}
                    step="1"
                    widthClass="w-[44px]"
                    ariaLabel="Discount amount"
                  />
                ) : (
                  <span className="text-[11px] font-medium text-purple-700 dark:text-purple-400">BOGO</span>
                )}
                <span className="text-[10px] text-neutral-400">off · +</span>
                <InlineNum
                  value={node.data.volumeLiftPercent ?? offer.volumeLiftPercent}
                  onChange={(v) => onUpdateNodeData(node.id, { volumeLiftPercent: Math.max(0, v) })}
                  suffix="%"
                  step="5"
                  widthClass="w-[38px]"
                  ariaLabel="Volume lift percent"
                />
              </div>
              <span
                className={`font-mono text-[13px] font-semibold tabular-nums shrink-0 ${
                  offer.profitDelta >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatMoney(offer.profitDelta, { currency, compact: true, signed: true })}
              </span>
            </div>
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums flex justify-between">
              <span>Break-even lift</span>
              <span className="text-neutral-800 dark:text-neutral-200">
                {offer.breakEvenLiftPct !== null ? `+${offer.breakEvenLiftPct.toFixed(1)}%` : 'Unviable'}
              </span>
            </div>
          </div>
        ) : node.type === 'roi' && roi ? (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Annual ROI</span>
              <span
                className={`font-mono text-lg font-semibold tabular-nums ${
                  roi.annualRoiPct >= 20
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : roi.annualRoiPct >= 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatPct(roi.annualRoiPct)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              <span>Payback {formatPayback(roi.paybackMonths)}</span>
              <InlineNum
                value={node.data.initialInvestment ?? roi.initialInvestment}
                onChange={(v) => onUpdateNodeData(node.id, { initialInvestment: Math.max(0, v) })}
                prefix={sym}
                step="5000"
                widthClass="w-[74px]"
                ariaLabel="Initial investment capital"
              />
            </div>
          </div>
        ) : (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
              {evaluated?.secondaryText ?? 'Live value'}
            </span>
            <span className="font-mono text-[15px] font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 shrink-0">
              {evaluated?.primaryFormat === 'percent'
                ? formatPct(evaluated.primaryValue)
                : evaluated?.primaryFormat === 'number'
                  ? formatNum(evaluated.primaryValue)
                  : formatMoney(evaluated?.primaryValue ?? 0, { currency })}
            </span>
          </div>
        )}
      </div>

      {/* Typed Ports (Left Inputs, Right Outputs) */}
      {maxRows > 0 && (
        <div className="py-1.5 space-y-0.5">
          {Array.from({ length: maxRows }).map((_, idx) => {
            const inPort = meta.inputs[idx];
            const outPort = meta.outputs[idx];
            const inConnected = inPort ? connectedPorts.has(`in:${inPort.id}`) : false;
            const outConnected = outPort ? connectedPorts.has(`out:${outPort.id}`) : false;
            const isValidDropTarget =
              Boolean(inPort && isConnectingFrom && isConnectingFrom.nodeId !== node.id);

            return (
              <div
                key={idx}
                className="relative flex items-center justify-between min-h-[24px] px-3 text-[11px]"
              >
                {/* Left Input Socket */}
                {inPort ? (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button
                      ref={(el) => {
                        portRefs.current[`in:${inPort.id}`] = el;
                      }}
                      type="button"
                      data-port-socket="true"
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        onCompleteWire(node.id, inPort.id, e);
                      }}
                      onMouseEnter={() => onPortHover({ nodeId: node.id, portId: inPort.id, dir: 'in' })}
                      onMouseLeave={() => onPortHover(null)}
                      title={`${inPort.label} (${formatPortValue(inPort, evaluated?.inputs[inPort.id])})`}
                      style={{
                        borderColor: PORT_COLORS[inPort.kind],
                        backgroundColor: inConnected ? PORT_COLORS[inPort.kind] : undefined,
                      }}
                      className={`-ml-[18px] w-3 h-3 rounded-full border-2 bg-white dark:bg-[#171B22] transition-transform duration-100 shrink-0 ${
                        isValidDropTarget
                          ? 'scale-125 ring-2 ring-blue-500/40'
                          : 'hover:scale-125'
                      }`}
                    />
                    <span className="text-neutral-600 dark:text-neutral-300 truncate">
                      {inPort.label}
                    </span>
                    {inConnected && evaluated?.inputs[inPort.id] !== undefined && (
                      <span className="font-mono text-[10px] text-neutral-400 tabular-nums hidden sm:inline">
                        {formatPortValue(inPort, evaluated.inputs[inPort.id])}
                      </span>
                    )}
                  </div>
                ) : (
                  <div />
                )}

                {/* Right Output Socket */}
                {outPort ? (
                  <div className="flex items-center gap-1.5 min-w-0 ml-auto">
                    <span className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {formatPortValue(outPort, evaluated?.outputs[outPort.id])}
                    </span>
                    <span className="text-neutral-600 dark:text-neutral-300 truncate text-right">
                      {outPort.label}
                    </span>
                    <button
                      ref={(el) => {
                        portRefs.current[`out:${outPort.id}`] = el;
                      }}
                      type="button"
                      data-port-socket="true"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onStartWire(node.id, outPort.id, e);
                      }}
                      onMouseEnter={() => onPortHover({ nodeId: node.id, portId: outPort.id, dir: 'out' })}
                      onMouseLeave={() => onPortHover(null)}
                      title={`Drag from ${outPort.label} to connect`}
                      style={{
                        borderColor: PORT_COLORS[outPort.kind],
                        backgroundColor: outConnected ? PORT_COLORS[outPort.kind] : undefined,
                      }}
                      className="-mr-[18px] w-3 h-3 rounded-full border-2 bg-white dark:bg-[#171B22] hover:scale-125 transition-transform duration-100 cursor-crosshair shrink-0"
                    />
                  </div>
                ) : (
                  <div />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
