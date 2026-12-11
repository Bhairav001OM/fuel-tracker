import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { CheckCircle2, LogOut } from 'lucide-react';

export default function ProfileTab({ user, vehicle, onUpdated }) {
  const [bikeName, setBikeName] = useState(vehicle.bike_name);
  const [model, setModel] = useState(vehicle.model);
  const [tankCapacity, setTankCapacity] = useState(String(vehicle.tank_capacity));
  const [initialOdometer, setInitialOdometer] = useState(
    String(vehicle.initial_odometer)
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    const { data, error: updateError } = await supabase
      .from('vehicles')
      .update({
        bike_name: bikeName.trim(),
        model: model.trim(),
        tank_capacity: parseFloat(tankCapacity),
        initial_odometer: parseFloat(initialOdometer),
      })
      .eq('id', vehicle.id)
      .select()
      .single();

    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    onUpdated(data);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="space-y-4">
      {/* User Account Card */}
      <div className="rounded-2xl bg-slate-800/70 border border-slate-700/70 p-4 flex items-center gap-3.5">
        {user.user_metadata?.avatar_url ? (
          <img
            src={user.user_metadata.avatar_url}
            alt="Avatar"
            className="w-12 h-12 rounded-full border border-slate-600"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center">
            {user.email?.[0]?.toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-bold text-white truncate">
            {user.user_metadata?.full_name || 'Rider'}
          </p>
          <p className="text-xs text-slate-400 truncate">{user.email}</p>
        </div>
      </div>

      {/* Editable Vehicle Form */}
      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-slate-800/70 border border-slate-700/70 p-5 space-y-4"
      >
        <h2 className="text-base font-bold text-white">Vehicle Profile</h2>

        <div>
          <label className="block text-xs text-slate-400 mb-1.5">
            Bike / Vehicle Name
          </label>
          <input
            type="text"
            required
            value={bikeName}
            onChange={(e) => setBikeName(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Model</label>
          <input
            type="text"
            required
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Tank Capacity (L)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              inputMode="decimal"
              required
              value={tankCapacity}
              onChange={(e) => setTankCapacity(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Initial Odometer (km)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              inputMode="decimal"
              required
              value={initialOdometer}
              onChange={(e) => setInitialOdometer(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[50px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] transition text-slate-950 font-bold rounded-2xl disabled:opacity-50"
        >
          {saving ? 'Updating...' : 'Update Vehicle Profile'}
        </button>

        {saved && (
          <div className="flex items-center justify-center gap-1.5 text-emerald-400 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Profile updated
          </div>
        )}
      </form>

      <button
        onClick={handleSignOut}
        className="w-full min-h-[50px] rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 font-semibold flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        Sign Out
      </button>
    </div>
  );
}