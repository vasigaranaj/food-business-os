import React, { useState } from 'react';
import { SlidersHorizontal, ChevronDown, ChevronUp, RotateCcw, Check } from 'lucide-react';
import type { EvaluationResult, SimulationState } from '../types/flow';
import { DEFAULT_SIMULATION } from '../types/flow';
import { isSimulationActive } from '../engine/evaluator';
import { formatMoney } from '../utils/format';

interface SimulatorBarProps {
  simulation: SimulationState;
  baseEvaluation: EvaluationResult;
  liveEvaluation: EvaluationResult;
  currency: string;
  onChange: (next: SimulationState) => void;
  onApplyToBase: () => void;
  defaultOpen?: boolean;
  compact?: boolean;
}

const QUICK_SCENARIOS: Array<{ label: string; sim: SimulationState }> = [
  { label: 'Base', sim: { ...DEFAULT_SIMULATION } },
  { label: '+10% Sales', sim: { ...DEFAULT_SIMULATION, salesVolumePct: 10 } },
  { label: '+25% Sales', sim: { ...DEFAULT_SIMULATION, salesVolumePct: 25 } },
  { label: 'Food +15%', sim: { ...DEFAULT_SIMULATION, foodCostPct: 15 } },
  { label: 'Price +10%', sim: { ...DEFAULT_SIMULATION, priceChangePct: 10 } },
];

