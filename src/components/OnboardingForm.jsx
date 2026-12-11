import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Bike } from 'lucide-react';

export default function OnboardingForm({ user, onComplete }) {
  const [bikeName, setBikeName] = useState('');
  const [model, setModel] = useState('');
  const [tankCapacity, setTankCapacity] = useState('');
  const [initialOdometer, setInitialOdometer] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    const { data, error: insertError } = await supabase
      .from('vehicles')
      .insert([
        {
          user_id: user.id,
          bike_name: bikeName.trim(),
          model: model.trim(),
          tank_capacity: parseFloat(tankCapacity),
          initial_odometer: parseFloat(initialOdometer),
        },
      ])
      .select()
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    onComplete(data);
  };

  return (
    <div className="flex-1 flex flex-col justify-center p-6">
      <div className="mb-6">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mb-4">
          <Bike className="w-6 h-6 text-emerald-400" />
        </div>
        <h2 className="text-2xl font-bold text-white">Set Up Your Ride</h2>
        <p className="text-sm text-slate-400 mt-1">
          Tell us about your vehicle to start calculating mileage accurately.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            Bike / Vehicle Name
          </label>
          <input
            type="text"
            required
            placeholder="e.g., My Classic 350"
            value={bikeName}
            onChange={(e) => setBikeName(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            Model
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Royal Enfield Classic 350"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Tank Capacity (L)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              inputMode="decimal"
              required
              placeholder="13.0"
              value={tankCapacity}
              onChange={(e) => setTankCapacity(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Initial Odometer (km)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              inputMode="decimal"
              required
              placeholder="12500"
              value={initialOdometer}
              onChange={(e) => setInitialOdometer(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 p-3 rounded-xl">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[52px] mt-2 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] transition text-slate-950 font-bold rounded-2xl shadow-lg shadow-emerald-500/20 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save & Continue'}
        </button>
      </form>
    </div>
  );
}