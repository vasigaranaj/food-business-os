import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BusinessExpense,
  BusinessOS,
  BusinessPageId,
  BusinessProfile,
  MasterIngredient,
  MenuItemSpec,
  StaffRole,
  SubMenu,
} from './types/business';
import type {
  FlowEdge,
  FlowNode,
  GroupCategory,
  NodeData,
  NodeGroup,
  NodeType,
  Scenario,
  SimulationState,
  ThemeMode,
} from './types/flow';
import { DEFAULT_SIMULATION } from './types/flow';
import { buildDefaultBusinessOS, generateCanvasFromBusinessOS } from './data/defaultBusiness';
import { computeBusinessOS } from './engine/businessCalc';
import { attachDefaultGroups, buildPresets, autoLayoutNodes } from './data/presets';
import { evaluateGraph, isSimulationActive } from './engine/evaluator';
import { COLOR_SWATCHES, createDefaultNode } from './engine/nodeDefs';
import { escapeCsvCell, formatMoney, roundPenny, uid } from './utils/format';
import { BusinessSidebar } from './components/BusinessSidebar';
import { BusinessOverviewPage } from './components/pages/BusinessOverviewPage';
import { OperationsPage } from './components/pages/OperationsPage';
import { MenusPage } from './components/pages/MenusPage';
import { ItemBuilderPage } from './components/pages/ItemBuilderPage';
import { IngredientsPage } from './components/pages/IngredientsPage';
import { ManpowerPage } from './components/pages/ManpowerPage';
import { ExpensesPage } from './components/pages/ExpensesPage';
import { ProjectionsPage } from './components/pages/ProjectionsPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { NodeLibrary } from './components/NodeLibrary';
import { NodeCanvas } from './components/NodeCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { MenuProfitView } from './components/MenuProfitView';
import { OfferLabView } from './components/OfferLabView';
import { BusinessSheetView } from './components/BusinessSheetView';

const BIZ_STORAGE_KEY = 'foodflow_business_os_v1';
const SCENARIO_STORAGE_KEY = 'foodflow_scenarios_v3';
const THEME_KEY = 'foodflow_theme_v1';
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'];

