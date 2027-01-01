import React, { useState } from 'react';
import {
  UtensilsCrossed,
  TrendingUp,
  Receipt,
  Tag,
  Calculator,
  Building2,
  PieChart,
  StickyNote,
  Search,
  Plus,
  PanelLeftClose,
  Wheat,
  FlaskConical,
  Scale,
} from 'lucide-react';
import type { NodeType } from '../types/flow';
import { NODE_TYPE_META } from '../engine/nodeDefs';

interface NodeLibraryProps {
  onAddNode: (type: NodeType) => void;
  onClose: () => void;
}

const NODE_ICONS: Record<NodeType, React.FC<{ className?: string }>> = {
  ingredient: Wheat,
  batch_prep: FlaskConical,
  portion_plate: Scale,
  business_hub: Building2,
  menu_item: UtensilsCrossed,
  revenue: TrendingUp,
  expense: Receipt,
  offer: Tag,
  math: Calculator,
  roi: PieChart,
  note: StickyNote,
};

const GROUPS: Array<'Recipe & Batch' | 'Core' | 'Menu & Sales' | 'Costs & Promos' | 'Math & ROI'> = [
  'Recipe & Batch',
  'Core',
  'Menu & Sales',
  'Costs & Promos',
  'Math & ROI',
];

export const NodeLibrary: React.FC<NodeLibraryProps> = ({ onAddNode, onClose }) => {
  const [query, setQuery] = useState('');

  const allTypes = (Object.keys(NODE_TYPE_META) as NodeType[]).filter((t) => {
    if (!query.trim()) return true;
    const meta = NODE_TYPE_META[t];
    const q = query.toLowerCase();
    return meta.label.toLowerCase().includes(q) || meta.description.toLowerCase().includes(q);
  });

  return (
    <aside className="w-[244px] shrink-0 h-full bg-white dark:bg-[#141820] border-r border-neutral-200 dark:border-[#242A35] flex flex-col z-20">
      <div className="px-3.5 py-3 border-b border-neutral-100 dark:border-[#222833] flex items-center justify-between">
        <span className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
          Node Library
        </span>
        <button
          type="button"
          onClick={onClose}
          title="Hide library"
          className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 border-b border-neutral-100 dark:border-[#222833]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a block..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md bg-neutral-100 dark:bg-[#1D222D] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll p-2.5 space-y-4">
        {GROUPS.map((group) => {
          const items = allTypes.filter((t) => NODE_TYPE_META[t].group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <div className="px-1.5 mb-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {group}
              </div>
              <div className="space-y-1">
                {items.map((type) => {
                  const meta = NODE_TYPE_META[type];
                  const Icon = NODE_ICONS[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/foodflow-node', type);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => onAddNode(type)}
                      className="group w-full text-left p-2 rounded-lg border border-transparent hover:border-neutral-200 dark:hover:border-[#2C3442] hover:bg-neutral-50 dark:hover:bg-[#1B202A] transition-colors flex items-start gap-2.5 cursor-grab active:cursor-grabbing"
                    >
                      <div
                        className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-0.5 text-white"
                        style={{ backgroundColor: meta.defaultColor }}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                            {meta.label}
                          </span>
                          <Plus className="w-3.5 h-3.5 text-neutral-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-colors" />
                        </div>
                        <p className="text-[11px] leading-snug text-neutral-500 dark:text-neutral-400 line-clamp-2 mt-0.5">
                          {meta.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {allTypes.length === 0 && (
          <p className="text-xs text-neutral-400 px-2 py-4 text-center">
            No matching node blocks.
          </p>
        )}
      </div>

      <div className="p-3 border-t border-neutral-100 dark:border-[#222833] text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
        Click or drag any block onto the canvas. Double-click canvas to quick-add.
      </div>
    </aside>
  );
};