export const SimulatorBar: React.FC<SimulatorBarProps> = ({
  simulation,
  baseEvaluation,
  liveEvaluation,
  currency,
  onChange,
  onApplyToBase,
  defaultOpen = false,
  compact = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const active = isSimulationActive(simulation);

  const baseHub = baseEvaluation.primaryHub;
  const liveHub = liveEvaluation.primaryHub;

  const netRevDelta = (liveHub?.netRevenue ?? 0) - (baseHub?.netRevenue ?? 0);
  const cogsDelta = (liveHub?.cogsTotal ?? 0) - (baseHub?.cogsTotal ?? 0);
  const ebitdaDelta = (liveHub?.ebitda ?? 0) - (baseHub?.ebitda ?? 0);
  const profitDelta = (liveHub?.netProfit ?? 0) - (baseHub?.netProfit ?? 0);

  const setField = (key: keyof SimulationState, value: number) => {
    onChange({ ...simulation, [key]: value });
  };

  const sliders: Array<{
    key: keyof SimulationState;
    label: string;
    min: number;
    max: number;
    step: number;
    accent: string;
  }> = [
    { key: 'salesVolumePct', label: 'Sales Vol', min: -50, max: 100, step: 1, accent: 'accent-blue-600' },
    { key: 'priceChangePct', label: 'Menu Price', min: -30, max: 50, step: 1, accent: 'accent-emerald-600' },
    { key: 'foodCostPct', label: 'Food Cost', min: -30, max: 50, step: 1, accent: 'accent-amber-500' },
    { key: 'overheadPct', label: 'Overhead', min: -30, max: 50, step: 1, accent: 'accent-red-500' },
    { key: 'wastePct', label: 'Extra Waste', min: 0, max: 25, step: 1, accent: 'accent-orange-500' },
  ];

  const isPresetMatch = (preset: SimulationState) =>
    preset.salesVolumePct === simulation.salesVolumePct &&
    preset.priceChangePct === simulation.priceChangePct &&
    preset.foodCostPct === simulation.foodCostPct &&
    preset.overheadPct === simulation.overheadPct &&
    preset.wastePct === simulation.wastePct;

  return (
    <div
      data-no-pan="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`bg-white/95 dark:bg-[#141820]/95 backdrop-blur border border-neutral-200 dark:border-[#242A35] ${
        compact ? 'rounded-xl shadow-lg' : 'rounded-xl shadow-sm'
      }`}
    >
      {/* Collapsed/Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>What-If Simulator</span>
            {open ? <ChevronUp className="w-3.5 h-3.5 text-neutral-400" /> : <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />}
          </button>

          {/* Quick preset pills */}
          <div className="hidden md:flex items-center gap-1 ml-1">
            {QUICK_SCENARIOS.map((preset) => {
              const matched = isPresetMatch(preset.sim);
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChange({ ...preset.sim })}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    matched
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                      : 'bg-neutral-100 dark:bg-[#1F2632] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2A3342]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Base -> Simulated readouts */}
        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums overflow-x-auto">
          {liveHub && (
            <>
              <div className="hidden sm:flex items-center gap-1 whitespace-nowrap">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Rev</span>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {formatMoney(liveHub.netRevenue, { currency, compact: true })}
                </span>
                {active && Math.abs(netRevDelta) >= 0.01 && (
                  <span className={netRevDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                    {formatMoney(netRevDelta, { currency, compact: true, signed: true })}
                  </span>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-1 whitespace-nowrap">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Food</span>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {formatMoney(liveHub.cogsTotal, { currency, compact: true })}
                </span>
                {active && Math.abs(cogsDelta) >= 0.01 && (
                  <span className={cogsDelta <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    {formatMoney(cogsDelta, { currency, compact: true, signed: true })}
                  </span>
                )}
              </div>

              <div className="hidden md:flex items-center gap-1 whitespace-nowrap">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">EBITDA</span>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {formatMoney(liveHub.ebitda, { currency, compact: true })}
                </span>
                {active && Math.abs(ebitdaDelta) >= 0.01 && (
                  <span className={ebitdaDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                    {formatMoney(ebitdaDelta, { currency, compact: true, signed: true })}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 whitespace-nowrap">
                <span className="font-sans text-neutral-500 dark:text-neutral-400">Profit</span>
                <span
                  className={`font-semibold ${
                    liveHub.netProfit >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatMoney(liveHub.netProfit, { currency, compact: true })}
                </span>
                {active && Math.abs(profitDelta) >= 0.01 && (
                  <span
                    className={`font-semibold ${
                      profitDelta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    ({formatMoney(profitDelta, { currency, compact: true, signed: true })})
                  </span>
                )}
              </div>
            </>
          )}

          {active && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onApplyToBase}
                title="Save these simulated percentages permanently into your base model numbers"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-sans text-[11px] font-medium whitespace-nowrap"
              >
                <Check className="w-3 h-3" />
                Apply
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...DEFAULT_SIMULATION })}
                title="Reset simulator to base model (0%)"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-neutral-200 dark:border-[#2C3442] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5 font-sans text-[11px]"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expanded Sliders */}
      {open && (
        <div className="px-3 pb-3 pt-2 border-t border-neutral-100 dark:border-[#222833] space-y-2.5">
          {/* Mobile preset row */}
          <div className="flex md:hidden items-center gap-1 flex-wrap">
            {QUICK_SCENARIOS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange({ ...preset.sim })}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                  isPresetMatch(preset.sim)
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                    : 'bg-neutral-100 dark:bg-[#1F2632] text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {sliders.map((s) => {
              const val = simulation[s.key];
              return (
                <div key={s.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-neutral-600 dark:text-neutral-300">
                      {s.label}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        val === 0
                          ? 'text-neutral-400'
                          : s.key === 'foodCostPct' || s.key === 'overheadPct' || s.key === 'wastePct'
                            ? val > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                            : val > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {val > 0 ? `+${val}%` : `${val}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={val}
                    onChange={(e) => setField(s.key, parseFloat(e.target.value))}
                    className={`w-full h-1.5 bg-neutral-200 dark:bg-[#2A3240] rounded-lg cursor-pointer ${s.accent}`}
                  />
                </div>
              );
            })}
          </div>

          {active && (
            <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 pt-1">
              <span>
                Sales volume scales revenue, ingredients, and consumables together while rent & fixed overhead stay constant (real operating leverage).
              </span>
              <button
                type="button"
                onClick={onApplyToBase}
                className="ml-3 shrink-0 font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                Apply to Base Model
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
