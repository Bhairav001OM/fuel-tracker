import { useEffect, useState, useCallback } from 'react';
import { supabase } from './lib/supabase';
import AuthScreen from './components/AuthScreen';
import OnboardingForm from './components/OnboardingForm';
import FuelEntryTab from './components/FuelEntryTab';
import HistoryTab from './components/HistoryTab';
import StatsTab from './components/StatsTab';
import ProfileTab from './components/ProfileTab';
import BottomNav from './components/BottomNav';
import { Fuel } from 'lucide-react';

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [vehicle, setVehicle] = useState(null);
  const [entries, setEntries] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('fuel');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = useCallback(async (userId) => {
    setDataLoading(true);
    try {
      const [{ data: vehicleData }, { data: entriesData }] = await Promise.all([
        supabase
          .from('vehicles')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle(),
        supabase
          .from('fuel_entries')
          .select('*')
          .eq('user_id', userId)
          .order('entry_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      setVehicle(vehicleData || null);
      setEntries(entriesData || []);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      fetchUserData(session.user.id);
    } else {
      setVehicle(null);
      setEntries([]);
    }
  }, [session, fetchUserData]);

  // Mobile-first container constraining width on desktop
  const MobileShell = ({ children }) => (
    <div className="min-h-[100dvh] w-full bg-slate-950 flex justify-center">
      <div className="w-full max-w-md min-h-[100dvh] bg-slate-900 text-slate-100 flex flex-col relative shadow-2xl shadow-black/60 sm:border-x sm:border-slate-800">
        {children}
      </div>
    </div>
  );

  if (authLoading || (session && dataLoading && !vehicle)) {
    return (
      <MobileShell>
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center animate-pulse">
            <Fuel className="w-6 h-6 text-emerald-400" />
          </div>
          <p className="text-sm text-slate-400 font-medium">Loading MotoFuel...</p>
        </div>
      </MobileShell>
    );
  }

  if (!session) {
    return (
      <MobileShell>
        <AuthScreen />
      </MobileShell>
    );
  }

  if (!vehicle) {
    return (
      <MobileShell>
        <OnboardingForm
          user={session.user}
          onComplete={(newVehicle) => setVehicle(newVehicle)}
        />
      </MobileShell>
    );
  }

  const latestOdometer =
    entries.length > 0
      ? Math.max(...entries.map((e) => Number(e.odometer)))
      : Number(vehicle.initial_odometer);

  return (
    <MobileShell>
      {/* Top App Bar */}
      <header className="sticky top-0 z-20 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-5 py-3.5 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold tracking-tight text-white leading-tight">
            {vehicle.bike_name}
          </h1>
          <p className="text-xs text-slate-400">{vehicle.model}</p>
        </div>
        <div className="text-right">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
            Odometer
          </span>
          <span className="text-sm font-semibold text-emerald-400 tabular-nums">
            {latestOdometer.toLocaleString()} km
          </span>
        </div>
      </header>

      {/* Main Scrollable Viewport */}
      <main className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
        <div key={activeTab} className="animate-spring-in">
          {activeTab === 'fuel' && (
            <FuelEntryTab
              user={session.user}
              vehicle={vehicle}
              latestOdometer={latestOdometer}
              onEntryAdded={() => fetchUserData(session.user.id)}
            />
          )}
          {activeTab === 'history' && (
            <HistoryTab
              entries={entries}
              onChanged={() => fetchUserData(session.user.id)}
            />
          )}
          {activeTab === 'stats' && (
            <StatsTab vehicle={vehicle} entries={entries} />
          )}
          {activeTab === 'profile' && (
            <ProfileTab
              user={session.user}
              vehicle={vehicle}
              onUpdated={(updated) => setVehicle(updated)}
            />
          )}
        </div>
      </main>

      {/* Native-style Bottom Navigation */}
      <BottomNav activeTab={activeTab} onChange={setActiveTab} />
    </MobileShell>
  );
}