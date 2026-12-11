import { useState } from 'react';
import { supabase, CURRENCY } from '../lib/supabase';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Fuel,
  Gauge,
  IndianRupee,
} from 'lucide-react';

export default function FuelEntryTab({ user, vehicle, latestOdometer, onEntryAdded }) {
  const [liters, setLiters] = useState('');
  const [rate, setRate] = useState('');
  const [odometer, setOdometer] = useState('');
  const [isFullTank, setIsFullTank] = useState(false);
  const [isEmptyTank, setIsEmptyTank] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const parsedLiters = parseFloat(liters) || 0;
  const parsedRate = parseFloat(rate) || 0;
  const totalSpend = parsedLiters * parsedRate;

  const handleToggleFull = () => {
    setIsFullTank((prev) => {
      const next = !prev;
      if (next) {
        setIsEmptyTank(false);
        if (liters === '0') setLiters('');
        if (rate === '0') setRate('');
      }
      return next;
    });
  };

  const handleToggleEmpty = () => {
    setIsEmptyTank((prev) => {
      const next = !prev;
      if (next) {
        setIsFullTank(false);
        setLiters('0');
        setRate('0');
      } else {
        setLiters('');
        setRate('');
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const parsedOdo = parseFloat(odometer);
    if (parsedOdo < vehicle.initial_odometer) {
      setError(
        `Odometer cannot be less than initial reading (${vehicle.initial_odometer} km).`
      );
      return;
    }

    setSaving(true);
    const { error: insertError } = await supabase.from('fuel_entries').insert([
      {
        user_id: user.id,
        vehicle_id: vehicle.id,
        liters: isEmptyTank ? 0 : parsedLiters,
        rate: isEmptyTank ? 0 : parsedRate,
        total_spend: isEmptyTank ? 0 : Number(totalSpend.toFixed(2)),
        odometer: parsedOdo,
        is_full_tank: isFullTank,
        is_empty_tank: isEmptyTank,
        entry_date: new Date().toISOString(),
      },
    ]);

    setSaving(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    if (navigator.vibrate) navigator.vibrate([15, 30, 15]);
    setLiters('');
    setRate('');
    setOdometer('');
    setIsFullTank(false);
    setIsEmptyTank(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
    onEntryAdded();
  };

  return (
    <div className="space-y-4">
      {/* Live Total Spend Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-slate-800 to-slate-800 border border-emerald-500/30 p-5 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            {isEmptyTank ? 'Empty Tank Log' : 'Total Spend'}
          </p>
          <p className="text-3xl font-extrabold text-white tabular-nums mt-1">
            {CURRENCY}
            {totalSpend.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
        <div className="text-right text-xs text-slate-400">
          <p>Tank: {vehicle.tank_capacity} L</p>
          <p className="mt-1">Last: {latestOdometer} km</p>
        </div>
      </div>

      {/* Entry Form Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-slate-800/70 border border-slate-700/80 p-5 space-y-4"
      >
        <h2 className="text-base font-bold text-white">Log Fuel Fill-Up</h2>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1.5">
            <Droplets className="w-3.5 h-3.5 text-emerald-400" />
            Amount of Fuel (Liters)
          </label>
          <input
            type="number"
            step="0.01"
            min={isEmptyTank ? '0' : '0.01'}
            inputMode="decimal"
            required
            readOnly={isEmptyTank}
            placeholder="e.g., 5.50"
            value={liters}
            onChange={(e) => setLiters(e.target.value)}
            className={`w-full min-h-[50px] px-4 rounded-xl border text-lg font-semibold focus:outline-none ${
              isEmptyTank
                ? 'bg-slate-900/40 border-slate-800 text-slate-500'
                : 'bg-slate-900 border-slate-700 text-white placeholder-slate-600 focus:border-emerald-500'
            }`}
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1.5">
            <IndianRupee className="w-3.5 h-3.5 text-emerald-400" />
            Rate of Fuel ({CURRENCY} per Liter)
          </label>
          <input
            type="number"
            step="0.01"
            min={isEmptyTank ? '0' : '0.01'}
            inputMode="decimal"
            required
            readOnly={isEmptyTank}
            placeholder="e.g., 95.50"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className={`w-full min-h-[50px] px-4 rounded-xl border text-lg font-semibold focus:outline-none ${
              isEmptyTank
                ? 'bg-slate-900/40 border-slate-800 text-slate-500'
                : 'bg-slate-900 border-slate-700 text-white placeholder-slate-600 focus:border-emerald-500'
            }`}
          />
        </div>

        <div>
          <label className="flex items-center justify-between text-xs font-medium text-slate-400 mb-1.5">
            <span className="flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              Current Odometer (km)
            </span>
            <span className="text-[11px] text-slate-500">
              Prev: {latestOdometer} km
            </span>
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            inputMode="decimal"
            required
            placeholder={`> ${latestOdometer}`}
            value={odometer}
            onChange={(e) => setOdometer(e.target.value)}
            className="w-full min-h-[50px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-lg font-semibold text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Tank Status Toggles */}
        <div className="space-y-2.5">
          {/* Full Tank Toggle */}
          <button
            type="button"
            onClick={handleToggleFull}
            className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-left ${
              isFullTank
                ? 'bg-emerald-500/15 border-emerald-500/40'
                : 'bg-slate-900/70 border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Fuel
                className={`w-4 h-4 ${
                  isFullTank ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="text-sm font-semibold text-white">Filled to Full Tank</p>
                <p className="text-[11px] text-slate-400">
                  Resets tank gauge to {vehicle.tank_capacity} L
                </p>
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                isFullTank ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  isFullTank ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {/* Tank Empty Toggle */}
          <button
            type="button"
            onClick={handleToggleEmpty}
            className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-left ${
              isEmptyTank
                ? 'bg-rose-500/15 border-rose-500/40'
                : 'bg-slate-900/70 border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle
                className={`w-4 h-4 ${
                  isEmptyTank ? 'text-rose-400' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="text-sm font-semibold text-white">Tank Empty</p>
                <p className="text-[11px] text-slate-400">
                  Sets fuel & rate to 0, resets gauge to 0 L
                </p>
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                isEmptyTank ? 'bg-rose-500' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  isEmptyTank ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className={`w-full min-h-[54px] font-bold text-base rounded-2xl shadow-lg disabled:opacity-50 ${
            isEmptyTank
              ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
          }`}
        >
          {saving
            ? 'Saving Entry...'
            : isEmptyTank
            ? 'Log Empty Tank'
            : 'Save Fuel Entry'}
        </button>
      </form>

      {savedToast && (
        <div className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-medium animate-spring-in">
          <CheckCircle2 className="w-4 h-4" />
          Entry saved!
        </div>
      )}
    </div>
  );
}