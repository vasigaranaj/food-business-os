import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  LayoutGrid,
  Undo2,
  Redo2,
  MousePointer2,
  Hand,
  Trash2,
  PanelLeftOpen,
  PanelRightOpen,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Layers,
  ChevronsDownUp,
  ChevronsUpDown,
  Table2,
} from 'lucide-react';
import type {
  EvaluationResult,
  FlowEdge,
  FlowNode,
  NodeData,
  NodeGroup,
  NodeType,
} from '../types/flow';
import { getPortDef, NODE_TYPE_META, NODE_WIDTH, PORT_COLORS } from '../engine/nodeDefs';
import { formatMoney } from '../utils/format';
import { NodeCard } from './NodeCard';

interface NodeCanvasProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  groups: NodeGroup[];
  evaluation: EvaluationResult;
  currency: string;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  showLibrary: boolean;
  showInspector: boolean;
  showQuickSheet?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number, commit?: boolean) => void;
  onAddNodeAt: (type: NodeType, x: number, y: number) => void;
  onUpdateNodeTitle: (id: string, title: string) => void;
  onUpdateNodeData: (id: string, dataPatch: Partial<NodeData>) => void;
  onDuplicateNode: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onAddEdge: (sourceId: string, sourcePort: string, targetId: string, targetPort: string) => void;
  onDeleteEdge: (id: string) => void;
  onAutoLayout: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleLibrary: () => void;
  onToggleInspector: () => void;
  onToggleGroup: (groupId: string) => void;
  onExpandAllGroups: () => void;
  onCollapseAllGroups: () => void;
  onRenameGroup: (groupId: string, name: string) => void;
  onToggleQuickSheet?: () => void;
}

interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

interface WireDragState {
  sourceId: string;
  sourcePort: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

interface GroupBounds {
  group: NodeGroup;
  members: FlowNode[];
  x: number;
  y: number;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  summaryText: string;
  subText: string;
}

const COLLAPSED_W = 264;
const COLLAPSED_H = 104;

function estNodeHeight(n: FlowNode): number {
  switch (n.type) {
    case 'ingredient':
      return 126;
    case 'business_hub':
      return 348;
    case 'portion_plate':
      return 320;
    case 'batch_prep':
      return 244;
    case 'menu_item':
      return 216;
    case 'offer':
      return 210;
    case 'roi':
      return 200;
    case 'note':
      return 130;
    default:
      return 184;
  }
}

function cubicPath(x1: number, y1: number, x2: number, y2: number): { d: string; mx: number; my: number } {
  const dx = Math.abs(x2 - x1);
  const cOffset = Math.max(60, Math.min(200, dx * 0.52));
  const cx1 = x1 + cOffset;
  const cx2 = x2 - cOffset;
  const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
  const my = 0.125 * y1 + 0.375 * y1 + 0.375 * y2 + 0.125 * y2;
  return {
    d: `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`,
    mx,
    my,
  };
}

function computeGroupSummary(
  group: NodeGroup,
  members: FlowNode[],
  evaluation: EvaluationResult,
  currency: string
): { summaryText: string; subText: string } {
  if (group.category === 'ingredients') {
    const cost = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.primaryValue ?? n.data.ingredientCost ?? 0), 0);
    const grams = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.outputs.weight_grams ?? n.data.weightGrams ?? 0), 0);
    return {
      summaryText: formatMoney(cost, { currency }),
      subText: `${members.length} items · ${Math.round(grams).toLocaleString()}g`,
    };
  }
  if (group.category === 'prep') {
    const cost = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.batchComputed?.totalBatchCost ?? 0), 0);
    const yieldG = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.batchComputed?.actualYieldGrams ?? 0), 0);
    return {
      summaryText: formatMoney(cost, { currency }),
      subText: `${Math.round(yieldG).toLocaleString()}g yield`,
    };
  }
  if (group.category === 'plate') {
    const rev = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.portionComputed?.monthlyRevenue ?? 0), 0);
    const pieces = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.portionComputed?.piecesMade ?? 0), 0);
    return {
      summaryText: `${formatMoney(rev, { currency, compact: true })}/mo`,
      subText: `${pieces} pcs/batch · ${members.length} plates`,
    };
  }
  if (group.category === 'sales') {
    const rev = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.outputs.revenue ?? 0), 0);
    return {
      summaryText: `${formatMoney(rev, { currency, compact: true })}/mo`,
      subText: `${members.length} sources`,
    };
  }
  if (group.category === 'direct_cost' || group.category === 'overhead') {
    const exp = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.expenseTotal ?? evaluation.nodes[n.id]?.primaryValue ?? 0), 0);
    return {
      summaryText: `${formatMoney(exp, { currency, compact: true })}/mo`,
      subText: `${members.length} expense blocks`,
    };
  }
  if (group.category === 'promo') {
    const delta = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.offerComputed?.profitDelta ?? 0), 0);
    return {
      summaryText: `${formatMoney(delta, { currency, compact: true, signed: true })}/mo`,
      subText: `${members.length} promos`,
    };
  }
  if (group.category === 'profit') {
    const hub = evaluation.primaryHub;
    if (hub) {
      return {
        summaryText: `${formatMoney(hub.netProfit, { currency, compact: true })}/mo`,
        subText: `EBITDA ${formatMoney(hub.ebitda, { currency, compact: true })}`,
      };
    }
  }
  const sum = members.reduce((s, n) => s + (evaluation.nodes[n.id]?.primaryValue ?? 0), 0);
  return {
    summaryText: formatMoney(sum, { currency, compact: true }),
    subText: `${members.length} blocks`,
  };
}

