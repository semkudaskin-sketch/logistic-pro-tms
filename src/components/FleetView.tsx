import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ThermometerSnowflake,
  Plus,
  X,
  MapPin,
  Phone,
  Radio,
  Calendar,
  Package,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { ThermoMode, TruckStatus, TruckUnit } from '../types/tms';
import { FleetMap } from './FleetMap';

export interface NewTripDraft {
  truckId: string;
  origin: string;
  destination: string;
  cargo: string;
  weightTons: number;
  plannedUnloadAt: string;
  thermoEnabled: boolean;
  thermoMode: ThermoMode;
  targetTempC: number;
  thermoFuelLph: number;
}

interface FleetViewProps {
  trucks: TruckUnit[];
  selectedTruckId: string | null;
  onSelectTruck: (id: string | null) => void;
  onAssignTrip: (draft: NewTripDraft) => void;
  onAddTruck: (truck: TruckUnit) => void;
  onDeleteTruck: (truckId: string) => void;
  prefillDraft?: Partial<NewTripDraft> | null;
  onClearPrefill?: () => void;
}

type FilterTab = 'all' | 'active' | 'idle' | 'delayed';

const STATUS_BADGE: Record<TruckStatus, { label: string; classes: string }> = {
  in_transit: {
    label: 'В рейсе',
    classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  loading: {
    label: 'На погрузке',
    classes: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  delayed: {
    label: 'Опоздание / задержка',
    classes: 'bg-red-100 text-red-800 border-red-200',
  },
  idle: {
    label: 'Свободен',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export const FleetView: React.FC<FleetViewProps> = ({
  trucks,
  selectedTruckId,
  onSelectTruck,
  onAssignTrip,
  onAddTruck,
  onDeleteTruck,
  prefillDraft,
  onClearPrefill,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'both' | 'list' | 'map'>('both');
  const [modalOpen, setModalOpen] = useState(false);

  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [newUnit, setNewUnit] = useState({
    tractorPlate: '',
    trailerPlate: '',
    bodyType: 'Рефрижератор' as 'Рефрижератор' | 'Тентованный полуприцеп',
    model: 'КамАЗ 5490 + Schmitz Cargobull SKO24',
    driverName: '',
    driverPhone: '+7 (900) 000-00-00',
    origin: 'Новокузнецк',
    wialonTrackerId: `WL-${Math.floor(410000 + Math.random() * 89000)}`,
  });

  const defaultIdleTruck = useMemo(
    () => trucks.find((t) => t.status === 'idle')?.id || trucks[0]?.id || '',
    [trucks]
  );

  const [formState, setFormState] = useState<NewTripDraft>({
    truckId: defaultIdleTruck,
    origin: 'Новокузнецк',
    destination: 'Новосибирск',
    cargo: 'Сборный груз / паллеты',
    weightTons: 18,
    plannedUnloadAt: '2026-12-18 14:00',
    thermoEnabled: false,
    thermoMode: 'frozen',
    targetTempC: -18,
    thermoFuelLph: 3.8,
  });

  useEffect(() => {
    if (prefillDraft) {
      setFormState((prev) => ({
        ...prev,
        truckId: prefillDraft.truckId || defaultIdleTruck,
        origin: prefillDraft.origin ?? prev.origin,
        destination: prefillDraft.destination ?? prev.destination,
        cargo: prefillDraft.cargo ?? prev.cargo,
        weightTons: prefillDraft.weightTons ?? prev.weightTons,
        plannedUnloadAt: prefillDraft.plannedUnloadAt ?? prev.plannedUnloadAt,
        thermoEnabled: prefillDraft.thermoEnabled ?? prev.thermoEnabled,
        thermoMode: prefillDraft.thermoMode ?? prev.thermoMode,
        targetTempC: prefillDraft.targetTempC ?? prev.targetTempC,
        thermoFuelLph: prefillDraft.thermoFuelLph ?? prev.thermoFuelLph,
      }));
      setModalOpen(true);
    }
  }, [prefillDraft, defaultIdleTruck]);

  const filteredTrucks = useMemo(() => {
    return trucks.filter((t) => {
      if (filterTab === 'active' && t.status !== 'in_transit' && t.status !== 'loading') return false;
      if (filterTab === 'idle' && t.status !== 'idle') return false;
      if (filterTab === 'delayed' && t.status !== 'delayed') return false;

      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        t.tractorPlate.toLowerCase().includes(q) ||
        t.trailerPlate.toLowerCase().includes(q) ||
        t.model.toLowerCase().includes(q) ||
        t.driverName.toLowerCase().includes(q) ||
        t.origin.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q)
      );
    });
  }, [trucks, filterTab, query]);

  const selectedTruck = useMemo(
    () => trucks.find((t) => t.id === selectedTruckId) || null,
    [trucks, selectedTruckId]
  );

  const handleOpenNewTripModal = (targetTruckId?: string) => {
    setFormState((prev) => ({
      ...prev,
      truckId: targetTruckId || defaultIdleTruck,
    }));
    setModalOpen(true);
  };

  const handleCreateTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.truckId || !formState.origin.trim() || !formState.destination.trim()) return;
    onAssignTrip(formState);
    setModalOpen(false);
    if (onClearPrefill) onClearPrefill();
  };

  const handleCreateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnit.tractorPlate.trim() || !newUnit.driverName.trim()) return;

    const created: TruckUnit = {
      id: `tr-${Date.now()}`,
      tractorPlate: newUnit.tractorPlate.trim().toUpperCase(),
      trailerPlate: newUnit.trailerPlate.trim().toUpperCase() || '—',
      bodyType: newUnit.bodyType,
      model: newUnit.model.trim() || 'Тягач + полуприцеп',
      driverName: newUnit.driverName.trim(),
      driverPhone: newUnit.driverPhone.trim() || '—',
      status: 'idle',
      origin: newUnit.origin.trim() || 'Москва',
      destination: 'Свободен',
      plannedUnloadAt: '—',
      progressPercent: 0,
      speedKmh: 0,
      coords: [55.7558, 37.6173],
      wialonTrackerId: newUnit.wialonTrackerId.trim() || 'WL-999000',
      thermoEnabled: false,
      thermoMode: 'off',
      trips: [],
    };

    onAddTruck(created);
    setNewUnit((prev) => ({
      ...prev,
      tractorPlate: '',
      trailerPlate: '',
      driverName: '',
      wialonTrackerId: `WL-${Math.floor(410000 + Math.random() * 89000)}`,
    }));
    setAddUnitOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-700">
            Управление составом: добавление новой машины или водителя
          </div>
          <button
            type="button"
            onClick={() => setAddUnitOpen((v) => !v)}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{addUnitOpen ? 'Скрыть форму' : '+ Добавить машину / водителя'}</span>
          </button>
        </div>

        {addUnitOpen && (
          <form
            onSubmit={handleCreateUnit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100"
          >
            <input
              type="text"
              required
              placeholder="Госномер тягача (А111ВС 42)"
              value={newUnit.tractorPlate}
              onChange={(e) => setNewUnit({ ...newUnit, tractorPlate: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
            <input
              type="text"
              placeholder="Госномер П/П"
              value={newUnit.trailerPlate}
              onChange={(e) => setNewUnit({ ...newUnit, trailerPlate: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
            <input
              type="text"
              required
              placeholder="ФИО водителя"
              value={newUnit.driverName}
              onChange={(e) => setNewUnit({ ...newUnit, driverName: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
            <input
              type="text"
              placeholder="Модель (КамАЗ / Volvo...)"
              value={newUnit.model}
              onChange={(e) => setNewUnit({ ...newUnit, model: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
            <select
              value={newUnit.bodyType}
              onChange={(e) =>
                setNewUnit({
                  ...newUnit,
                  bodyType: e.target.value as 'Рефрижератор' | 'Тентованный полуприцеп',
                })
              }
              className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
            >
              <option value="Рефрижератор">Рефрижератор</option>
              <option value="Тентованный полуприцеп">Тентованный полуприцеп</option>
            </select>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              Сохранить в парк
            </button>
          </form>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Все (${trucks.length})` },
              {
                id: 'active',
                label: `В работе (${trucks.filter((t) => t.status === 'in_transit' || t.status === 'loading').length})`,
              },
              {
                id: 'idle',
                label: `Свободные (${trucks.filter((t) => t.status === 'idle').length})`,
              },
              {
                id: 'delayed',
                label: `Опаздывают (${trucks.filter((t) => t.status === 'delayed').length})`,
              },
            ] as { id: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                filterTab === tab.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Госномер, водитель или город..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('both')}
              className={`px-2.5 py-1.5 rounded-lg font-medium ${
                viewMode === 'both' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Карта + Список
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-2.5 py-1.5 rounded-lg font-medium ${
                viewMode === 'map' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Карта
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 rounded-lg font-medium ${
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Список
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleOpenNewTripModal()}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Назначить новый рейс</span>
          </button>
        </div>
      </div>

      {(viewMode === 'both' || viewMode === 'map') && (
        <FleetMap
          trucks={filteredTrucks}
          selectedTruckId={selectedTruckId}
          onSelectTruck={(id) => onSelectTruck(id)}
          heightClass="h-[380px]"
        />
      )}

      {(viewMode === 'both' || viewMode === 'list') && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredTrucks.map((truck) => {
            const badge = STATUS_BADGE[truck.status];
            const isSelected = truck.id === selectedTruckId;
            return (
              <div
                key={truck.id}
                onClick={() => onSelectTruck(truck.id)}
                className={`cursor-pointer bg-white rounded-2xl p-5 border transition shadow-xs ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-bold text-slate-900">{truck.tractorPlate}</span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        П/П {truck.trailerPlate}
                      </span>
                      <span className="text-xs text-slate-500">{truck.bodyType}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-700 mt-1">{truck.model}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      title="Удалить машину"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTruck(truck.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400">Водитель: </span>
                    <span className="font-medium text-slate-800">{truck.driverName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Маршрут: </span>
                    <span className="font-semibold text-slate-900">
                      {truck.status === 'idle'
                        ? 'Ожидает рейс'
                        : `${truck.origin} → ${truck.destination}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Выгрузка (план): </span>
                    <span className="font-medium text-slate-700">{truck.plannedUnloadAt}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Скорость: </span>
                    <span className="font-medium text-slate-700">{truck.speedKmh} км/ч</span>
                  </div>
                </div>

                {truck.thermoEnabled && (
                  <div className="mt-3 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200/80 flex items-center justify-between text-xs text-sky-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <ThermometerSnowflake className="w-4 h-4 text-sky-600" />
                      <span>
                        Температура:{' '}
                        {truck.targetTempC !== undefined && truck.targetTempC > 0
                          ? `+${truck.targetTempC}`
                          : truck.targetTempC}{' '}
                        °C
                      </span>
                    </div>
                    <span className="text-sky-700">{truck.thermoStatusText || 'ХОУ включена'}</span>
                  </div>
                )}

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                    <span>Прогресс рейса</span>
                    <span className="font-semibold text-slate-700">{truck.progressPercent}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        truck.status === 'delayed'
                          ? 'bg-red-500'
                          : truck.status === 'loading'
                          ? 'bg-amber-500'
                          : 'bg-indigo-600'
                      }`}
                      style={{ width: `${truck.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedTruck && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex justify-end">
          <div className="w-full max-w-lg bg-white h-full overflow-y-auto p-6 shadow-2xl border-l border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-xs font-semibold text-indigo-600 uppercase">
                    Карточка сцепки и рейсов
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                    {selectedTruck.tractorPlate} · {selectedTruck.trailerPlate}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedTruck.model}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTruck(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200/70">
                <div>
                  <div className="text-slate-400">Водитель</div>
                  <div className="font-semibold text-slate-800 mt-0.5">{selectedTruck.driverName}</div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Контакт
                  </div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {selectedTruck.driverPhone}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <Radio className="w-3 h-3" /> Трекер Wialon
                  </div>
                  <div className="font-mono font-semibold text-indigo-700 mt-0.5">
                    {selectedTruck.wialonTrackerId}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Координаты
                  </div>
                  <div className="font-mono text-slate-700 mt-0.5">
                    {selectedTruck.coords[0].toFixed(4)}, {selectedTruck.coords[1].toFixed(4)}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Рейсы машины (активный и история)
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleOpenNewTripModal(selectedTruck.id)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Назначить рейс</span>
                  </button>
                </div>

                {selectedTruck.trips.length === 0 ? (
                  <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-200/70">
                    Рейсов пока нет. Назначьте новый рейс для этой машины.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedTruck.trips.map((trip) => (
                      <div
                        key={trip.id}
                        className={`p-4 rounded-2xl border text-xs space-y-2 ${
                          trip.status === 'active'
                            ? 'bg-indigo-50/40 border-indigo-200'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">
                            {trip.origin} → {trip.destination}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              trip.status === 'active'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {trip.status === 'active' ? 'Текущий рейс' : 'Завершён'}
                          </span>
                        </div>
                        <div className="text-slate-700 flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {trip.cargo} · <strong>{trip.weightTons} т</strong>
                          </span>
                        </div>
                        <div className="text-slate-500 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            Выгрузка (план): <strong>{trip.plannedUnloadAt}</strong> · ETA:{' '}
                            {trip.etaAt}
                          </span>
                        </div>
                        {trip.thermoEnabled && (
                          <div className="text-sky-800 font-medium pt-1">
                            Температурный режим: {trip.targetTempC} °C (расход ХОУ:{' '}
                            {trip.thermoFuelLph ?? 3.0} л/ч)
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onDeleteTruck(selectedTruck.id)}
                className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Удалить машину</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTruck(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                Закрыть панель
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTrip}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Назначить новый рейс</h2>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  if (onClearPrefill) onClearPrefill();
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Машина (тягач + прицеп)
              </label>
              <select
                value={formState.truckId}
                onChange={(e) => setFormState({ ...formState, truckId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tractorPlate} ({t.model}) — {t.status === 'idle' ? 'Свободен' : 'В работе'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Откуда</label>
                <input
                  type="text"
                  required
                  value={formState.origin}
                  onChange={(e) => setFormState({ ...formState, origin: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Куда</label>
                <input
                  type="text"
                  required
                  value={formState.destination}
                  onChange={(e) => setFormState({ ...formState, destination: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Наименование груза
                </label>
                <input
                  type="text"
                  required
                  value={formState.cargo}
                  onChange={(e) => setFormState({ ...formState, cargo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Вес (т)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={formState.weightTons}
                  onChange={(e) => setFormState({ ...formState, weightTons: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Плановая дата и время выгрузки
              </label>
              <input
                type="text"
                required
                value={formState.plannedUnloadAt}
                onChange={(e) => setFormState({ ...formState, plannedUnloadAt: e.target.value })}
                placeholder="2026-12-18 14:00"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200/80 space-y-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.thermoEnabled}
                  onChange={(e) => setFormState({ ...formState, thermoEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Едет в температурном режиме (ХОУ)</span>
              </label>

              {formState.thermoEnabled && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Заданная температура (°C)
                    </label>
                    <input
                      type="number"
                      min="-25"
                      max="20"
                      value={formState.targetTempC}
                      onChange={(e) =>
                        setFormState({ ...formState, targetTempC: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Расход ХОУ (л/ч)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="10"
                      value={formState.thermoFuelLph}
                      onChange={(e) =>
                        setFormState({ ...formState, thermoFuelLph: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  if (onClearPrefill) onClearPrefill();
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Назначить рейс
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};