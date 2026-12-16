import React, { useEffect, useState } from 'react';
import { Truck, LayoutDashboard, Calculator, LogOut, Users } from 'lucide-react';
import { INITIAL_EVENTS, INITIAL_TRUCKS } from './data/mockFleet';
import { DispatchEvent, TruckUnit } from './types/tms';
import { fetchWialonPositions } from './services/wialonService';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { FleetView, NewTripDraft } from './components/FleetView';
import { DriversAndFleetView } from './components/DriversAndFleetView';
import { RouteCalculatorView } from './components/RouteCalculatorView';

type ActiveTab = 'dashboard' | 'trips' | 'fleet_drivers' | 'calculator';

const STORAGE_TRUCKS_KEY = 'logistic_pro_tms_trucks_v1';
const STORAGE_EVENTS_KEY = 'logistic_pro_tms_events_v1';

function loadInitialTrucks(): TruckUnit[] {
  try {
    const raw = localStorage.getItem(STORAGE_TRUCKS_KEY);
    if (!raw) return INITIAL_TRUCKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_TRUCKS;
  } catch {
    return INITIAL_TRUCKS;
  }
}

function loadInitialEvents(): DispatchEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_EVENTS_KEY);
    if (!raw) return INITIAL_EVENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_EVENTS;
  } catch {
    return INITIAL_EVENTS;
  }
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userName, setUserName] = useState('Старший логист');
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [trucks, setTrucks] = useState<TruckUnit[]>(loadInitialTrucks);
  const [events, setEvents] = useState<DispatchEvent[]>(loadInitialEvents);
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<Partial<NewTripDraft> | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TRUCKS_KEY, JSON.stringify(trucks));
    } catch {
      // Игнорируем ошибку переполнения хранилища
    }
  }, [trucks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(events));
    } catch {
      // Игнорируем ошибку переполнения хранилища
    }
  }, [events]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setInterval(() => {
      fetchWialonPositions(trucks).then(setTrucks).catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [isAuthenticated, trucks]);

  const activeTripsCount = trucks.filter(
    (t) => t.status === 'in_transit' || t.status === 'loading'
  ).length;

  const handleAssignTrip = (draft: NewTripDraft) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const formattedUnload = `${draft.unloadingDate} ${draft.unloadingTime}`.trim();
    let assignedLabel = '';

    setTrucks((prev) =>
      prev.map((tr) => {
        if (tr.id !== draft.truckId) return tr;
        assignedLabel = `${tr.tractorPlate} (${draft.origin} — ${draft.destination})`;

        const newTrip = {
          id: `trip-${Date.now()}`,
          cargo: draft.cargo,
          weightTons: draft.weightTons,
          origin: draft.origin,
          destination: draft.destination,
          loadingDate: draft.loadingDate,
          loadingTime: draft.loadingTime,
          plannedUnloadAt: formattedUnload,
          etaAt: formattedUnload,
          status: 'active' as const,
          thermoEnabled: draft.thermoEnabled,
          thermoMode: draft.thermoMode,
          targetTempC: draft.targetTempC,
          thermoFuelLph: draft.thermoFuelLph,
          progressPercent: 5,
        };

        return {
          ...tr,
          status: 'in_transit',
          origin: draft.origin,
          destination: draft.destination,
          plannedUnloadAt: formattedUnload,
          progressPercent: 5,
          speedKmh: tr.speedKmh > 0 ? tr.speedKmh : 65,
          thermoEnabled: draft.thermoEnabled,
          thermoMode: draft.thermoMode,
          targetTempC: draft.targetTempC,
          thermoFuelLph: draft.thermoFuelLph,
          thermoStatusText: draft.thermoEnabled
            ? `ХОУ активна · ${draft.targetTempC} °C`
            : undefined,
          trips: [
            newTrip,
            ...tr.trips.map((old) =>
              old.status === 'active'
                ? { ...old, status: 'completed' as const, progressPercent: 100 }
                : old
            ),
          ],
        };
      })
    );

    if (assignedLabel) {
      setEvents((prev) => [
        {
          id: `ev-${Date.now()}`,
          time: nowTime,
          text: `Назначен рейс сцепке ${assignedLabel} (${draft.weightTons} т), погрузка: ${draft.loadingDate} ${draft.loadingTime}, выгрузка: ${formattedUnload}.`,
          type: 'success',
        },
        ...prev,
      ]);
    }
  };

  const handleAddTruck = (newTruck: TruckUnit) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    setTrucks((prev) => [newTruck, ...prev]);
    setEvents((prev) => [
      {
        id: `ev-${Date.now()}`,
        time: nowTime,
        text: `Добавлена машина ${newTruck.tractorPlate} (${newTruck.model}), водитель: ${newTruck.driverName}.`,
        type: 'info',
      },
      ...prev,
    ]);
  };

  const handleDeleteTruck = (truckId: string) => {
    const target = trucks.find((t) => t.id === truckId);

    setTrucks((prev) => prev.filter((t) => t.id !== truckId));
    if (selectedTruckId === truckId) {
      setSelectedTruckId(null);
    }
    if (target) {
      const plateNeedle = target.tractorPlate.toLowerCase();
      const driverNeedle = target.driverName.toLowerCase();
      setEvents((prev) =>
        prev.filter((ev) => {
          const textLower = ev.text.toLowerCase();
          return !textLower.includes(plateNeedle) && !textLower.includes(driverNeedle);
        })
      );
    }
  };

  const handleCreateTripFromCalc = (draft: Partial<NewTripDraft>) => {
    setPrefillDraft(draft);
    setActiveTab('trips');
  };

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLogin={(name) => {
          setUserName(name);
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold leading-none text-slate-900">ЛогистикПро TMS</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Грузоперевозки РФ</div>
              </div>
            </button>

            <nav className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'dashboard'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Главная</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('trips')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'trips'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>Рейсы</span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                  {activeTripsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('fleet_drivers')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'fleet_drivers'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Машины и водители</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                  {trucks.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('calculator')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'calculator'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Calculator className="w-4 h-4" />
                <span>Расчёт маршрута</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-slate-800">{userName}</div>
              <div className="text-[11px] text-slate-400">Диспетчерская</div>
            </div>
            <button
              type="button"
              onClick={() => setIsAuthenticated(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Выйти</span>
            </button>
          </div>
        </div>

        <div className="flex md:hidden border-t border-slate-100 px-2 py-1.5 gap-1 bg-slate-50/70 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Главная
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trips')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'trips' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Рейсы ({activeTripsCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('fleet_drivers')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'fleet_drivers' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Парк ({trucks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'calculator' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Расчёт
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            trucks={trucks}
            events={events}
            userName={userName}
            onNavigateFleet={() => setActiveTab('trips')}
            onNavigateCalculator={() => setActiveTab('calculator')}
          />
        )}

        {activeTab === 'trips' && (
          <FleetView
            trucks={trucks}
            selectedTruckId={selectedTruckId}
            onSelectTruck={setSelectedTruckId}
            onAssignTrip={handleAssignTrip}
            prefillDraft={prefillDraft}
            onClearPrefill={() => setPrefillDraft(null)}
          />
        )}

        {activeTab === 'fleet_drivers' && (
          <DriversAndFleetView
            trucks={trucks}
            onAddTruck={handleAddTruck}
            onDeleteTruck={handleDeleteTruck}
            onOpenTripForTruck={(truckId) => {
              setPrefillDraft({ truckId });
              setActiveTab('trips');
            }}
          />
        )}

        {activeTab === 'calculator' && (
          <RouteCalculatorView onCreateTripFromCalc={handleCreateTripFromCalc} />
        )}
      </main>
    </div>
  );
}

export default App;import React, { useEffect, useState } from 'react';
import { Truck, LayoutDashboard, Calculator, LogOut, Users } from 'lucide-react';
import { INITIAL_EVENTS, INITIAL_TRUCKS } from './data/mockFleet';
import { DispatchEvent, TruckUnit } from './types/tms';
import { fetchWialonPositions } from './services/wialonService';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { FleetView, NewTripDraft } from './components/FleetView';
import { DriversAndFleetView } from './components/DriversAndFleetView';
import { RouteCalculatorView } from './components/RouteCalculatorView';

type ActiveTab = 'dashboard' | 'trips' | 'fleet_drivers' | 'calculator';

const STORAGE_TRUCKS_KEY = 'logistic_pro_tms_trucks_v1';
const STORAGE_EVENTS_KEY = 'logistic_pro_tms_events_v1';

function loadInitialTrucks(): TruckUnit[] {
  try {
    const raw = localStorage.getItem(STORAGE_TRUCKS_KEY);
    if (!raw) return INITIAL_TRUCKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_TRUCKS;
  } catch {
    return INITIAL_TRUCKS;
  }
}

function loadInitialEvents(): DispatchEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_EVENTS_KEY);
    if (!raw) return INITIAL_EVENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_EVENTS;
  } catch {
    return INITIAL_EVENTS;
  }
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userName, setUserName] = useState('Старший логист');
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [trucks, setTrucks] = useState<TruckUnit[]>(loadInitialTrucks);
  const [events, setEvents] = useState<DispatchEvent[]>(loadInitialEvents);
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<Partial<NewTripDraft> | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TRUCKS_KEY, JSON.stringify(trucks));
    } catch {
      // Игнорируем ошибку переполнения хранилища
    }
  }, [trucks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(events));
    } catch {
      // Игнорируем ошибку переполнения хранилища
    }
  }, [events]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setInterval(() => {
      fetchWialonPositions(trucks).then(setTrucks).catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [isAuthenticated, trucks]);

  const activeTripsCount = trucks.filter(
    (t) => t.status === 'in_transit' || t.status === 'loading'
  ).length;

  const handleAssignTrip = (draft: NewTripDraft) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    let assignedLabel = '';

    setTrucks((prev) =>
      prev.map((tr) => {
        if (tr.id !== draft.truckId) return tr;
        assignedLabel = `${tr.tractorPlate} (${draft.origin} — ${draft.destination})`;

        const newTrip = {
          id: `trip-${Date.now()}`,
          cargo: draft.cargo,
          weightTons: draft.weightTons,
          origin: draft.origin,
          destination: draft.destination,
          loadingDate: draft.loadingDate,
          loadingTime: draft.loadingTime,
          plannedUnloadAt: draft.plannedUnloadAt,
          etaAt: draft.plannedUnloadAt,
          status: 'active' as const,
          thermoEnabled: draft.thermoEnabled,
          thermoMode: draft.thermoMode,
          targetTempC: draft.targetTempC,
          thermoFuelLph: draft.thermoFuelLph,
          progressPercent: 5,
        };

        return {
          ...tr,
          status: 'in_transit',
          origin: draft.origin,
          destination: draft.destination,
          plannedUnloadAt: draft.plannedUnloadAt,
          progressPercent: 5,
          speedKmh: tr.speedKmh > 0 ? tr.speedKmh : 65,
          thermoEnabled: draft.thermoEnabled,
          thermoMode: draft.thermoMode,
          targetTempC: draft.targetTempC,
          thermoFuelLph: draft.thermoFuelLph,
          thermoStatusText: draft.thermoEnabled
            ? `ХОУ активна · ${draft.targetTempC} °C`
            : undefined,
          trips: [
            newTrip,
            ...tr.trips.map((old) =>
              old.status === 'active'
                ? { ...old, status: 'completed' as const, progressPercent: 100 }
                : old
            ),
          ],
        };
      })
    );

    if (assignedLabel) {
      setEvents((prev) => [
        {
          id: `ev-${Date.now()}`,
          time: nowTime,
          text: `Назначен рейс сцепке ${assignedLabel} (${draft.weightTons} т), погрузка: ${draft.loadingDate} ${draft.loadingTime}.`,
          type: 'success',
        },
        ...prev,
      ]);
    }
  };

  const handleAddTruck = (newTruck: TruckUnit) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    setTrucks((prev) => [newTruck, ...prev]);
    setEvents((prev) => [
      {
        id: `ev-${Date.now()}`,
        time: nowTime,
        text: `Добавлена машина ${newTruck.tractorPlate} (${newTruck.model}), водитель: ${newTruck.driverName}.`,
        type: 'info',
      },
      ...prev,
    ]);
  };

  const handleDeleteTruck = (truckId: string) => {
    const target = trucks.find((t) => t.id === truckId);

    setTrucks((prev) => prev.filter((t) => t.id !== truckId));
    if (selectedTruckId === truckId) {
      setSelectedTruckId(null);
    }
    if (target) {
      const plateNeedle = target.tractorPlate.toLowerCase();
      const driverNeedle = target.driverName.toLowerCase();
      setEvents((prev) =>
        prev.filter((ev) => {
          const textLower = ev.text.toLowerCase();
          return !textLower.includes(plateNeedle) && !textLower.includes(driverNeedle);
        })
      );
    }
  };

  const handleCreateTripFromCalc = (draft: Partial<NewTripDraft>) => {
    setPrefillDraft(draft);
    setActiveTab('trips');
  };

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLogin={(name) => {
          setUserName(name);
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold leading-none text-slate-900">ЛогистикПро TMS</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Грузоперевозки РФ</div>
              </div>
            </button>

            <nav className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'dashboard'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Главная</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('trips')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'trips'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>Рейсы</span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                  {activeTripsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('fleet_drivers')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'fleet_drivers'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Машины и водители</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                  {trucks.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('calculator')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                  activeTab === 'calculator'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Calculator className="w-4 h-4" />
                <span>Расчёт маршрута</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-slate-800">{userName}</div>
              <div className="text-[11px] text-slate-400">Диспетчерская</div>
            </div>
            <button
              type="button"
              onClick={() => setIsAuthenticated(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Выйти</span>
            </button>
          </div>
        </div>

        <div className="flex md:hidden border-t border-slate-100 px-2 py-1.5 gap-1 bg-slate-50/70 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Главная
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trips')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'trips' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Рейсы ({activeTripsCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('fleet_drivers')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'fleet_drivers' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Парк ({trucks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'calculator' ? 'bg-indigo-600 text-white' : 'text-slate-600'
            }`}
          >
            Расчёт
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            trucks={trucks}
            events={events}
            userName={userName}
            onNavigateFleet={() => setActiveTab('trips')}
            onNavigateCalculator={() => setActiveTab('calculator')}
          />
        )}

        {activeTab === 'trips' && (
          <FleetView
            trucks={trucks}
            selectedTruckId={selectedTruckId}
            onSelectTruck={setSelectedTruckId}
            onAssignTrip={handleAssignTrip}
            prefillDraft={prefillDraft}
            onClearPrefill={() => setPrefillDraft(null)}
          />
        )}

        {activeTab === 'fleet_drivers' && (
          <DriversAndFleetView
            trucks={trucks}
            onAddTruck={handleAddTruck}
            onDeleteTruck={handleDeleteTruck}
            onOpenTripForTruck={(truckId) => {
              setPrefillDraft({ truckId });
              setActiveTab('trips');
            }}
          />
        )}

        {activeTab === 'calculator' && (
          <RouteCalculatorView onCreateTripFromCalc={handleCreateTripFromCalc} />
        )}
      </main>
    </div>
  );
}

export default App;