export const NodeCanvas: React.FC<NodeCanvasProps> = ({
  nodes,
  edges,
  groups,
  evaluation,
  currency,
  selectedNodeId,
  selectedEdgeId,
  showLibrary,
  showInspector,
  showQuickSheet,
  canUndo,
  canRedo,
  onSelectNode,
  onSelectEdge,
  onMoveNode,
  onAddNodeAt,
  onUpdateNodeTitle,
  onUpdateNodeData,
  onDuplicateNode,
  onDeleteNode,
  onAddEdge,
  onDeleteEdge,
  onAutoLayout,
  onUndo,
  onRedo,
  onToggleLibrary,
  onToggleInspector,
  onToggleGroup,
  onExpandAllGroups,
  onCollapseAllGroups,
  onRenameGroup,
  onToggleQuickSheet,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>({ x: 30, y: 50, zoom: 0.82 });
  const [tool, setTool] = useState<'select' | 'pan'>('select');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [spaceDown, setSpaceDown] = useState(false);

  const [portOffsets, setPortOffsets] = useState<Record<string, Record<string, { x: number; y: number }>>>({});
  const [wireDrag, setWireDrag] = useState<WireDragState | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [hoveredPort, setHoveredPort] = useState<{ nodeId: string; portId: string; dir: 'in' | 'out' } | null>(null);
  const [quickAddPos, setQuickAddPos] = useState<{ screenX: number; screenY: number; worldX: number; worldY: number } | null>(null);

  const panRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const nodeDragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);

  // Compute group bounds & lookup for collapsed groups
  const groupBoundsList = useMemo<GroupBounds[]>(() => {
    const list: GroupBounds[] = [];
    for (const group of groups) {
      const members = nodes.filter((n) => n.groupId === group.id);
      if (members.length === 0) continue;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const n of members) {
        const w = NODE_WIDTH[n.type] ?? 260;
        const h = estNodeHeight(n);
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + w);
        maxY = Math.max(maxY, n.y + h);
      }
      const { summaryText, subText } = computeGroupSummary(group, members, evaluation, currency);
      list.push({
        group,
        members,
        x: minX - 18,
        y: minY - 46,
        width: maxX - minX + 36,
        height: maxY - minY + 64,
        anchorX: minX,
        anchorY: minY,
        summaryText,
        subText,
      });
    }
    return list;
  }, [groups, nodes, evaluation, currency]);

  const collapsedGroupById = useMemo(() => {
    const map = new Map<string, GroupBounds>();
    for (const gb of groupBoundsList) {
      if (gb.group.collapsed) map.set(gb.group.id, gb);
    }
    return map;
  }, [groupBoundsList]);

  const hiddenNodeIds = useMemo(() => {
    const set = new Set<string>();
    for (const n of nodes) {
      if (n.groupId && collapsedGroupById.has(n.groupId)) {
        set.add(n.id);
      }
    }
    return set;
  }, [nodes, collapsedGroupById]);

  const reportPortOffsets = useCallback(
    (nodeId: string, offsets: Record<string, { x: number; y: number }>) => {
      setPortOffsets((prev) => {
        const existing = prev[nodeId];
        if (existing) {
          const prevKeys = Object.keys(existing);
          const nextKeys = Object.keys(offsets);
          if (
            prevKeys.length === nextKeys.length &&
            nextKeys.every(
              (k) =>
                existing[k] &&
                Math.abs(existing[k].x - offsets[k].x) < 0.5 &&
                Math.abs(existing[k].y - offsets[k].y) < 0.5
            )
          ) {
            return prev;
          }
        }
        return { ...prev, [nodeId]: offsets };
      });
    },
    []
  );

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  const fitView = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || nodes.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      if (hiddenNodeIds.has(n.id)) continue;
      const w = NODE_WIDTH[n.type] ?? 260;
      const h = estNodeHeight(n);
      minX = Math.min(minX, n.x - 20);
      minY = Math.min(minY, n.y - 50);
      maxX = Math.max(maxX, n.x + w + 20);
      maxY = Math.max(maxY, n.y + h + 20);
    }

    collapsedGroupById.forEach((gb) => {
      minX = Math.min(minX, gb.anchorX);
      minY = Math.min(minY, gb.anchorY);
      maxX = Math.max(maxX, gb.anchorX + COLLAPSED_W);
      maxY = Math.max(maxY, gb.anchorY + COLLAPSED_H);
    });

    if (!Number.isFinite(minX)) return;

    const padX = 56;
    const padTop = 76;
    const padBottom = 84;
    const contentW = maxX - minX + padX * 2;
    const contentH = maxY - minY + padTop + padBottom;
    const zoom = Math.max(0.36, Math.min(1.1, Math.min(rect.width / contentW, rect.height / contentH)));
    const x = (rect.width - (maxX - minX) * zoom) / 2 - minX * zoom;
    const y = (rect.height - (maxY - minY) * zoom) / 2 - minY * zoom + 12;
    setViewport({ x, y, zoom });
  }, [nodes, hiddenNodeIds, collapsedGroupById]);

  const didFitRef = useRef(false);
  useEffect(() => {
    if (!didFitRef.current && nodes.length > 0) {
      didFitRef.current = true;
      requestAnimationFrame(() => fitView());
    }
  }, [nodes.length, fitView]);

  const focusGroup = useCallback(
    (groupId: string) => {
      const gb = groupBoundsList.find((item) => item.group.id === groupId);
      const rect = containerRef.current?.getBoundingClientRect();
      if (!gb || !rect) return;
      const gx = gb.group.collapsed ? gb.anchorX : gb.x;
      const gy = gb.group.collapsed ? gb.anchorY : gb.y;
      const gw = gb.group.collapsed ? COLLAPSED_W : gb.width;
      const gh = gb.group.collapsed ? COLLAPSED_H : gb.height;
      const zoom = Math.max(0.55, Math.min(1.05, Math.min((rect.width - 120) / gw, (rect.height - 160) / gh)));
      setViewport({
        zoom,
        x: (rect.width - gw * zoom) / 2 - gx * zoom,
        y: (rect.height - gh * zoom) / 2 - gy * zoom,
      });
    },
    [groupBoundsList]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.code === 'Space' && !editing) {
        setSpaceDown(true);
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !editing) {
        if (selectedEdgeId) {
          e.preventDefault();
          onDeleteEdge(selectedEdgeId);
        } else if (selectedNodeId) {
          e.preventDefault();
          onDeleteNode(selectedNodeId);
        }
      }
      if (e.key === 'Escape') {
        setWireDrag(null);
        setQuickAddPos(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selectedEdgeId, selectedNodeId, onDeleteEdge, onDeleteNode]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const factor = e.deltaY > 0 ? 0.92 : 1.09;

    setViewport((prev) => {
      const nextZoom = Math.max(0.32, Math.min(2, prev.zoom * factor));
      const worldX = (mouseX - prev.x) / prev.zoom;
      const worldY = (mouseY - prev.y) / prev.zoom;
      return {
        zoom: nextZoom,
        x: mouseX - worldX * nextZoom,
        y: mouseY - worldY * nextZoom,
      };
    });
  }, []);

  // CRITICAL BUG FIX: Never capture pointer events originating on floating UI buttons,
  // inputs, group bars, or toolbars — otherwise click events are swallowed and panels get stuck!
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, textarea, [data-no-pan], [data-node-id]')) {
      return;
    }
    setQuickAddPos(null);
    if (e.button === 1 || tool === 'pan' || spaceDown || e.button === 0) {
      onSelectNode(null);
      onSelectEdge(null);
      panRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: viewport.x,
        origY: viewport.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handleStartNodeDrag = useCallback(
    (id: string, e: React.PointerEvent) => {
      if (tool === 'pan' || spaceDown) return;
      const node = nodes.find((n) => n.id === id);
      if (!node) return;
      nodeDragRef.current = {
        id,
        startX: e.clientX,
        startY: e.clientY,
        origX: node.x,
        origY: node.y,
        moved: false,
      };
    },
    [nodes, tool, spaceDown]
  );

  const getPortWorldPos = useCallback(
    (nodeId: string, dir: 'in' | 'out', portId: string): { x: number; y: number } => {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return { x: 0, y: 0 };

      // Redirect wire anchor to collapsed group summary card edge
      if (node.groupId && collapsedGroupById.has(node.groupId)) {
        const gb = collapsedGroupById.get(node.groupId)!;
        return {
          x: dir === 'out' ? gb.anchorX + COLLAPSED_W : gb.anchorX,
          y: gb.anchorY + COLLAPSED_H / 2,
        };
      }

      const local = portOffsets[nodeId]?.[`${dir}:${portId}`];
      if (local) {
        return { x: node.x + local.x, y: node.y + local.y };
      }
      const w = NODE_WIDTH[node.type] ?? 260;
      return { x: dir === 'out' ? node.x + w : node.x, y: node.y + 115 };
    },
    [nodes, portOffsets, collapsedGroupById]
  );

  const handleStartWire = useCallback(
    (nodeId: string, portId: string, e: React.PointerEvent) => {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const port = getPortDef(node, portId, 'out');
      const start = getPortWorldPos(nodeId, 'out', portId);
      const cursor = screenToWorld(e.clientX, e.clientY);
      setWireDrag({
        sourceId: nodeId,
        sourcePort: portId,
        x1: start.x,
        y1: start.y,
        x2: cursor.x,
        y2: cursor.y,
        color: port ? PORT_COLORS[port.kind] : '#2563EB',
      });
    },
    [nodes, getPortWorldPos, screenToWorld]
  );

  const handleCompleteWire = useCallback(
    (targetId: string, targetPort: string) => {
      if (wireDrag && wireDrag.sourceId !== targetId) {
        onAddEdge(wireDrag.sourceId, wireDrag.sourcePort, targetId, targetPort);
      }
      setWireDrag(null);
    },
    [wireDrag, onAddEdge]
  );

  const handlePointerMove = (e: React.PointerEvent) => {
    if (wireDrag) {
      const cursor = screenToWorld(e.clientX, e.clientY);
      setWireDrag((prev) => (prev ? { ...prev, x2: cursor.x, y2: cursor.y } : null));
      return;
    }

    if (nodeDragRef.current) {
      const drag = nodeDragRef.current;
      const dx = (e.clientX - drag.startX) / viewport.zoom;
      const dy = (e.clientY - drag.startY) / viewport.zoom;
      let nx = drag.origX + dx;
      let ny = drag.origY + dy;
      if (snapToGrid) {
        nx = Math.round(nx / 16) * 16;
        ny = Math.round(ny / 16) * 16;
      }
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        drag.moved = true;
      }
      onMoveNode(drag.id, nx, ny, false);
      return;
    }

    if (panRef.current) {
      const p = panRef.current;
      setViewport((prev) => ({
        ...prev,
        x: p.origX + (e.clientX - p.startX),
        y: p.origY + (e.clientY - p.startY),
      }));
    }
  };

  const handlePointerUp = () => {
    if (wireDrag) {
      if (hoveredPort && hoveredPort.dir === 'in' && hoveredPort.nodeId !== wireDrag.sourceId) {
        onAddEdge(wireDrag.sourceId, wireDrag.sourcePort, hoveredPort.nodeId, hoveredPort.portId);
      }
      setWireDrag(null);
    }
    if (nodeDragRef.current) {
      if (nodeDragRef.current.moved) {
        const n = nodes.find((item) => item.id === nodeDragRef.current!.id);
        if (n) onMoveNode(n.id, n.x, n.y, true);
      }
      nodeDragRef.current = null;
    }
    panRef.current = null;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/foodflow-node') as NodeType;
    if (!type || !NODE_TYPE_META[type]) return;
    const world = screenToWorld(e.clientX, e.clientY);
    onAddNodeAt(type, world.x - 120, world.y - 40);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-node-id], [data-no-pan], button, input')) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const world = screenToWorld(e.clientX, e.clientY);
    setQuickAddPos({
      screenX: e.clientX - rect.left,
      screenY: e.clientY - rect.top,
      worldX: world.x,
      worldY: world.y,
    });
  };

  const connectedPortsByNode = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const edge of edges) {
      if (!map[edge.sourceId]) map[edge.sourceId] = new Set();
      if (!map[edge.targetId]) map[edge.targetId] = new Set();
      map[edge.sourceId].add(`out:${edge.sourcePort}`);
      map[edge.targetId].add(`in:${edge.targetPort}`);
    }
    return map;
  }, [edges]);

  const relatedNodeIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    set.add(selectedNodeId);
    edges.forEach((e) => {
      if (e.sourceId === selectedNodeId) set.add(e.targetId);
      if (e.targetId === selectedNodeId) set.add(e.sourceId);
    });
    return set;
  }, [selectedNodeId, edges]);

  const zoomStep = (delta: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setViewport((prev) => {
      const nextZoom = Math.max(0.32, Math.min(2, prev.zoom + delta));
      const wx = (cx - prev.x) / prev.zoom;
      const wy = (cy - prev.y) / prev.zoom;
      return { zoom: nextZoom, x: cx - wx * nextZoom, y: cy - wy * nextZoom };
    });
  };

  const gridSize = 24 * viewport.zoom;
  const anyCollapsed = groupBoundsList.some((gb) => gb.group.collapsed);

  return (
    <div
      ref={containerRef}
      className={`relative flex-1 h-full overflow-hidden bg-[#F3F4F6] dark:bg-[#0E1116] canvas-dot-grid ${
        tool === 'pan' || spaceDown ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
      }`}
      style={{
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleDrop}
      onDoubleClick={handleDoubleClick}
    >
      {/* Collapsed Side Panel Reopen Buttons (fixed z-30 & pointerDown guard) */}
      {!showLibrary && (
        <button
          type="button"
          data-no-pan="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLibrary();
          }}
          title="Open Node Library"
          className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] text-neutral-700 dark:text-neutral-200 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-300 dark:hover:border-neutral-600 shadow-sm text-xs font-medium cursor-pointer"
        >
          <PanelLeftOpen className="w-4 h-4" />
          <span className="hidden sm:inline">Library</span>
        </button>
      )}
      {!showInspector && (
        <button
          type="button"
          data-no-pan="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleInspector();
          }}
          title="Open Inspector"
          className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] text-neutral-700 dark:text-neutral-200 hover:text-neutral-900 dark:hover:text-white hover:border-neutral-300 dark:hover:border-neutral-600 shadow-sm text-xs font-medium cursor-pointer"
        >
          <span className="hidden sm:inline">Inspector</span>
          <PanelRightOpen className="w-4 h-4" />
        </button>
      )}

      {/* Floating Color-Coded Groups Strip */}
      {groupBoundsList.length > 0 && (
        <div
          data-no-pan="true"
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute top-3 z-20 flex items-center gap-1 px-2 py-1 rounded-xl bg-white/95 dark:bg-[#171B22]/95 backdrop-blur border border-neutral-200 dark:border-[#2A313D] shadow-sm max-w-[calc(100%-220px)] overflow-x-auto studio-scroll ${
            showLibrary ? 'left-3' : 'left-[106px]'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-neutral-400 shrink-0 mr-0.5" />
          {groupBoundsList.map((gb) => (
            <button
              key={gb.group.id}
              type="button"
              onClick={() => {
                onToggleGroup(gb.group.id);
                if (gb.group.collapsed) {
                  setTimeout(() => focusGroup(gb.group.id), 40);
                }
              }}
              title={gb.group.collapsed ? `Expand ${gb.group.name}` : `Collapse ${gb.group.name}`}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                gb.group.collapsed
                  ? 'bg-neutral-100 dark:bg-[#222938] text-neutral-500 dark:text-neutral-400 opacity-80'
                  : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5'
              }`}
            >
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: gb.group.color }}
              />
              <span>{gb.group.name}</span>
              {gb.group.collapsed ? (
                <ChevronRight className="w-3 h-3 text-neutral-400" />
              ) : (
                <ChevronDown className="w-3 h-3 text-neutral-400" />
              )}
            </button>
          ))}
          <div className="w-px h-4 bg-neutral-200 dark:bg-[#2A313D] mx-0.5 shrink-0" />
          <button
            type="button"
            onClick={() => {
              if (anyCollapsed) onExpandAllGroups();
              else onCollapseAllGroups();
              setTimeout(fitView, 60);
            }}
            title={anyCollapsed ? 'Expand all groups' : 'Collapse all groups'}
            className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
          >
            {anyCollapsed ? (
              <>
                <ChevronsUpDown className="w-3.5 h-3.5" />
                <span>Expand</span>
              </>
            ) : (
              <>
                <ChevronsDownUp className="w-3.5 h-3.5" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Cycle Warning Banner */}
      {evaluation.hasCycle && (
        <div
          data-no-pan="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium shadow-md"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Circular loop detected in your wires — unplug one connection to resume exact math.</span>
        </div>
      )}

      {/* World Container */}
      <div
        className="absolute top-0 left-0 origin-top-left will-change-transform"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        }}
      >
        {/* Expanded Group Color-Coded Backdrop Frames */}
        {groupBoundsList
          .filter((gb) => !gb.group.collapsed)
          .map((gb) => (
            <div
              key={gb.group.id}
              style={{
                transform: `translate(${gb.x}px, ${gb.y}px)`,
                width: gb.width,
                height: gb.height,
                borderColor: `${gb.group.color}66`,
                backgroundColor: `${gb.group.color}0D`,
              }}
              className="absolute top-0 left-0 rounded-2xl border-2 border-dashed pointer-events-none"
            >
              {/* Group Header Bar */}
              <div
                data-no-pan="true"
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                    style={{ backgroundColor: gb.group.color }}
                  />
                  <input
                    type="text"
                    value={gb.group.name}
                    aria-label="Group name"
                    onChange={(e) => onRenameGroup(gb.group.id, e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="bg-transparent text-xs font-bold tracking-wide text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-blue-500/40 rounded px-1 -mx-1 w-[150px] truncate"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                    {gb.summaryText} · {gb.members.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleGroup(gb.group.id)}
                  title={`Collapse ${gb.group.name}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/85 dark:bg-[#171B22]/85 border border-neutral-200 dark:border-[#2C3442] text-[10px] font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white shadow-sm"
                >
                  <ChevronDown className="w-3 h-3" />
                  Hide
                </button>
              </div>
            </div>
          ))}

        {/* SVG Connections Layer */}
        <svg
          className="absolute top-0 left-0 overflow-visible pointer-events-none"
          style={{ width: 1, height: 1 }}
        >
          {edges.map((edge) => {
            const srcNode = nodes.find((n) => n.id === edge.sourceId);
            const dstNode = nodes.find((n) => n.id === edge.targetId);
            if (!srcNode || !dstNode) return null;

            // Hide wires strictly inside the same collapsed group
            if (
              srcNode.groupId &&
              srcNode.groupId === dstNode.groupId &&
              collapsedGroupById.has(srcNode.groupId)
            ) {
              return null;
            }

            const srcPort = getPortDef(srcNode, edge.sourcePort, 'out');
            const p1 = getPortWorldPos(edge.sourceId, 'out', edge.sourcePort);
            const p2 = getPortWorldPos(edge.targetId, 'in', edge.targetPort);
            const { d, mx, my } = cubicPath(p1.x, p1.y, p2.x, p2.y);

            const isSelected = selectedEdgeId === edge.id;
            const isHovered = hoveredEdgeId === edge.id;
            const isRelated =
              !selectedNodeId ||
              edge.sourceId === selectedNodeId ||
              edge.targetId === selectedNodeId;
            const wireColor = srcPort ? PORT_COLORS[srcPort.kind] : '#64748B';
            const val = evaluation.edgeValues[edge.id] ?? 0;
            const split = edge.splitPercent ?? 100;

            return (
              <g
                key={edge.id}
                className="pointer-events-auto cursor-pointer"
                onMouseEnter={() => setHoveredEdgeId(edge.id)}
                onMouseLeave={() => setHoveredEdgeId(null)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectNode(null);
                  onSelectEdge(edge.id);
                }}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={18} />
                <path
                  d={d}
                  fill="none"
                  stroke={isSelected ? wireColor : 'rgba(255,255,255,0.6)'}
                  className="dark:stroke-[#0E1116]/70"
                  strokeWidth={isSelected ? 6 : 4}
                  strokeOpacity={isSelected ? 0.25 : 0.7}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={wireColor}
                  strokeWidth={isSelected || isHovered ? 2.8 : 2}
                  strokeOpacity={isSelected || isHovered ? 1 : isRelated ? 0.85 : 0.2}
                  strokeDasharray={isSelected || (selectedNodeId && isRelated) ? '7 5' : undefined}
                  className={isSelected || (selectedNodeId && isRelated) ? 'wire-flow-active' : ''}
                />
                <polygon
                  points={`${p2.x - 10},${p2.y - 4.5} ${p2.x - 2},${p2.y} ${p2.x - 10},${p2.y + 4.5}`}
                  fill={wireColor}
                  fillOpacity={isSelected || isHovered ? 1 : isRelated ? 0.9 : 0.25}
                />
                {(isSelected || isHovered || (selectedNodeId && isRelated)) && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <rect
                      x={-48}
                      y={-11}
                      width={96}
                      height={22}
                      rx={5}
                      className="fill-white dark:fill-[#1A1F29] stroke-neutral-200 dark:stroke-[#323A49]"
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      className="fill-neutral-900 dark:fill-neutral-100 font-mono text-[10px] font-medium"
                    >
                      {srcPort?.kind === 'weight'
                        ? `${Math.round(val).toLocaleString()}g`
                        : srcPort?.kind === 'percent'
                          ? `${val.toFixed(1)}%`
                          : formatMoney(val, { currency, compact: Math.abs(val) >= 100000 })}
                      {split !== 100 ? ` · ${split}%` : ''}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {wireDrag && (
            <path
              d={cubicPath(wireDrag.x1, wireDrag.y1, wireDrag.x2, wireDrag.y2).d}
              fill="none"
              stroke={wireDrag.color}
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
          )}
        </svg>

        {/* Collapsed Group Summary Cards */}
        {groupBoundsList
          .filter((gb) => gb.group.collapsed)
          .map((gb) => (
            <div
              key={`collapsed_${gb.group.id}`}
              data-no-pan="true"
              style={{
                transform: `translate(${gb.anchorX}px, ${gb.anchorY}px)`,
                width: COLLAPSED_W,
                height: COLLAPSED_H,
                borderColor: gb.group.color,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onToggleGroup(gb.group.id)}
              className="absolute top-0 left-0 rounded-xl border-2 bg-white dark:bg-[#171B22] shadow-md hover:shadow-lg transition-shadow p-3.5 cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-[3px] shrink-0"
                    style={{ backgroundColor: gb.group.color }}
                  />
                  <span className="text-[13px] font-bold text-neutral-900 dark:text-neutral-100 truncate">
                    {gb.group.name}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#232A38] text-[10px] font-medium text-neutral-600 dark:text-neutral-300 shrink-0">
                  <ChevronRight className="w-3 h-3" />
                  Expand
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-[#242A35]">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {gb.subText}
                </span>
                <span className="font-mono text-base font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 shrink-0">
                  {gb.summaryText}
                </span>
              </div>
            </div>
          ))}

        {/* Visible Nodes Layer */}
        {nodes
          .filter((n) => !hiddenNodeIds.has(n.id))
          .map((node) => (
            <NodeCard
              key={node.id}
              node={node}
              evaluated={evaluation.nodes[node.id]}
              currency={currency}
              isSelected={selectedNodeId === node.id}
              isHighlighted={relatedNodeIds.has(node.id)}
              isCycleNode={evaluation.cycleNodeIds.includes(node.id)}
              isConnectingFrom={
                wireDrag ? { nodeId: wireDrag.sourceId, portId: wireDrag.sourcePort } : null
              }
              connectedPorts={connectedPortsByNode[node.id] ?? new Set()}
              onSelect={(id) => {
                onSelectEdge(null);
                onSelectNode(id);
              }}
              onStartDrag={handleStartNodeDrag}
              onStartWire={handleStartWire}
              onCompleteWire={handleCompleteWire}
              onPortHover={setHoveredPort}
              onDuplicate={onDuplicateNode}
              onDelete={onDeleteNode}
              onUpdateNodeTitle={onUpdateNodeTitle}
              onUpdateNodeData={onUpdateNodeData}
              onReportPortOffsets={reportPortOffsets}
            />
          ))}
      </div>

      {/* Selected Wire quick unplug chip */}
      {selectedEdgeId && (
        <div
          data-no-pan="true"
          className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] shadow-md text-xs"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="text-neutral-600 dark:text-neutral-300 font-mono tabular-nums">
            Wire: {formatMoney(evaluation.edgeValues[selectedEdgeId] ?? 0, { currency })}
          </span>
          <button
            type="button"
            onClick={() => onDeleteEdge(selectedEdgeId)}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 hover:bg-red-100 font-medium"
          >
            <Trash2 className="w-3 h-3" />
            Unplug
          </button>
        </div>
      )}

      {/* Double-Click Quick-Add Popover */}
      {quickAddPos && (
        <div
          data-no-pan="true"
          style={{
            left: Math.min(quickAddPos.screenX, (containerRef.current?.clientWidth ?? 800) - 210),
            top: Math.min(quickAddPos.screenY, (containerRef.current?.clientHeight ?? 600) - 320),
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute z-40 w-[200px] rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] shadow-xl p-1.5 max-h-[300px] overflow-y-auto studio-scroll"
        >
          <div className="px-2 py-1 text-[11px] font-medium text-neutral-400 border-b border-neutral-100 dark:border-[#242A35] mb-1">
            Add Node Here
          </div>
          {(Object.keys(NODE_TYPE_META) as NodeType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                onAddNodeAt(type, quickAddPos.worldX - 110, quickAddPos.worldY - 30);
                setQuickAddPos(null);
              }}
              className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-left rounded-md hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-800 dark:text-neutral-200"
            >
              <span
                className="w-2 h-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: NODE_TYPE_META[type].defaultColor }}
              />
              <span>{NODE_TYPE_META[type].label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Bottom Floating Figma-Style Canvas Toolbar */}
      <div
        data-no-pan="true"
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/95 dark:bg-[#171B22]/95 backdrop-blur border border-neutral-200 dark:border-[#2A313D] shadow-md"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setTool('select')}
          title="Select & Move (V)"
          className={`p-1.5 rounded-lg transition-colors ${
            tool === 'select'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10'
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setTool('pan')}
          title="Pan Canvas (Space + Drag)"
          className={`p-1.5 rounded-lg transition-colors ${
            tool === 'pan'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10'
          }`}
        >
          <Hand className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-neutral-200 dark:bg-[#2A313D] mx-1" />

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-neutral-200 dark:bg-[#2A313D] mx-1" />

        <button
          type="button"
          onClick={() => zoomStep(-0.12)}
          title="Zoom Out"
          className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono text-[11px] tabular-nums text-neutral-700 dark:text-neutral-300 w-10 text-center select-none">
          {Math.round(viewport.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomStep(0.12)}
          title="Zoom In"
          className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={fitView}
          title="Fit all nodes"
          className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-neutral-200 dark:bg-[#2A313D] mx-1" />

        <button
          type="button"
          onClick={() => setSnapToGrid((s) => !s)}
          title="Snap to grid"
          className={`p-1.5 rounded-lg transition-colors ${
            snapToGrid
              ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
              : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/10'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            onAutoLayout();
            setTimeout(fitView, 60);
          }}
          title="Auto-arrange flow left-to-right"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/10 whitespace-nowrap"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Auto-Layout
        </button>

        {onToggleQuickSheet && (
          <>
            <div className="w-px h-4 bg-neutral-200 dark:bg-[#2A313D] mx-1" />
            <button
              type="button"
              onClick={onToggleQuickSheet}
              title="Toggle live background spreadsheet drawer"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                showQuickSheet
                  ? 'bg-emerald-600 text-white'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/10'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Sheet
            </button>
          </>
        )}
      </div>
    </div>
  );
};
