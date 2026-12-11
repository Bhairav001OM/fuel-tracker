import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, CURRENCY } from '../lib/supabase';
import { calculateMileageSessions } from '../lib/fuelMath';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Droplets,
  Gauge,
  Pencil,
  Route,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const parseBool = (val) => {
  const clean = String(val ?? '').trim().toLowerCase();
  return clean === 'true' || clean === '1' || clean === 'yes';
};

const SESSION_BADGE_STYLES = {
  'Empty to Empty':
    'bg-rose-500/15 border-rose-500/30 text-rose-400',
  'Empty to Full':
    'bg-amber-500/15 border-amber-500/30 text-amber-400',
  'Full to Full':
    'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
  'Full to Empty':
    'bg-sky-500/15 border-sky-500/30 text-sky-400',
};

export default function HistoryTab({
  entries,
  user = null,
  vehicle = null,
  onChanged,
}) {
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState(null);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [resolvedVehicle, setResolvedVehicle] = useState(vehicle);
  const fileInputRef = useRef(null);

  // Sync prop vehicle or fetch it once if App.jsx doesn't pass vehicle to HistoryTab
  useEffect(() => {
    if (vehicle) {
      setResolvedVehicle(vehicle);
      return;
    }

    let cancelled = false;
    (async () => {
      const { data: authData } = await supabase.auth.getUser();
      const uid = user?.id || authData?.user?.id;
      if (!uid) return;

      const { data } = await supabase
        .from('vehicles')
        .select('*')
        .eq('user_id', uid)
        .maybeSingle();

      if (!cancelled && data) {
        setResolvedVehicle(data);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [vehicle, user?.id]);

  // Sort chronologically to calculate exact km covered before each entry
  const chronological = useMemo(() => {
    return [...entries].sort((a, b) => {
      const odoDiff = Number(a.odometer) - Number(b.odometer);
      if (odoDiff !== 0) return odoDiff;

      const emptyDiff = (b.is_empty_tank ? 1 : 0) - (a.is_empty_tank ? 1 : 0);
      if (emptyDiff !== 0) return emptyDiff;

      return (
        new Date(a.created_at || a.entry_date) -
        new Date(b.created_at || b.entry_date)
      );
    });
  }, [entries]);

  // Completed mileage sessions (newest first)
  const completedSessions = useMemo(() => {
    const tankCap = Number(resolvedVehicle?.tank_capacity) || 12;
    return calculateMileageSessions(entries, tankCap).reverse();
  }, [entries, resolvedVehicle?.tank_capacity]);

  const visibleSessions = showAllSessions
    ? completedSessions
    : completedSessions.slice(0, 3);

  // Map each entry ID to the km ridden since the previous entry
  const distanceSincePrev = useMemo(() => {
    const map = {};
    chronological.forEach((entry, index) => {
      const currentOdo = Number(entry.odometer);
      if (index > 0) {
        const prevOdo = Number(chronological[index - 1].odometer);
        map[entry.id] = Math.max(0, currentOdo - prevOdo);
      } else if (resolvedVehicle?.initial_odometer != null) {
        const initOdo = Number(resolvedVehicle.initial_odometer);
        map[entry.id] = Math.max(0, currentOdo - initOdo);
      } else {
        map[entry.id] = null;
      }
    });
    return map;
  }, [chronological, resolvedVehicle?.initial_odometer]);

  // Display newest first
  const displayEntries = useMemo(() => [...chronological].reverse(), [chronological]);

  const handleDownloadSample = () => {
    const sampleCsv = [
      'entry_date,odometer,liters,rate,is_full_tank,is_empty_tank',
      '2026-12-01,19360.3,0,0,false,true',
      '2026-12-01,19360.3,10,103.95,false,false',
      '2026-12-05,19480.3,2,103.95,false,false',
      '2026-12-10,19840.3,0,0,false,true',
    ].join('\n');

    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'motofuel-sample.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setImportStatus(null);

    try {
      const rawText = await file.text();
      const lines = rawText
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error('CSV must have a header row and at least 1 data row.');
      }

      const headers = lines[0]
        .split(',')
        .map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''));

      const colIdx = (names) => headers.findIndex((h) => names.includes(h));

      const odoIdx = colIdx(['odometer', 'odo', 'km']);
      const litersIdx = colIdx(['liters', 'litre', 'litres', 'fuel', 'amount']);
      const rateIdx = colIdx(['rate', 'price', 'rate_per_liter']);
      const spendIdx = colIdx(['total_spend', 'spend', 'total']);
      const fullIdx = colIdx(['is_full_tank', 'full_tank', 'full']);
      const emptyIdx = colIdx(['is_empty_tank', 'empty_tank', 'empty']);
      const dateIdx = colIdx(['entry_date', 'date']);

      if (odoIdx === -1) {
        throw new Error('Missing required "odometer" column in CSV header.');
      }

      let userId = user?.id;
      let vehicleId = resolvedVehicle?.id;

      if (!userId) {
        const { data: authData, error: authErr } = await supabase.auth.getUser();
        if (authErr || !authData?.user?.id) {
          throw new Error('Could not verify logged-in user.');
        }
        userId = authData.user.id;
      }

      if (!vehicleId) {
        const { data: vehicleData, error: vErr } = await supabase
          .from('vehicles')
          .select('id')
          .eq('user_id', userId)
          .maybeSingle();

        if (vErr || !vehicleData?.id) {
          throw new Error('Could not find vehicle profile.');
        }
        vehicleId = vehicleData.id;
      }

      const baseTime = Date.now();
      const rowsToInsert = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i]
          .split(',')
          .map((c) => c.trim().replace(/^"|"$/g, ''));

        const odometer = parseFloat(cols[odoIdx]);
        if (Number.isNaN(odometer) || odometer < 0) {
          throw new Error(`Invalid odometer on row ${i + 1}.`);
        }

        const isEmptyTank = emptyIdx !== -1 ? parseBool(cols[emptyIdx]) : false;
        const isFullTank =
          !isEmptyTank && fullIdx !== -1 ? parseBool(cols[fullIdx]) : false;

        const liters = isEmptyTank
          ? 0
          : Math.max(0, parseFloat(cols[litersIdx]) || 0);
        const rate = isEmptyTank
          ? 0
          : Math.max(0, parseFloat(cols[rateIdx]) || 0);

        const rawSpend = spendIdx !== -1 ? parseFloat(cols[spendIdx]) : NaN;
        const totalSpend = isEmptyTank
          ? 0
          : !Number.isNaN(rawSpend) && rawSpend >= 0
          ? Number(rawSpend.toFixed(2))
          : Number((liters * rate).toFixed(2));

        let entryDate;
        if (dateIdx !== -1 && cols[dateIdx]) {
          const parsedDate = new Date(cols[dateIdx]);
          entryDate = Number.isNaN(parsedDate.getTime())
            ? new Date(baseTime + i * 1000).toISOString()
            : new Date(parsedDate.getTime() + i * 1000).toISOString();
        } else {
          entryDate = new Date(baseTime + i * 1000).toISOString();
        }

        rowsToInsert.push({
          user_id: userId,
          vehicle_id: vehicleId,
          liters,
          rate,
          total_spend: totalSpend,
          odometer,
          is_full_tank: isFullTank,
          is_empty_tank: isEmptyTank,
          entry_date: entryDate,
        });
      }

      const { error: insertError } = await supabase
        .from('fuel_entries')
        .insert(rowsToInsert);

      if (insertError) throw insertError;

      setImportStatus({
        type: 'success',
        text: `Imported ${rowsToInsert.length} entries successfully.`,
      });
      onChanged();
    } catch (err) {
      setImportStatus({
        type: 'error',
        text: err.message || 'Failed to import CSV file.',
      });
    } finally {
      setImporting(false);
    }
  };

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
    const liters = parseFloat(editing.liters) || 0;
    const rate = parseFloat(editing.rate) || 0;
    const odometer = parseFloat(editing.odometer) || 0;
    const total_spend = Number((liters * rate).toFixed(2));

    const { error } = await supabase
      .from('fuel_entries')
      .update({ liters, rate, total_spend, odometer })
      .eq('id', editing.id);

    setBusyId(null);
    if (!error) {
      setEditing(null);
      onChanged();
    }
  };

  const formatOdo = (val) =>
    Number(val || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 1,
    });

  const editUpdatedTotal =
    (parseFloat(editing?.liters) || 0) * (parseFloat(editing?.rate) || 0);

  return (
    <div className="space-y-4 pb-6 animate-spring-in">
      {/* Completed Mileage Sessions Section */}
      {completedSessions.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-sm font-bold text-slate-200">
                Mileage Sessions ({completedSessions.length})
              </h2>
              <span className="text-[11px] text-slate-500">
                Empty-to-Empty • Empty-to-Full • Full-to-Full • Full-to-Empty
              </span>
            </div>

            {completedSessions.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllSessions((prev) => !prev)}
                className="px-2.5 py-1 rounded-xl bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 flex items-center gap-1"
              >
                {showAllSessions ? (
                  <>
                    <span>Show less</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>All ({completedSessions.length})</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {visibleSessions.map((session) => {
              const badgeStyle =
                SESSION_BADGE_STYLES[session.type] ||
                'bg-slate-700/60 border-slate-600 text-slate-300';

              return (
                <div
                  key={session.id}
                  className="rounded-2xl bg-slate-800/90 border border-slate-700/80 p-4 space-y-3"
                >
                  {/* Top row: Session Type badge & Mileage */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${badgeStyle}`}
                    >
                      {session.type}
                    </span>

                    <p className="text-xl font-extrabold text-white tabular-nums">
                      {session.mileage.toFixed(1)}{' '}
                      <span className="text-xs font-medium text-slate-400">
                        km/L
                      </span>
                    </p>
                  </div>

                  {/* Middle row: Start Odo -> End Odo */}
                  <div className="flex items-center justify-between rounded-xl bg-slate-900/70 border border-slate-700/50 px-3 py-2 text-xs tabular-nums">
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wide">
                        Start Odo
                      </p>
                      <p className="font-semibold text-slate-200">
                        {formatOdo(session.startOdo)} km
                      </p>
                    </div>

                    <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />

                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase tracking-wide">
                        End Odo
                      </p>
                      <p className="font-semibold text-slate-200">
                        {formatOdo(session.endOdo)} km
                      </p>
                    </div>
                  </div>

                  {/* Bottom row: Distance & Total Fuel Used */}
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <div className="flex items-center gap-1.5 text-sky-400 font-semibold tabular-nums">
                      <Route className="w-3.5 h-3.5" />
                      <span>Distance: {formatOdo(session.distance)} km</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-emerald-400 font-semibold tabular-nums">
                      <Droplets className="w-3.5 h-3.5" />
                      <span>Fuel: {session.fuelUsed.toFixed(2)} L</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Refuel History Header + CSV Upload Controls */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div>
            <h2 className="text-sm font-bold text-slate-300">
              Refuel History ({entries.length})
            </h2>
            <span className="text-[11px] text-slate-500">Newest first</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadSample}
              title="Download sample CSV template"
              className="min-h-[34px] px-2.5 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sample</span>
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[34px] px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 text-emerald-400 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{importing ? 'Importing...' : 'Import CSV'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Import Feedback Banner */}
        {importStatus && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
              importStatus.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {importStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{importStatus.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportStatus(null)}
              className="p-1 opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Empty State or Refuel Cards */}
        {entries.length === 0 ? (
          <div className="rounded-3xl bg-slate-800/50 border border-slate-800 p-8 text-center mt-2">
            <p className="text-slate-300 font-semibold">No fuel entries yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Log a fill-up in the Fuel tab or upload a CSV file above.
            </p>
          </div>
        ) : (
          displayEntries.map((entry) => {
            const formattedDate = new Date(entry.entry_date).toLocaleDateString(
              'en-IN',
              {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }
            );

            const kmDiff = distanceSincePrev[entry.id];
            const formattedKmDiff =
              kmDiff != null && kmDiff > 0
                ? Number(kmDiff.toFixed(1)).toLocaleString('en-IN')
                : null;

            return (
              <div
                key={entry.id}
                className="rounded-2xl bg-slate-800/80 border border-slate-700/70 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <p className="text-lg font-extrabold text-white tabular-nums">
                        {CURRENCY}
                        {Number(entry.total_spend).toFixed(2)}
                      </p>

                      {formattedKmDiff && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] font-bold text-sky-400 tabular-nums">
                          <Route className="w-3 h-3" />+{formattedKmDiff} km
                        </span>
                      )}

                      {entry.is_empty_tank && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-[10px] font-bold text-rose-400">
                          Tank Empty
                        </span>
                      )}

                      {entry.is_full_tank && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400">
                          Full Tank
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>{formattedDate}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() =>
                        setEditing({
                          id: entry.id,
                          liters: String(entry.liters),
                          rate: String(entry.rate),
                          odometer: String(entry.odometer),
                        })
                      }
                      className="w-9 h-9 rounded-xl bg-slate-700/70 hover:bg-slate-700 text-slate-300 flex items-center justify-center disabled:opacity-50"
                      aria-label="Edit entry"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => handleDelete(entry.id)}
                      className="w-9 h-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center disabled:opacity-50"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-700/60 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-slate-300 font-semibold tabular-nums">
                    <Droplets className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{Number(entry.liters).toFixed(2)} L</span>
                  </div>

                  <span className="text-slate-400 tabular-nums">
                    @{CURRENCY}
                    {Number(entry.rate).toFixed(2)}/L
                  </span>

                  <div className="flex items-center gap-1.5 text-slate-200 font-semibold tabular-nums">
                    <Gauge className="w-3.5 h-3.5 text-sky-400" />
                    <span>
                      {Number(entry.odometer).toLocaleString('en-IN')} km
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700/80 p-5 space-y-4 shadow-2xl animate-spring-in">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Edit Entry</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-400">
                  Fuel Amount (Liters)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editing.liters}
                  onChange={(e) =>
                    setEditing({ ...editing, liters: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-400">
                  Rate ({CURRENCY}/L)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editing.rate}
                  onChange={(e) =>
                    setEditing({ ...editing, rate: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-400">
                  Odometer (km)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={editing.odometer}
                  onChange={(e) =>
                    setEditing({ ...editing, odometer: e.target.value })
                  }
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="rounded-xl bg-slate-800/80 border border-slate-700/60 px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-xs text-slate-400">Updated Total</span>
                <span className="text-sm font-extrabold text-emerald-400 tabular-nums">
                  {CURRENCY}
                  {editUpdatedTotal.toFixed(2)}
                </span>
              </div>

              <button
                type="submit"
                disabled={busyId === editing.id}
                className="w-full min-h-[48px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm disabled:opacity-60"
              >
                {busyId === editing.id ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}