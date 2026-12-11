import { CURRENCY } from '../lib/supabase';
import { Droplets, Gauge, Route, Wallet } from 'lucide-react';

export default function StatsTab({ vehicle, entries }) {
  const initialOdo = Number(vehicle.initial_odometer) || 0;
  const latestOdo =
    entries.length > 0
      ? Math.max(...entries.map((e) => Number(e.odometer)))
      : initialOdo;

  const totalDistance = Math.max(0, latestOdo - initialOdo);
  const totalFuel = entries.reduce((sum, e) => sum + Number(e.liters), 0);
  const totalSpend = entries.reduce((sum, e) => sum + Number(e.total_spend), 0);
  const overallMileage = totalFuel > 0 ? totalDistance / totalFuel : 0;
  const costPerKm = totalDistance > 0 ? totalSpend / totalDistance : 0;

  return (
    <div className="space-y-4">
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