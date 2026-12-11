import { useState } from 'react';
import { CURRENCY } from '../lib/supabase';
import { calculateFuelStats } from '../lib/fuelMath';
import {
  Activity,
  Droplets,
  Fuel,
  Gauge,
  History,
  Route,
  Wallet,
} from 'lucide-react';

export default function StatsTab({ vehicle, entries }) {
  const [liveOdo, setLiveOdo] = useState('');

  const {
    initialOdo,
    latestOdo,
    totalDistance,
    totalFuel,
    totalSpend,
    overallMileage,
    prevCycleMileage,
    currentCycleMileage,
    costPerKm,
    fuelInTank,
    tankPercent,
    estimatedRange,
  } = calculateFuelStats(vehicle, entries, liveOdo);

  const barColor =
    tankPercent > 40
      ? 'bg-emerald-500'
      : tankPercent > 20
      ? 'bg-amber-400'
      : 'bg-rose-500';

  const formatNum = (val, decimals = 1) =>
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  return (
    <div className="space-y-4 pb-6 animate-spring-in">
      {/* 1. Live Fuel Tank Estimator */}
      <div className="rounded-3xl bg-slate-800/80 border border-slate-700/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <Fuel className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Est. Fuel Remaining</p>
              <p className="text-xl font-extrabold text-white tabular-nums">
                {fuelInTank.toFixed(1)}{' '}
                <span className="text-xs font-medium text-slate-400">
                  / {vehicle.tank_capacity} L
                </span>
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-400">Est. Range</p>
            <p className="text-lg font-bold text-emerald-400 tabular-nums">
              ~{Math.round(estimatedRange)} km
            </p>
          </div>
        </div>

        <div className="w-full h-3.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700/70">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${tankPercent}%` }}
          />
        </div>

        <div className="pt-1 flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            placeholder={`Current odo (> ${latestOdo}) for live check`}
            value={liveOdo}
            onChange={(e) => setLiveOdo(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          {liveOdo && (
            <button
              type="button"
              onClick={() => setLiveOdo('')}
              className="px-3 min-h-[42px] rounded-xl bg-slate-700 text-xs font-semibold text-slate-200"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 2. Mileage Section 1: Overall Mileage (Initial to Last Empty) */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-slate-800/90 to-slate-800/80 border border-emerald-500/30 p-5 text-center space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
          <Gauge className="w-4 h-4" />
          <span>Overall Mileage</span>
        </div>
        <p className="text-4xl font-extrabold text-white tabular-nums tracking-tight">
          {overallMileage > 0 ? overallMileage.toFixed(1) : '--'}{' '}
          <span className="text-sm font-medium text-slate-400">km/L</span>
        </p>
        <p className="text-xs text-slate-400">
          Up to last empty tank • {entries.length} total logs
        </p>
      </div>

      {/* 3. Mileage Sections 2 & 3: Previous Cycle & Current Cycle */}
      <div className="grid grid-cols-2 gap-3">
        {/* Previous Cycle (Empty to Empty) */}
        <div className="rounded-2xl bg-slate-800/80 border border-sky-500/30 p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Last Cycle</span>
          </div>
          <p className="text-2xl font-extrabold text-white tabular-nums">
            {prevCycleMileage > 0 ? prevCycleMileage.toFixed(1) : '--'}
            <span className="text-xs font-medium text-slate-400 ml-1">km/L</span>
          </p>
          <p className="text-[11px] text-slate-400 leading-tight">
            {prevCycleMileage > 0 ? 'Empty-to-empty exact' : 'Needs 2 empty logs'}
          </p>
        </div>

        {/* Current Cycle (Since Last Empty) */}
        <div className="rounded-2xl bg-slate-800/80 border border-amber-500/30 p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Current Cycle</span>
          </div>
          <p className="text-2xl font-extrabold text-white tabular-nums">
            {currentCycleMileage > 0 ? currentCycleMileage.toFixed(1) : '--'}
            <span className="text-xs font-medium text-slate-400 ml-1">km/L</span>
          </p>
          <p className="text-[11px] text-slate-400 leading-tight">
            {currentCycleMileage > 0 ? 'Since last empty tank' : 'Ride or enter live odo'}
          </p>
        </div>
      </div>

      {/* 4. Total Distance & Total Spend */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-slate-800/80 border border-slate-700/70 p-4 space-y-2">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 flex items-center justify-center">
            <Route className="w-4 h-4 text-sky-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Total Distance</p>
            <p className="text-lg font-extrabold text-white tabular-nums">
              {formatNum(totalDistance, 1)}{' '}
              <span className="text-xs font-medium text-slate-400">km</span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-800/80 border border-slate-700/70 p-4 space-y-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center">
            <Wallet className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Total Spend</p>
            <p className="text-lg font-extrabold text-white tabular-nums">
              {CURRENCY}
              {Math.round(totalSpend).toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {/* 5. Detailed Summary Rows */}
      <div className="rounded-2xl bg-slate-800/80 border border-slate-700/70 divide-y divide-slate-700/60">
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
            <Droplets className="w-4 h-4 text-emerald-400" />
            <span>Total Fuel Consumed</span>
          </div>
          <span className="text-sm font-bold text-white tabular-nums">
            {totalFuel.toFixed(2)} L
          </span>
        </div>

        <div className="p-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">Running Cost</span>
          <span className="text-sm font-bold text-white tabular-nums">
            {CURRENCY}
            {costPerKm.toFixed(2)} / km
          </span>
        </div>

        <div className="p-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">Odometer Range</span>
          <span className="text-xs font-semibold text-slate-200 tabular-nums">
            {formatNum(initialOdo, 1)} - {formatNum(latestOdo, 1)} km
          </span>
        </div>
      </div>
    </div>
  );
}