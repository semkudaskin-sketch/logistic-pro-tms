import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Trash2,
  Search,
  Truck,
  Phone,
  Radio,
  MapPin,
  ThermometerSnowflake,
  Package,
} from 'lucide-react';
import { TruckStatus, TruckUnit } from '../types/tms';

interface DriversAndFleetViewProps {
  trucks: TruckUnit[];
  onAddTruck: (truck: TruckUnit) => void;
  onDeleteTruck: (truckId: string) => void;
  onOpenTripForTruck?: (truckId: string) => void;
}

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

export const DriversAndFleetView: React.FC<DriversAndFleetViewProps> = ({
  trucks,
  onAddTruck,
  onDeleteTruck,
  onOpenTripForTruck,
}) => {
  const [query, setQuery] = useState('');
  const [bodyFilter, setBodyFilter] = useState<'all' | 'Рефрижератор' | 'Тентованный полуприцеп'>('all');
  const [formOpen, setFormOpen] = useState(true);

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

  const filteredTrucks = useMemo(() => {
    return trucks.filter((t) => {
      if (bodyFilter !== 'all' && t.bodyType !== bodyFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        t.tractorPlate.toLowerCase().includes(q) ||
        t.trailerPlate.toLowerCase().includes(q) ||
        t.model.toLowerCase().includes(q) ||
        t.driverName.toLowerCase().includes(q) ||
        t.driverPhone.toLowerCase().includes(q) ||
        t.wialonTrackerId.toLowerCase().includes(q)
      );
    });
  }, [trucks, bodyFilter, query]);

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
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Машины и водители</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Реестр сцепок автопарка: добавление новых машин и водителей, удаление и контроль состава.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>{formOpen ? 'Свернуть форму добавления' : '+ Добавить машину и водителя'}</span>
          </button>
        </div>

        {formOpen && (
          <form
            onSubmit={handleCreateUnit}
            className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Госномер тягача *
              </label>
              <input
                type="text"
                required
                placeholder="Например: А111ВС 42"
                value={newUnit.tractorPlate}
                onChange={(e) => setNewUnit({ ...newUnit, tractorPlate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Госномер полуприцепа
              </label>
              <input
                type="text"
                placeholder="Например: ВН4512 42"
                value={newUnit.trailerPlate}
                onChange={(e) => setNewUnit({ ...newUnit, trailerPlate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                ФИО водителя *
              </label>
              <input
                type="text"
                required
                placeholder="Иванов Иван Иванович"
                value={newUnit.driverName}
                onChange={(e) => setNewUnit({ ...newUnit, driverName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Телефон водителя
              </label>
              <input
                type="text"
                placeholder="+7 (900) 000-00-00"
                value={newUnit.driverPhone}
                onChange={(e) => setNewUnit({ ...newUnit, driverPhone: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Модель сцепки
              </label>
              <input
                type="text"
                placeholder="КамАЗ 5490 + Schmitz SKO24"
                value={newUnit.model}
                onChange={(e) => setNewUnit({ ...newUnit, model: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Тип полуприцепа
              </label>
              <select
                value={newUnit.bodyType}
                onChange={(e) =>
                  setNewUnit({
                    ...newUnit,
                    bodyType: e.target.value as 'Рефрижератор' | 'Тентованный полуприцеп',
                  })
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Рефрижератор">Рефрижератор</option>
                <option value="Тентованный полуприцеп">Тентованный полуприцеп</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Город базирования
              </label>
              <input
                type="text"
                placeholder="Новокузнецк"
                value={newUnit.origin}
                onChange={(e) => setNewUnit({ ...newUnit, origin: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
              >
                Добавить в парк
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Весь парк (${trucks.length})` },
              {
                id: 'Рефрижератор',
                label: `Рефрижераторы (${trucks.filter((t) => t.bodyType === 'Рефрижератор').length})`,
              },
              {
                id: 'Тентованный полуприцеп',
                label: `Тенты (${trucks.filter((t) => t.bodyType === 'Тентованный полуприцеп').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setBodyFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                bodyFilter === tab.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по госномеру, ФИО, телефону..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredTrucks.map((truck) => {
          const badge = STATUS_BADGE[truck.status];
          return (
            <div
              key={truck.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-base font-bold text-slate-900">{truck.tractorPlate}</div>
                      <div className="text-xs text-slate-500">П/П {truck.trailerPlate}</div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <div className="mt-3 text-xs font-medium text-slate-800">{truck.model}</div>
                <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  {truck.bodyType === 'Рефрижератор' ? (
                    <ThermometerSnowflake className="w-3.5 h-3.5 text-sky-600" />
                  ) : (
                    <Package className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{truck.bodyType}</span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900">{truck.driverName}</div>
                  <div className="text-slate-600 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{truck.driverPhone}</span>
                  </div>
                  <div className="text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Локация: {truck.origin}
                      {truck.status !== 'idle' ? ` → ${truck.destination}` : ''}
                    </span>
                  </div>
                  <div className="text-slate-500 flex items-center gap-1.5 font-mono text-[11px]">
                    <Radio className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Wialon: {truck.wialonTrackerId}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {onOpenTripForTruck && (
                  <button
                    type="button"
                    onClick={() => onOpenTripForTruck(truck.id)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
                  >
                    Назначить рейс
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDeleteTruck(truck.id)}
                  className="ml-auto px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200/80 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Удалить</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};