function loadBusinessOS(): BusinessOS {
  try {
    const raw = localStorage.getItem(BIZ_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BusinessOS;
      if (parsed && parsed.profile && Array.isArray(parsed.subMenus) && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return buildDefaultBusinessOS();
}

function loadScenarios(biz: BusinessOS): Scenario[] {
  try {
    const raw = localStorage.getItem(SCENARIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Scenario[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(attachDefaultGroups);
      }
    }
  } catch {
    // fallback
  }
  return [generateCanvasFromBusinessOS(biz), ...buildPresets()];
}

function defaultGroupCategoryForType(type: NodeType, data: NodeData): GroupCategory | null {
  switch (type) {
    case 'ingredient':
      return 'ingredients';
    case 'batch_prep':
      return 'prep';
    case 'portion_plate':
      return 'plate';
    case 'menu_item':
    case 'revenue':
      return 'sales';
    case 'expense':
      return data.expenseCategory === 'cogs' ? 'direct_cost' : 'overhead';
    case 'offer':
      return 'promo';
    case 'business_hub':
    case 'roi':
    case 'math':
      return 'profit';
    default:
      return null;
  }
}

export default function App() {
  const [business, setBusiness] = useState<BusinessOS>(() => loadBusinessOS());
  const [scenarios, setScenarios] = useState<Scenario[]>(() => loadScenarios(loadBusinessOS()));
  const [activeScenarioId, setActiveScenarioId] = useState<string>(() => {
    const initialBiz = loadBusinessOS();
    return loadScenarios(initialBiz)[0].id;
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === 'dark' || stored === 'light') return stored;
    } catch {
      // ignore
    }
    return 'light';
  });

  // 10-Page OS Navigation State
  const [activePage, setActivePage] = useState<BusinessPageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => loadBusinessOS().items[0]?.id ?? null);
  const [canvasSubTab, setCanvasSubTab] = useState<'canvas' | 'matrix' | 'offers' | 'sheet'>('canvas');

  // Shared What-If Business Simulator
  const [simulation, setSimulation] = useState<SimulationState>({ ...DEFAULT_SIMULATION });
  const [simOpen, setSimOpen] = useState(false);

  // Node Canvas State
  const [showLibrary, setShowLibrary] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [showQuickSheet, setShowQuickSheet] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [past, setPast] = useState<Array<{ nodes: FlowNode[]; edges: FlowEdge[] }>>([]);
  const [future, setFuture] = useState<Array<{ nodes: FlowNode[]; edges: FlowEdge[] }>>([]);

  // Menus & toast
  const [scenarioMenuOpen, setScenarioMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persistence
  useEffect(() => {
    try {
      localStorage.setItem(BIZ_STORAGE_KEY, JSON.stringify(business));
    } catch {
      // ignore
    }
  }, [business]);

  useEffect(() => {
    try {
      localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(scenarios));
    } catch {
      // ignore
    }
  }, [scenarios]);

  useEffect(() => {
    const closeMenus = () => {
      setScenarioMenuOpen(false);
      setExportMenuOpen(false);
    };
    window.addEventListener('click', closeMenus);
    return () => window.removeEventListener('click', closeMenus);
  }, []);

  // Live Business OS Computations (Base + Simulated)
  const simActive = isSimulationActive(simulation);
  const baseComputedBiz = useMemo(() => computeBusinessOS(business, DEFAULT_SIMULATION), [business]);
  const computedBiz = useMemo(
    () => (simActive ? computeBusinessOS(business, simulation) : baseComputedBiz),
    [business, simulation, simActive, baseComputedBiz]
  );

  // Active Canvas Scenario Computations
  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0],
    [scenarios, activeScenarioId]
  );
  const activeGroups = useMemo(() => activeScenario.groups ?? [], [activeScenario.groups]);
  const baseEvaluation = useMemo(
    () => evaluateGraph(activeScenario.nodes, activeScenario.edges),
    [activeScenario.nodes, activeScenario.edges]
  );
  const evaluation = useMemo(
    () => (simActive ? evaluateGraph(activeScenario.nodes, activeScenario.edges, simulation) : baseEvaluation),
    [activeScenario.nodes, activeScenario.edges, simulation, simActive, baseEvaluation]
  );

  // --- BUSINESS OS CRUD HANDLERS ---
  const handleUpdateProfile = useCallback((patch: Partial<BusinessProfile>) => {
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const handleAddSubMenu = useCallback(() => {
    const id = uid('sm');
    setBusiness((prev) => {
      const idx = prev.subMenus.length;
      const newMenu: SubMenu = {
        id,
        name: `Sub Menu ${idx + 1} · New Category`,
        code: `SM-0${idx + 1}`,
        color: COLOR_SWATCHES[idx % COLOR_SWATCHES.length],
        description: 'New menu group',
        station: 'Main Kitchen',
        active: true,
      };
      return { ...prev, updatedAt: new Date().toISOString(), subMenus: [...prev.subMenus, newMenu] };
    });
    setActivePage('menus');
    showToast('New sub-menu created');
  }, [showToast]);

  const handleUpdateSubMenu = useCallback((id: string, patch: Partial<SubMenu>) => {
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      subMenus: prev.subMenus.map((sm) => (sm.id === id ? { ...sm, ...patch } : sm)),
    }));
  }, []);

  const handleDeleteSubMenu = useCallback(
    (id: string) => {
      setBusiness((prev) => {
        if (prev.subMenus.length <= 1) return prev;
        const remaining = prev.subMenus.filter((sm) => sm.id !== id);
        const fallbackId = remaining[0].id;
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          subMenus: remaining,
          items: prev.items.map((it) => (it.subMenuId === id ? { ...it, subMenuId: fallbackId } : it)),
        };
      });
      showToast('Sub-menu deleted (items moved)');
    },
    [showToast]
  );

  const handleAddNewItem = useCallback(
    (subMenuId?: string) => {
      const id = uid('item');
      setBusiness((prev) => {
        const targetSmId = subMenuId ?? prev.subMenus[0]?.id;
        const sm = prev.subMenus.find((s) => s.id === targetSmId);
        const newItem: MenuItemSpec = {
          id,
          subMenuId: targetSmId,
          name: 'New Menu Item',
          code: `IT-${String(prev.items.length + 1).padStart(2, '0')}`,
          diet: 'veg',
          active: true,
          unitLabel: 'plate',
          pieceLabel: 'pc',
          batchYieldCount: 20,
          piecesPerServing: 1,
          cookedYieldGrams: 2000,
          targetGramsPerPiece: 100,
          batchExtraFuelCost: 20,
          ingredients: [
            { id: uid('rl'), name: 'Main Ingredient', qty: 500, unit: 'g', batchCost: 120, wastePct: 0 },
            { id: uid('rl'), name: 'Spices & Oil', qty: 100, unit: 'g', batchCost: 35, wastePct: 0 },
          ],
          packingItems: [
            { id: uid('pk'), name: 'Box / Container', costPerItem: 5 },
            { id: uid('pk'), name: 'Cutlery / Bag', costPerItem: 2 },
          ],
          prepTimeBatchMins: 30,
          cookTimePerOrderMins: 4,
          shelfLifeHours: 8,
          storageNote: 'chilled',
          station: sm?.station ?? 'Main Kitchen',
          manualLaborPerItem: null,
          manualOverheadPerItem: null,
          overheadCountFactor: 1.0,
          targetMarginPct: 30,
          sellingPrice: 60,
          dailyProjectedQty: 15,
          weekdayMultiplier: 0.9,
          weekendMultiplier: 1.3,
        };
        return { ...prev, updatedAt: new Date().toISOString(), items: [...prev.items, newItem] };
      });
      setSelectedItemId(id);
      setActivePage('item_builder');
      showToast('Added new menu item — fill recipe & 30% price');
    },
    [showToast]
  );

  const handleUpdateItem = useCallback((id: string, patch: Partial<MenuItemSpec>) => {
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  }, []);

  const handleDeleteItem = useCallback(
    (id: string) => {
      setBusiness((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        items: prev.items.filter((it) => it.id !== id),
      }));
      if (selectedItemId === id) {
        setSelectedItemId(null);
      }
      showToast('Menu item deleted');
    },
    [selectedItemId, showToast]
  );

  const handleAddMasterIngredient = useCallback(() => {
    const newIng: MasterIngredient = {
      id: uid('mi'),
      name: 'New Raw Material',
      category: 'produce',
      unit: 'g',
      packSize: 1000,
      packUnit: '1 kg',
      packPrice: 80,
      wastePct: 0,
      supplier: 'Local Vendor',
      shelfLifeDays: 5,
      storage: 'ambient',
      reorderDays: 2,
      currentStockQty: 5000,
    };
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      ingredients: [...prev.ingredients, newIng],
    }));
    showToast('Ingredient added');
  }, [showToast]);

  const handleUpdateMasterIngredient = useCallback((id: string, patch: Partial<MasterIngredient>) => {
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      ingredients: prev.ingredients.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  }, []);

  const handleDeleteMasterIngredient = useCallback(
    (id: string) => {
      setBusiness((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        ingredients: prev.ingredients.filter((i) => i.id !== id),
      }));
      showToast('Ingredient removed');
    },
    [showToast]
  );

  const handleAddStaffRole = useCallback(() => {
    const newRole: StaffRole = {
      id: uid('st'),
      role: 'New Kitchen Role',
      headcount: 1,
      monthlySalaryPerPerson: 15000,
      hoursPerDay: 8,
      daysPerMonth: 28,
      subMenuIds: [],
      station: 'All Stations',
    };
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: [...prev.staff, newRole],
    }));
    showToast('Staff role added');
  }, [showToast]);

  const handleUpdateStaffRole = useCallback((id: string, patch: Partial<StaffRole>) => {
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: prev.staff.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const handleDeleteStaffRole = useCallback(
    (id: string) => {
      setBusiness((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        staff: prev.staff.filter((r) => r.id !== id),
      }));
      showToast('Role removed');
    },
    [showToast]
  );

  const handleAddExpense = useCallback(() => {
    const newExp: BusinessExpense = {
      id: uid('ex'),
      name: 'New Expense',
      category: 'other',
      mode: 'fixed',
      monthlyAmount: 2500,
      percentOfSales: 0,
    };
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      expenses: [...prev.expenses, newExp],
    }));
    showToast('Expense line added');
  }, [showToast]);

  const handleUpdateExpense = useCallback((id: string, patch: Partial<BusinessExpense>) => {
    setBusiness((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      expenses: prev.expenses.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)),
    }));
  }, []);

  const handleDeleteExpense = useCallback(
    (id: string) => {
      setBusiness((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        expenses: prev.expenses.filter((ex) => ex.id !== id),
      }));
      showToast('Expense removed');
    },
    [showToast]
  );

  // Sync Business OS directly to a visual Node Canvas graph
  const handleSyncCanvasFromOS = useCallback(() => {
    const generated = generateCanvasFromBusinessOS(business);
    setScenarios((prev) => [generated, ...prev.filter((s) => !s.id.startsWith('os_canvas_'))]);
    setActiveScenarioId(generated.id);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setCanvasSubTab('canvas');
    setActivePage('canvas');
    showToast('Node Canvas synced with Business OS');
  }, [business, showToast]);

  // --- NODE CANVAS HANDLERS ---
  const commitGraph = useCallback(
    (
      updater: (prev: { nodes: FlowNode[]; edges: FlowEdge[]; groups: NodeGroup[] }) => {
        nodes: FlowNode[];
        edges: FlowEdge[];
        groups?: NodeGroup[];
      },
      recordHistory = true
    ) => {
      setScenarios((prevScenarios) =>
        prevScenarios.map((sc) => {
          if (sc.id !== activeScenario.id) return sc;
          if (recordHistory) {
            setPast((p) => [...p.slice(-39), { nodes: sc.nodes, edges: sc.edges }]);
            setFuture([]);
          }
          const next = updater({ nodes: sc.nodes, edges: sc.edges, groups: sc.groups ?? [] });
          return {
            ...sc,
            nodes: next.nodes,
            edges: next.edges,
            groups: next.groups ?? sc.groups ?? [],
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    [activeScenario.id]
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const last = prevPast[prevPast.length - 1];
      setFuture((f) => [{ nodes: activeScenario.nodes, edges: activeScenario.edges }, ...f.slice(0, 39)]);
      setScenarios((prev) =>
        prev.map((sc) =>
          sc.id === activeScenario.id
            ? { ...sc, nodes: last.nodes, edges: last.edges, updatedAt: new Date().toISOString() }
            : sc
        )
      );
      return prevPast.slice(0, -1);
    });
  }, [activeScenario.id, activeScenario.nodes, activeScenario.edges]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-39), { nodes: activeScenario.nodes, edges: activeScenario.edges }]);
      setScenarios((prev) =>
        prev.map((sc) =>
          sc.id === activeScenario.id
            ? { ...sc, nodes: next.nodes, edges: next.edges, updatedAt: new Date().toISOString() }
            : sc
        )
      );
      return prevFuture.slice(1);
    });
  }, [activeScenario.id, activeScenario.nodes, activeScenario.edges]);

  const handleAddNodeAt = useCallback(
    (type: NodeType, x: number, y: number) => {
      const node = createDefaultNode(type, x, y);
      commitGraph((prev) => {
        const nextEdges = [...prev.edges];
        const cat = defaultGroupCategoryForType(type, node.data);
        const matchingGroup = cat ? prev.groups.find((g) => g.category === cat) : undefined;
        if (matchingGroup) node.groupId = matchingGroup.id;

        const hub = prev.nodes.find((n) => n.type === 'business_hub');
        const batch = prev.nodes.find((n) => n.type === 'batch_prep');
        if (type === 'ingredient' && batch) {
          nextEdges.push({ id: uid('edge'), sourceId: node.id, sourcePort: 'cost', targetId: batch.id, targetPort: 'ing_cost', splitPercent: 100 });
        } else if (hub && type === 'menu_item') {
          nextEdges.push(
            { id: uid('edge'), sourceId: node.id, sourcePort: 'revenue', targetId: hub.id, targetPort: 'revenue', splitPercent: 100 },
            { id: uid('edge'), sourceId: node.id, sourcePort: 'cogs', targetId: hub.id, targetPort: 'cogs', splitPercent: 100 }
          );
        } else if (hub && type === 'expense') {
          nextEdges.push({ id: uid('edge'), sourceId: node.id, sourcePort: 'amount', targetId: hub.id, targetPort: 'expenses', splitPercent: 100 });
        }
        return { nodes: [...prev.nodes, node], edges: nextEdges };
      });
      setSelectedEdgeId(null);
      setSelectedNodeId(node.id);
      setShowInspector(true);
      showToast(`Added ${node.title}`);
    },
    [commitGraph, showToast]
  );

  const handleAddNodeFromLibrary = useCallback(
    (type: NodeType) => {
      const offset = (activeScenario.nodes.length % 6) * 32;
      handleAddNodeAt(type, 260 + offset, 180 + offset);
    },
    [activeScenario.nodes.length, handleAddNodeAt]
  );

  const handleMoveNode = useCallback(
    (id: string, x: number, y: number, commit = false) => {
      commitGraph((prev) => ({ nodes: prev.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)), edges: prev.edges }), commit);
    },
    [commitGraph]
  );

  const handleUpdateNode = useCallback(
    (id: string, patch: Partial<FlowNode>) => {
      commitGraph((prev) => ({ nodes: prev.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)), edges: prev.edges }), false);
    },
    [commitGraph]
  );

  const handleUpdateNodeData = useCallback(
    (id: string, dataPatch: Partial<NodeData>) => {
      commitGraph(
        (prev) => ({ nodes: prev.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...dataPatch } } : n)), edges: prev.edges }),
        false
      );
    },
    [commitGraph]
  );

  const handleDuplicateNode = useCallback(
    (id: string) => {
      const target = activeScenario.nodes.find((n) => n.id === id);
      if (!target) return;
      const copy: FlowNode = { ...JSON.parse(JSON.stringify(target)), id: uid('node'), title: `${target.title} Copy`, x: target.x + 36, y: target.y + 36 };
      commitGraph((prev) => ({ nodes: [...prev.nodes, copy], edges: prev.edges }));
      setSelectedNodeId(copy.id);
    },
    [activeScenario.nodes, commitGraph]
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      commitGraph((prev) => ({
        nodes: prev.nodes.filter((n) => n.id !== id),
        edges: prev.edges.filter((e) => e.sourceId !== id && e.targetId !== id),
      }));
      if (selectedNodeId === id) setSelectedNodeId(null);
    },
    [commitGraph, selectedNodeId]
  );

  const handleAddEdge = useCallback(
    (sourceId: string, sourcePort: string, targetId: string, targetPort: string) => {
      if (sourceId === targetId) return;
      commitGraph((prev) => {
        if (prev.edges.some((e) => e.sourceId === sourceId && e.sourcePort === sourcePort && e.targetId === targetId && e.targetPort === targetPort)) return prev;
        return { nodes: prev.nodes, edges: [...prev.edges, { id: uid('edge'), sourceId, sourcePort, targetId, targetPort, splitPercent: 100 }] };
      });
    },
    [commitGraph]
  );

  const handleUpdateEdge = useCallback(
    (id: string, patch: Partial<FlowEdge>) => {
      commitGraph((prev) => ({ nodes: prev.nodes, edges: prev.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) }), false);
    },
    [commitGraph]
  );

  const handleDeleteEdge = useCallback(
    (id: string) => {
      commitGraph((prev) => ({ nodes: prev.nodes, edges: prev.edges.filter((e) => e.id !== id) }));
      if (selectedEdgeId === id) setSelectedEdgeId(null);
    },
    [commitGraph, selectedEdgeId]
  );

  const handleToggleGroup = useCallback(
    (groupId: string) => {
      commitGraph((prev) => ({ ...prev, groups: prev.groups.map((g) => (g.id === groupId ? { ...g, collapsed: !g.collapsed } : g)) }), false);
    },
    [commitGraph]
  );

  const handleExpandAllGroups = useCallback(() => {
    commitGraph((prev) => ({ ...prev, groups: prev.groups.map((g) => ({ ...g, collapsed: false })) }), false);
  }, [commitGraph]);

  const handleCollapseAllGroups = useCallback(() => {
    commitGraph((prev) => ({ ...prev, groups: prev.groups.map((g) => ({ ...g, collapsed: true })) }), false);
  }, [commitGraph]);

  const handleUpdateGroup = useCallback(
    (groupId: string, patch: Partial<NodeGroup>) => {
      commitGraph((prev) => ({ ...prev, groups: prev.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)) }), false);
    },
    [commitGraph]
  );

  const handleAssignNodeGroup = useCallback(
    (nodeId: string, groupId: string | undefined) => {
      commitGraph((prev) => ({ ...prev, nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, groupId } : n)) }), false);
    },
    [commitGraph]
  );

  const handleCreateGroup = useCallback(
    (name: string, color: string, category: GroupCategory): string => {
      const id = uid('grp');
      commitGraph((prev) => ({ ...prev, groups: [...prev.groups, { id, name, color, category, collapsed: false }] }), false);
      return id;
    },
    [commitGraph]
  );

  // Full Business OS CSV Export
  const handleExportFullCsv = () => {
    const lines: string[] = [];
    lines.push(['BUSINESS SUMMARY', business.profile.name, `Currency: ${business.profile.currency}`].map(escapeCsvCell).join(','));
    lines.push(['Metric', 'Base Monthly', 'Simulated Monthly', 'Difference'].map(escapeCsvCell).join(','));
    lines.push(['Gross Sales', baseComputedBiz.grossSalesMonthly.toFixed(2), computedBiz.grossSalesMonthly.toFixed(2), (computedBiz.grossSalesMonthly - baseComputedBiz.grossSalesMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Net Sales', baseComputedBiz.netSalesMonthly.toFixed(2), computedBiz.netSalesMonthly.toFixed(2), (computedBiz.netSalesMonthly - baseComputedBiz.netSalesMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Food Cost (COGS)', baseComputedBiz.totalFoodCostMonthly.toFixed(2), computedBiz.totalFoodCostMonthly.toFixed(2), (computedBiz.totalFoodCostMonthly - baseComputedBiz.totalFoodCostMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Packing Cost', baseComputedBiz.totalPackingCostMonthly.toFixed(2), computedBiz.totalPackingCostMonthly.toFixed(2), (computedBiz.totalPackingCostMonthly - baseComputedBiz.totalPackingCostMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Manpower', baseComputedBiz.totalManpowerMonthly.toFixed(2), computedBiz.totalManpowerMonthly.toFixed(2), (computedBiz.totalManpowerMonthly - baseComputedBiz.totalManpowerMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Fixed Overhead', baseComputedBiz.totalFixedOverheadMonthly.toFixed(2), computedBiz.totalFixedOverheadMonthly.toFixed(2), (computedBiz.totalFixedOverheadMonthly - baseComputedBiz.totalFixedOverheadMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['EBITDA', baseComputedBiz.ebitdaMonthly.toFixed(2), computedBiz.ebitdaMonthly.toFixed(2), (computedBiz.ebitdaMonthly - baseComputedBiz.ebitdaMonthly).toFixed(2)].map(escapeCsvCell).join(','));
    lines.push(['Net Profit', baseComputedBiz.netProfitMonthly.toFixed(2), computedBiz.netProfitMonthly.toFixed(2), (computedBiz.netProfitMonthly - baseComputedBiz.netProfitMonthly).toFixed(2)].map(escapeCsvCell).join(','));

    lines.push('');
    lines.push(['Sub-Menu', 'Item', 'Batch Yield', 'Food Cost', 'Packing', 'Labor', 'Overhead', 'Full Cost', 'Prep Mins', 'Shelf Hrs', '30% Price', 'Sell Price', 'Net Margin %', 'Daily Qty', 'Monthly Profit'].map(escapeCsvCell).join(','));
    computedBiz.items.forEach((ci) => {
      lines.push([
        ci.subMenuName, ci.item.name, ci.sellablePlatesPerBatch,
        ci.foodMakingCostPerItem.toFixed(2), ci.packingCostPerItem.toFixed(2), ci.laborCostPerItem.toFixed(2),
        ci.overheadCostPerItem.toFixed(2), ci.fullMakingCostPerItem.toFixed(2),
        ci.item.prepTimeBatchMins, ci.item.shelfLifeHours,
        Math.ceil(ci.suggestedPrice30Margin), ci.item.sellingPrice.toFixed(2),
        `${ci.actualMarginPct.toFixed(1)}%`, ci.item.dailyProjectedQty, ci.monthlyProfit.toFixed(2),
      ].map(escapeCsvCell).join(','));
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-full-business.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Full Business CSV downloaded');
  };

  const handleExportJson = () => {
    const payload = { version: 'foodflow_os_v1', business, scenarios };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Full backup JSON saved');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.business && parsed.business.profile) {
          setBusiness(parsed.business);
          if (Array.isArray(parsed.scenarios) && parsed.scenarios.length > 0) {
            setScenarios(parsed.scenarios.map(attachDefaultGroups));
            setActiveScenarioId(parsed.scenarios[0].id);
          }
          showToast('Business OS backup imported');
        } else if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          const imported = attachDefaultGroups({ ...parsed, id: uid('sc'), updatedAt: new Date().toISOString() });
          setScenarios((prev) => [imported, ...prev]);
          setActiveScenarioId(imported.id);
          setActivePage('canvas');
          showToast(`Imported canvas ${imported.name}`);
        } else {
          showToast('Unrecognized JSON file');
        }
      } catch {
        showToast('Could not read JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetDemo = () => {
    const fresh = buildDefaultBusinessOS();
    setBusiness(fresh);
    const freshSc = [generateCanvasFromBusinessOS(fresh), ...buildPresets()];
    setScenarios(freshSc);
    setActiveScenarioId(freshSc[0].id);
    setSelectedItemId(fresh.items[0]?.id ?? null);
    setSimulation({ ...DEFAULT_SIMULATION });
    showToast('Default restaurant structure restored');
  };

  const selectedNode = useMemo(
    () => activeScenario.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [activeScenario.nodes, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => activeScenario.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [activeScenario.edges, selectedEdgeId]
  );

  const currency = business.profile.currency;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#F3F4F6] dark:bg-[#0E1116] text-neutral-900 dark:text-neutral-100">
      <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImportJson} />

      {/* Top Navigation Bar */}
      <header className="h-[52px] shrink-0 px-4 bg-white dark:bg-[#141820] border-b border-neutral-200 dark:border-[#242A35] flex items-center justify-between gap-3 z-40">
        {/* Left: Brand + Currency + Quick Add */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setActivePage('overview')}
            className="text-[15px] font-bold tracking-tight text-neutral-900 dark:text-white whitespace-nowrap shrink-0"
          >
            FoodFlow
          </button>
          <span className="text-neutral-300 dark:text-neutral-700 select-none">/</span>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setExportMenuOpen(false);
                setScenarioMenuOpen((v) => !v);
              }}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5 max-w-[200px] whitespace-nowrap"
            >
              <span className="truncate">{business.profile.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            </button>
            {scenarioMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-[260px] rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] shadow-xl p-1.5 z-50">
                <div className="px-2.5 py-1.5 flex items-center justify-between text-xs">
                  <span className="text-neutral-500">Currency</span>
                  <select
                    value={currency}
                    onChange={(e) => handleUpdateProfile({ currency: e.target.value })}
                    className="bg-neutral-100 dark:bg-[#222833] rounded px-1.5 py-0.5 font-mono text-[11px]"
                  >
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="my-1 h-px bg-neutral-100 dark:bg-[#242A35]" />
                <button
                  type="button"
                  onClick={() => { handleSyncCanvasFromOS(); setScenarioMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                  Sync Business → Node Canvas
                </button>
                <button
                  type="button"
                  onClick={() => { handleResetDemo(); setScenarioMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Default Kitchen
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center: Live Simulator Quick Toggle + Compact KPI */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSimOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              simActive || simOpen
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                : 'border-neutral-200 dark:border-[#2C3442] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>What-If</span>
            {simActive && (
              <span className="font-mono text-[10px]">
                {simulation.salesVolumePct !== 0 ? `${simulation.salesVolumePct > 0 ? '+' : ''}${simulation.salesVolumePct}% vol` : 'Active'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleAddNewItem()}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Item
          </button>
        </div>

        {/* Right: Theme + Export */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            title="Toggle light/dark mode"
            className="p-2 rounded-lg text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/5"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => { setScenarioMenuOpen(false); setExportMenuOpen((v) => !v); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-[210px] rounded-xl bg-white dark:bg-[#171B22] border border-neutral-200 dark:border-[#2A313D] shadow-xl p-1.5 z-50">
                <button
                  type="button"
                  onClick={() => { handleExportFullCsv(); setExportMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Export Full Business CSV
                </button>
                <button
                  type="button"
                  onClick={() => { handleExportJson(); setExportMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
                >
                  <FileJson className="w-3.5 h-3.5 text-blue-600" />
                  Save Complete Backup JSON
                </button>
                <button
                  type="button"
                  onClick={() => { fileInputRef.current?.click(); setExportMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5"
                >
                  <Upload className="w-3.5 h-3.5 text-neutral-400" />
                  Import Backup JSON
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Expandable Global What-If Simulator Strip */}
      {simOpen && (
        <div className="shrink-0 px-4 py-2.5 bg-neutral-50 dark:bg-[#11151C] border-b border-neutral-200 dark:border-[#242A35] z-30">
          <div className="max-w-[1400px] mx-auto space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: 'Base', sim: { ...DEFAULT_SIMULATION } },
                  { label: '+10% Sales', sim: { ...DEFAULT_SIMULATION, salesVolumePct: 10 } },
                  { label: '+25% Sales', sim: { ...DEFAULT_SIMULATION, salesVolumePct: 25 } },
                  { label: 'Food +15%', sim: { ...DEFAULT_SIMULATION, foodCostPct: 15 } },
                  { label: 'Price +10%', sim: { ...DEFAULT_SIMULATION, priceChangePct: 10 } },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setSimulation(preset.sim)}
                    className="px-2 py-0.5 rounded-md bg-white dark:bg-[#1C222C] border border-neutral-200 dark:border-[#2E3747] text-[11px] font-medium hover:border-neutral-400"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
                <span>
                  Sales: <strong>{formatMoney(computedBiz.netSalesMonthly, { currency, compact: true })}</strong>
                </span>
                <span>
                  Food: <strong>{formatMoney(computedBiz.totalFoodCostMonthly, { currency, compact: true })}</strong>
                </span>
                <span className={computedBiz.netProfitMonthly >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}>
                  Profit: <strong>{formatMoney(computedBiz.netProfitMonthly, { currency, compact: true })}</strong>
                  {simActive && (
                    <span className="ml-1">
                      ({formatMoney(computedBiz.netProfitMonthly - baseComputedBiz.netProfitMonthly, { currency, compact: true, signed: true })})
                    </span>
                  )}
                </span>
                {simActive && (
                  <button
                    type="button"
                    onClick={() => setSimulation({ ...DEFAULT_SIMULATION })}
                    className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white underline font-sans"
                  >
                    Reset
                  </button>
                )}
                <button type="button" onClick={() => setSimOpen(false)} className="text-neutral-400 hover:text-neutral-800">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-[11px]">
              {([
                { key: 'salesVolumePct', label: 'Sales Vol', min: -50, max: 100, color: 'accent-blue-600' },
                { key: 'priceChangePct', label: 'Menu Price', min: -30, max: 50, color: 'accent-emerald-600' },
                { key: 'foodCostPct', label: 'Food Cost', min: -30, max: 50, color: 'accent-amber-500' },
                { key: 'overheadPct', label: 'Overhead', min: -30, max: 50, color: 'accent-red-500' },
                { key: 'wastePct', label: 'Extra Waste', min: 0, max: 25, color: 'accent-orange-500' },
              ] as Array<{ key: keyof SimulationState; label: string; min: number; max: number; color: string }>).map((s) => (
                <div key={s.key}>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">{s.label}</span>
                    <span className="font-mono font-semibold">{simulation[s.key] > 0 ? `+${simulation[s.key]}%` : `${simulation[s.key]}%`}</span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={simulation[s.key]}
                    onChange={(e) => setSimulation((p) => ({ ...p, [s.key]: parseFloat(e.target.value) }))}
                    className={`w-full h-1.5 rounded bg-neutral-200 dark:bg-[#2A3240] cursor-pointer ${s.color}`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Layout: 10-Page Collapsible Sidebar + Active Page Content */}
      <main className="flex-1 flex min-h-0 overflow-hidden relative">
        <BusinessSidebar
          activePage={activePage}
          computed={computedBiz}
          collapsed={sidebarCollapsed}
          onSelectPage={(p) => setActivePage(p)}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        />

        {/* PAGE 01: Whole Business */}
        {activePage === 'overview' && (
          <BusinessOverviewPage
            computed={computedBiz}
            onUpdateProfile={handleUpdateProfile}
            onNavigate={(p) => setActivePage(p)}
            onSelectItem={(id) => {
              setSelectedItemId(id);
              setActivePage('item_builder');
            }}
            onAddNewMenu={handleAddSubMenu}
            onSyncCanvas={handleSyncCanvasFromOS}
          />
        )}

        {/* PAGE 02: Operations */}
        {activePage === 'operations' && (
          <OperationsPage
            computed={computedBiz}
            onUpdateProfile={handleUpdateProfile}
            onSelectItem={(id) => {
              setSelectedItemId(id);
              setActivePage('item_builder');
            }}
          />
        )}

        {/* PAGE 03: Menus & Sub-Menus */}
        {activePage === 'menus' && (
          <MenusPage
            computed={computedBiz}
            onAddSubMenu={handleAddSubMenu}
            onUpdateSubMenu={handleUpdateSubMenu}
            onDeleteSubMenu={handleDeleteSubMenu}
            onAddItemToSubMenu={handleAddNewItem}
            onSelectItem={(id) => {
              setSelectedItemId(id);
              setActivePage('item_builder');
            }}
          />
        )}

        {/* PAGE 04: Full Item Builder */}
        {activePage === 'item_builder' && (
          <ItemBuilderPage
            computed={computedBiz}
            masterIngredients={business.ingredients}
            selectedItemId={selectedItemId}
            onSelectItem={setSelectedItemId}
            onAddNewItem={handleAddNewItem}
            onUpdateItem={handleUpdateItem}
            onDeleteItem={handleDeleteItem}
          />
        )}

        {/* PAGE 05: Master Ingredients & Inventory */}
        {activePage === 'ingredients' && (
          <IngredientsPage
            computed={computedBiz}
            onAddIngredient={handleAddMasterIngredient}
            onUpdateIngredient={handleUpdateMasterIngredient}
            onDeleteIngredient={handleDeleteMasterIngredient}
          />
        )}

        {/* PAGE 06: Manpower & Shifts */}
        {activePage === 'manpower' && (
          <ManpowerPage
            computed={computedBiz}
            staff={business.staff}
            onAddRole={handleAddStaffRole}
            onUpdateRole={handleUpdateStaffRole}
            onDeleteRole={handleDeleteStaffRole}
          />
        )}

        {/* PAGE 07: Expenses & Overhead */}
        {activePage === 'expenses' && (
          <ExpensesPage
            computed={computedBiz}
            expenses={business.expenses}
            onUpdateProfile={handleUpdateProfile}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {/* PAGE 08: Sales Projections */}
        {activePage === 'projections' && (
          <ProjectionsPage
            computed={computedBiz}
            onUpdateProfile={handleUpdateProfile}
            onUpdateItem={handleUpdateItem}
          />
        )}

        {/* PAGE 09: Nodal Flow Canvas, Menu Matrix, Offer Lab & Sheet */}
        {activePage === 'canvas' && (
          <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            {/* Compact Sub-View Toolbar */}
            <div className="shrink-0 px-3 py-1.5 bg-white dark:bg-[#141820] border-b border-neutral-200 dark:border-[#242A35] flex flex-wrap items-center justify-between gap-2 z-20">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-[#1C222C] text-xs font-medium">
                {([
                  { id: 'canvas', label: 'Node Flow' },
                  { id: 'sheet', label: 'Node Sheet' },
                  { id: 'matrix', label: 'Menu Matrix' },
                  { id: 'offers', label: 'Offer Lab' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCanvasSubTab(t.id)}
                    className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                      canvasSubTab === t.id
                        ? 'bg-white dark:bg-[#2A3240] text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={activeScenario.id}
                  onChange={(e) => {
                    setActiveScenarioId(e.target.value);
                    setSelectedNodeId(null);
                    setSelectedEdgeId(null);
                  }}
                  className="px-2 py-1 rounded-md border border-neutral-200 dark:border-[#2C3442] bg-neutral-50 dark:bg-[#1C222C] text-xs"
                >
                  {scenarios.map((sc) => (
                    <option key={sc.id} value={sc.id}>{sc.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleSyncCanvasFromOS}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-medium whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  Sync from OS
                </button>
              </div>
            </div>

            {canvasSubTab === 'canvas' && (
              <div className="flex-1 flex min-h-0 overflow-hidden relative">
                {showLibrary && (
                  <NodeLibrary onAddNode={handleAddNodeFromLibrary} onClose={() => setShowLibrary(false)} />
                )}
                <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                  <NodeCanvas
                    key={activeScenario.id}
                    nodes={activeScenario.nodes}
                    edges={activeScenario.edges}
                    groups={activeGroups}
                    evaluation={evaluation}
                    currency={activeScenario.currency}
                    selectedNodeId={selectedNodeId}
                    selectedEdgeId={selectedEdgeId}
                    showLibrary={showLibrary}
                    showInspector={showInspector}
                    showQuickSheet={showQuickSheet}
                    canUndo={past.length > 0}
                    canRedo={future.length > 0}
                    onSelectNode={setSelectedNodeId}
                    onSelectEdge={setSelectedEdgeId}
                    onMoveNode={handleMoveNode}
                    onAddNodeAt={handleAddNodeAt}
                    onUpdateNodeTitle={(id, title) => handleUpdateNode(id, { title })}
                    onUpdateNodeData={handleUpdateNodeData}
                    onDuplicateNode={handleDuplicateNode}
                    onDeleteNode={handleDeleteNode}
                    onAddEdge={handleAddEdge}
                    onDeleteEdge={handleDeleteEdge}
                    onAutoLayout={() => commitGraph((prev) => ({ nodes: autoLayoutNodes(prev.nodes), edges: prev.edges }))}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onToggleLibrary={() => setShowLibrary((v) => !v)}
                    onToggleInspector={() => setShowInspector((v) => !v)}
                    onToggleGroup={handleToggleGroup}
                    onExpandAllGroups={handleExpandAllGroups}
                    onCollapseAllGroups={handleCollapseAllGroups}
                    onRenameGroup={(groupId, name) => handleUpdateGroup(groupId, { name })}
                    onToggleQuickSheet={() => setShowQuickSheet((v) => !v)}
                  />
                  {showQuickSheet && (
                    <div className="h-[270px] shrink-0 border-t border-neutral-300 dark:border-[#2A313D] bg-white dark:bg-[#141820] flex flex-col z-20">
                      <div className="flex items-center justify-between px-3 py-1.5 bg-neutral-50 dark:bg-[#191E27] border-b border-neutral-200 dark:border-[#242A35]">
                        <span className="text-xs font-semibold">Live Background Sheet</span>
                        <button type="button" onClick={() => setShowQuickSheet(false)} className="p-1 text-neutral-500">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <BusinessSheetView
                        nodes={activeScenario.nodes}
                        baseEvaluation={baseEvaluation}
                        liveEvaluation={evaluation}
                        simulation={simulation}
                        currency={activeScenario.currency}
                        compact={true}
                        onChangeSimulation={setSimulation}
                        onApplySimulationToBase={() => setSimulation({ ...DEFAULT_SIMULATION })}
                        onUpdateNodeTitle={(id, title) => handleUpdateNode(id, { title })}
                        onUpdateNodeData={handleUpdateNodeData}
                        onAddNode={handleAddNodeFromLibrary}
                        onDeleteNode={handleDeleteNode}
                        onInspectNodeOnCanvas={(id) => { setSelectedNodeId(id); setShowInspector(true); }}
                        onExportCsv={handleExportFullCsv}
                      />
                    </div>
                  )}
                </div>
                {showInspector && (
                  <InspectorPanel
                    nodes={activeScenario.nodes}
                    edges={activeScenario.edges}
                    groups={activeGroups}
                    evaluation={evaluation}
                    currency={activeScenario.currency}
                    selectedNode={selectedNode}
                    selectedEdge={selectedEdge}
                    onClose={() => setShowInspector(false)}
                    onSelectNode={(id) => { setSelectedEdgeId(null); setSelectedNodeId(id); }}
                    onUpdateNode={handleUpdateNode}
                    onUpdateNodeData={handleUpdateNodeData}
                    onDuplicateNode={handleDuplicateNode}
                    onDeleteNode={handleDeleteNode}
                    onUpdateEdge={handleUpdateEdge}
                    onDeleteEdge={handleDeleteEdge}
                    onAssignNodeGroup={handleAssignNodeGroup}
                    onCreateGroup={handleCreateGroup}
                    onToggleGroup={handleToggleGroup}
                    onUpdateGroup={handleUpdateGroup}
                  />
                )}
              </div>
            )}

            {canvasSubTab === 'sheet' && (
              <BusinessSheetView
                nodes={activeScenario.nodes}
                baseEvaluation={baseEvaluation}
                liveEvaluation={evaluation}
                simulation={simulation}
                currency={activeScenario.currency}
                onChangeSimulation={setSimulation}
                onApplySimulationToBase={() => setSimulation({ ...DEFAULT_SIMULATION })}
                onUpdateNodeTitle={(id, title) => handleUpdateNode(id, { title })}
                onUpdateNodeData={handleUpdateNodeData}
                onAddNode={handleAddNodeFromLibrary}
                onDeleteNode={handleDeleteNode}
                onInspectNodeOnCanvas={(id) => { setSelectedNodeId(id); setCanvasSubTab('canvas'); }}
                onExportCsv={handleExportFullCsv}
              />
            )}

            {canvasSubTab === 'matrix' && (
              <MenuProfitView
                evaluation={evaluation}
                nodes={activeScenario.nodes}
                currency={activeScenario.currency}
                onUpdateNodeData={handleUpdateNodeData}
                onAddMenuItem={() => handleAddNodeFromLibrary('menu_item')}
                onInspectNodeOnCanvas={(id) => { setSelectedNodeId(id); setCanvasSubTab('canvas'); }}
              />
            )}

            {canvasSubTab === 'offers' && (
              <OfferLabView
                evaluation={evaluation}
                currency={activeScenario.currency}
                onUpdateNodeData={handleUpdateNodeData}
                onAddOfferNode={() => handleAddNodeFromLibrary('offer')}
                onInspectNodeOnCanvas={(id) => { setSelectedNodeId(id); setCanvasSubTab('canvas'); }}
              />
            )}
          </div>
        )}

        {/* PAGE 10: Master P&L, Full Item Sheet & ROI */}
        {activePage === 'reports' && (
          <ReportsPage
            computed={computedBiz}
            baseComputed={baseComputedBiz}
            simulationActive={simActive}
            onSelectItem={(id) => {
              setSelectedItemId(id);
              setActivePage('item_builder');
            }}
            onExportFullCsv={handleExportFullCsv}
          />
        )}

        {/* Toast Feedback */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-medium shadow-lg pointer-events-none">
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}
