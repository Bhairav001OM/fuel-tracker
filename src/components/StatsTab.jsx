import { useState } from 'react';
import { CURRENCY } from '../lib/supabase';
import { calculateFuelStats } from '../lib/fuelMath';
import { Droplets, Fuel, Gauge, Route, Wallet } from 'lucide-react';

export default function StatsTab({ vehicle, entries }) {
  const [liveOdo, setLiveOdo] = useState('');

  const {
    initialOdo,
    latestOdo,
    totalDistance,
    totalFuel,
    totalSpend,
    overallMileage,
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

  return (
    <div className="space-y-4">
      {/* Estimated Fuel Tank Gauge Card */}
      <div className="rounded-3xl bg-slate-800/80 border border-slate-700/80 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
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

        {/* Visual Tank Progress Bar */}
        <div className="w-full h-3.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700/70">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${tankPercent}%` }}
          />
        </div>

        {/* Quick Live Odometer Check */}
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

      {/* Primary Highlight Card: Overall Mileage */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-500/25 via-slate-800 to-slate-800 border border-emerald-500/30 p-6 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-semibold mb-2">
          <Gauge className="w-3.5 h-3.5" />
          Overall Mileage
        </div>
        <p className="text-4xl font-black text-white tabular-nums">
          {overallMileage.toFixed(1)}
          <span className="text-lg font-semibold text-slate-400 ml-1.5">
            km/L
          </span>
        </p>
        <p className="text-xs text-slate-400 mt-2">
          Based on {entries.length} {entries.length === 1 ? 'refuel' : 'refuels'}
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-slate-800/80 border border-slate-700/70 p-4">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center mb-3">
            <Route className="w-5 h-5 text-sky-400" />
          </div>
          <p className="text-xs text-slate-400">Total Distance</p>
          <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
            {totalDistance.toLocaleString('en-IN', { maximumFractionDigits: 1 })}
            <span className="text-xs font-medium text-slate-400 ml-1">km</span>
          </p>
        </div>

        <div className="rounded-2xl bg-slate-800/80 border border-slate-700/70 p-4">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center mb-3">
            <Wallet className="w-5 h-5 text-amber-400" />
          </div>
          <p className="text-xs text-slate-400">Total Spend</p>
          <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
            {CURRENCY}
            {totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
        </div>
      </div>

      {/* Secondary Breakdown Card */}
      <div className="rounded-2xl bg-slate-800/60 border border-slate-700/60 divide-y divide-slate-700/60">
        <div className="p-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm text-slate-300">
            <Droplets className="w-4 h-4 text-emerald-400" />
            Total Fuel Consumed
          </span>
          <span className="font-bold text-white tabular-nums">
            {totalFuel.toFixed(2)} L
          </span>
        </div>
        <div className="p-4 flex items-center justify-between">
          <span className="text-sm text-slate-300">Running Cost</span>
          <span className="font-bold text-white tabular-nums">
            {CURRENCY}
            {costPerKm.toFixed(2)} / km
          </span>
        </div>
        <div className="p-4 flex items-center justify-between">
          <span className="text-sm text-slate-300">Odometer Range</span>
          <span className="text-xs font-semibold text-slate-300 tabular-nums">
            {initialOdo.toLocaleString()} → {latestOdo.toLocaleString()} km
          </span>
        </div>
      </div>
    </div>
  );
}