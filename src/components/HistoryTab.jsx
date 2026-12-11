import { useState } from 'react';
import { supabase, CURRENCY } from '../lib/supabase';
import { Calendar, Droplets, Gauge, Pencil, Trash2, X } from 'lucide-react';

export default function HistoryTab({ entries, onChanged }) {
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this fuel entry?')) return;
    setBusyId(id);
    const { error } = await supabase.from('fuel_entries').delete().eq('id', id);
    setBusyId(null);
    if (!error) onChanged();
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setBusyId(editing.id);

    const liters = parseFloat(editing.liters);
    const rate = parseFloat(editing.rate);
    const odometer = parseFloat(editing.odometer);
    const total_spend = Number((liters * rate).toFixed(2));

    const { error } = await supabase
      .from('fuel_entries')
      .update({
        liters,
        rate,
        total_spend,
        odometer,
      })
      .eq('id', editing.id);

    setBusyId(null);
    if (!error) {
      setEditing(null);
      onChanged();
    }
  };

  if (entries.length === 0) {
    return (
      <div className="rounded-3xl bg-slate-800/50 border border-slate-800 p-8 text-center mt-4">
        <p className="text-slate-300 font-semibold">No fuel entries yet</p>
        <p className="text-xs text-slate-500 mt-1">
          Log your first fill-up in the Fuel tab to see your history here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-slate-300">
          Refuel History ({entries.length})
        </h2>
        <span className="text-xs text-slate-500">Newest first</span>
      </div>

      {entries.map((entry) => {
        const formattedDate = new Date(entry.entry_date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });

        return (
          <div
            key={entry.id}
            className="rounded-2xl bg-slate-800/80 border border-slate-700/70 p-4 space-y-3"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-lg font-extrabold text-white tabular-nums">
                  {CURRENCY}
                  {Number(entry.total_spend).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <p className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
                  <Calendar className="w-3 h-3" />
                  {formattedDate}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    setEditing({
                      id: entry.id,
                      liters: String(entry.liters),
                      rate: String(entry.rate),
                      odometer: String(entry.odometer),
                    })
                  }
                  aria-label="Edit entry"
                  className="w-10 h-10 rounded-xl bg-slate-700/60 hover:bg-slate-700 flex items-center justify-center text-slate-300"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(entry.id)}
                  disabled={busyId === entry.id}
                  aria-label="Delete entry"
                  className="w-10 h-10 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 flex items-center justify-center text-rose-400 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/60 text-xs">
              <div className="flex items-center gap-1.5 text-slate-300">
                <Droplets className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{Number(entry.liters).toFixed(2)} L</span>
              </div>
              <div className="text-slate-400 text-center">
                @{CURRENCY}
                {Number(entry.rate).toFixed(2)}/L
              </div>
              <div className="flex items-center justify-end gap-1 text-slate-300">
                <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{Number(entry.odometer).toLocaleString()} km</span>
              </div>
            </div>
          </div>
        );
      })}

      {/* Edit Bottom Sheet Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Edit Entry</h3>
              <button
                onClick={() => setEditing(null)}
                className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Fuel Amount (Liters)
                </label>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  required
                  value={editing.liters}
                  onChange={(e) =>
                    setEditing({ ...editing, liters: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Rate ({CURRENCY}/L)
                </label>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  required
                  value={editing.rate}
                  onChange={(e) =>
                    setEditing({ ...editing, rate: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Odometer (km)
                </label>
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  required
                  value={editing.odometer}
                  onChange={(e) =>
                    setEditing({ ...editing, odometer: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-800/80 flex justify-between text-sm">
                <span className="text-slate-400">Updated Total</span>
                <span className="font-bold text-emerald-400">
                  {CURRENCY}
                  {(
                    (parseFloat(editing.liters) || 0) *
                    (parseFloat(editing.rate) || 0)
                  ).toFixed(2)}
                </span>
              </div>

              <button
                type="submit"
                disabled={busyId === editing.id}
                className="w-full min-h-[50px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-2xl"
              >
                {busyId === editing.id ? 'Updating...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}