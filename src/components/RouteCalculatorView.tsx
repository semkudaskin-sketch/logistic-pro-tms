import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Route,
  Fuel,
  ThermometerSnowflake,
  Clock,
  ArrowRight,
  Wallet,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { NewTripDraft } from './FleetView';
import {
  calculateRouteWithYandex,
  PlaceSuggestion,
  searchRussiaSettlements,
} from '../services/yandexRouteService';

interface RouteCalculatorViewProps {
  onCreateTripFromCalc: (draft: Partial<NewTripDraft>) => void;
}

export const RouteCalculatorView: React.FC<RouteCalculatorViewProps> = ({
  onCreateTripFromCalc,
}) => {
  const [origin, setOrigin] = useState('Новокузнецк');
  const [destination, setDestination] = useState('Омск');
  const [originCoords, setOriginCoords] = useState<[number, number] | null>([53.7575, 87.1361]);
  const [destCoords, setDestCoords] = useState<[number, number] | null>([54.9885, 73.3242]);

  const [originSuggestions, setOriginSuggestions] = useState<PlaceSuggestion[]>([]);
  const [destSuggestions, setDestSuggestions] = useState<PlaceSuggestion[]>([]);

  const [distanceKm, setDistanceKm] = useState(1180);
  const [avgSpeedKmh, setAvgSpeedKmh] = useState(68);
  const [cargo, setCargo] = useState('Замороженная продукция');
  const [weightTons, setWeightTons] = useState(18);
  const [unloadingDate, setUnloadingDate] = useState('2026-12-18');
  const [unloadingTime, setUnloadingTime] = useState('18:00');

  // Расход топлива тягача и ХОУ
  const [fuelConsumptionPer100Km, setFuelConsumptionPer100Km] = useState(31);
  const [fuelPriceRub, setFuelPriceRub] = useState(66);
  const [thermoEnabled, setThermoEnabled] = useState(true);
  const [targetTempC, setTargetTempC] = useState(-18);
  const [thermoFuelLph, setThermoFuelLph] = useState(3.6);

  // ЗП водителя за сутки / смену (настраиваемая)
  const [driverRatePerShift, setDriverRatePerShift] = useState(5500);
  const [shiftHours, setShiftHours] = useState(24);

  // Платные дороги: автооценка через Яндекс Карты
  const [tollAutoEstimate, setTollAutoEstimate] = useState(true);
  const [tollRatePerKm, setTollRatePerKm] = useState(7.5);
  const [tollRoadRub, setTollRoadRub] = useState(0);
  const [estimatedTollKm, setEstimatedTollKm] = useState(0);
  const [routeSourceLabel, setRouteSourceLabel] = useState<string>('Ручной ввод / стартовые данные');

  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      searchRussiaSettlements(origin).then((items) => {
        if (active) setOriginSuggestions(items);
      });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [origin]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      searchRussiaSettlements(destination).then((items) => {
        if (active) setDestSuggestions(items);
      });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [destination]);

  const handleCalculateViaYandex = async () => {
    setRouteError(null);
    setCalculatingRoute(true);
    try {
      let startCoords = originCoords;
      let endCoords = destCoords;

      if (!startCoords) {
        const foundOrigin = await searchRussiaSettlements(origin);
        if (foundOrigin[0]) {
          startCoords = foundOrigin[0].coords;
          setOriginCoords(startCoords);
        }
      }

      if (!endCoords) {
        const foundDest = await searchRussiaSettlements(destination);
        if (foundDest[0]) {
          endCoords = foundDest[0].coords;
          setDestCoords(endCoords);
        }
      }

      if (!startCoords || !endCoords) {
        setRouteError('Укажите корректные населённые пункты РФ для расчёта.');
        return;
      }

      const estimate = await calculateRouteWithYandex({
        originCoords: startCoords,
        destinationCoords: endCoords,
        tollRatePerKm,
        avgSpeedKmh,
      });

      setDistanceKm(estimate.distanceKm);
      setEstimatedTollKm(estimate.tollKm);
      if (tollAutoEstimate) {
        setTollRoadRub(estimate.estimatedTollRub);
      }
      setRouteSourceLabel(
        estimate.source === 'yandex'
          ? 'Яндекс Карты (геокодер и маршрутизатор)'
          : 'Резервный расчёт по дорогам (OSRM)'
      );
    } catch {
      setRouteError('Не удалось получить километраж. Проверьте названия населённых пунктов.');
    } finally {
      setCalculatingRoute(false);
    }
  };

  // Расчёт по режиму труда и отдыха (РТО)
  const drivingHours = distanceKm / Math.max(20, avgSpeedKmh);
  const shortBreaksCount = Math.max(0, Math.ceil(drivingHours / 4.5) - 1);
  const shortBreaksHours = shortBreaksCount * 0.75;
  const dailyRestCount = drivingHours > 9 ? Math.floor((drivingHours - 0.01) / 9) : 0;
  const dailyRestHours = dailyRestCount * 11;

  const totalTripHoursRto = drivingHours + shortBreaksHours + dailyRestHours;
  const totalTripDaysRto = totalTripHoursRto / 24;
  const shiftsCount = Math.max(1, Math.ceil(totalTripHoursRto / Math.max(1, shiftHours)));

  const tractorFuelLiters = (distanceKm / 100) * fuelConsumptionPer100Km;
  const thermoFuelLiters = thermoEnabled ? totalTripHoursRto * thermoFuelLph : 0;
  const totalFuelLiters = tractorFuelLiters + thermoFuelLiters;
  const fuelCostRub = totalFuelLiters * fuelPriceRub;

  const driverSalaryRub = shiftsCount * driverRatePerShift;
  const activeTollRub = tollAutoEstimate
    ? Math.round(estimatedTollKm * tollRatePerKm)
    : tollRoadRub;

  const totalEstimateRub = Math.round(fuelCostRub + driverSalaryRub + activeTollRub);

  const handleSendToFleet = () => {
    onCreateTripFromCalc({
      origin,
      destination,
      cargo,
      weightTons,
      unloadingDate,
      unloadingTime,
      plannedUnloadAt: `${unloadingDate} ${unloadingTime}`.trim(),
      thermoEnabled,
      thermoMode: thermoEnabled ? (targetTempC <= 0 ? 'frozen' : 'chilled') : 'off',
      targetTempC,
      thermoFuelLph,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Расчёт маршрута и себестоимости</h1>
              <p className="text-xs text-slate-500">
                Населённые пункты РФ, километраж, время прохождения по РТО, смены водителя и ХОУ
              </p>
            </div>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">{routeSourceLabel}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="relative">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Откуда (город, посёлок, село в РФ)
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={origin}
                onChange={(e) => {
                  setOrigin(e.target.value);
                  setOriginCoords(null);
                }}
                placeholder="Например: Новокузнецк или пгт Шерегеш"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            {originSuggestions.length > 0 && originCoords === null && (
              <div className="mt-1 border border-slate-200 rounded-xl bg-white shadow-md max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                {originSuggestions.map((s, idx) => (
                  <button
                    key={`${s.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      setOrigin(s.label);
                      setOriginCoords(s.coords);
                      setOriginSuggestions([]);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-indigo-50 text-slate-700"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Куда (город, посёлок, село в РФ)
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setDestCoords(null);
                }}
                placeholder="Например: Омск или с. Коченево"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            {destSuggestions.length > 0 && destCoords === null && (
              <div className="mt-1 border border-slate-200 rounded-xl bg-white shadow-md max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                {destSuggestions.map((s, idx) => (
                  <button
                    key={`${s.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      setDestination(s.label);
                      setDestCoords(s.coords);
                      setDestSuggestions([]);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-indigo-50 text-slate-700"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50/60 border border-indigo-200/70 rounded-xl px-3.5 py-2.5">
          <div className="text-xs text-slate-700">
            Километраж: <strong>{distanceKm} км</strong>
            {estimatedTollKm > 0 && (
              <span className="text-indigo-700 ml-2">· платный участок ~{estimatedTollKm} км</span>
            )}
          </div>
          <button
            type="button"
            disabled={calculatingRoute}
            onClick={handleCalculateViaYandex}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{calculatingRoute ? 'Считаем...' : 'Рассчитать км через Яндекс Карты'}</span>
          </button>
        </div>

        {routeError && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {routeError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Расстояние (км)
            </label>
            <input
              type="number"
              min="1"
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Средняя скорость (км/ч)
            </label>
            <input
              type="number"
              min="20"
              max="110"
              value={avgSpeedKmh}
              onChange={(e) => setAvgSpeedKmh(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Вес груза (т)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={weightTons}
              onChange={(e) => setWeightTons(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-emerald-700" />
            <span>Зарплата водителя за сутки / смену</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Ставка за 1 смену / сутки (₽)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={driverRatePerShift}
                onChange={(e) => setDriverRatePerShift(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Длительность одной смены (ч)
              </label>
              <input
                type="number"
                min="8"
                max="48"
                value={shiftHours}
                onChange={(e) => setShiftHours(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Расход тягача (л / 100 км)
            </label>
            <input
              type="number"
              step="0.5"
              value={fuelConsumptionPer100Km}
              onChange={(e) => setFuelConsumptionPer100Km(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Цена дизеля (₽ / л)
            </label>
            <input
              type="number"
              step="0.5"
              value={fuelPriceRub}
              onChange={(e) => setFuelPriceRub(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200/80 space-y-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={thermoEnabled}
              onChange={(e) => setThermoEnabled(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Рефрижератор / работа ХОУ на маршруте</span>
          </label>

          {thermoEnabled && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Температура (°C)
                </label>
                <input
                  type="number"
                  value={targetTempC}
                  onChange={(e) => setTargetTempC(Number(e.target.value))}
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
                  value={thermoFuelLph}
                  onChange={(e) => setThermoFuelLph(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={tollAutoEstimate}
                onChange={(e) => setTollAutoEstimate(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Платная дорога — автооценка через Яндекс Карты</span>
            </label>
          </div>

          {tollAutoEstimate ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Тариф платного участка (₽ / км)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={tollRatePerKm}
                  onChange={(e) => setTollRatePerKm(Number(e.target.value))}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="text-xs text-slate-700 bg-white border border-amber-200 rounded-lg px-3 py-2">
                Платный участок: <strong>{estimatedTollKm} км</strong> →{' '}
                <strong>{activeTollRub.toLocaleString('ru-RU')} ₽</strong>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Платные дороги вручную (₽)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={tollRoadRub}
                onChange={(e) => setTollRoadRub(Number(e.target.value))}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Груз</label>
            <input
              type="text"
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Дата выгрузки
            </label>
            <input
              type="date"
              value={unloadingDate}
              onChange={(e) => setUnloadingDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Время выгрузки
            </label>
            <input
              type="time"
              value={unloadingTime}
              onChange={(e) => setUnloadingTime(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
            />
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-5">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <Route className="w-4 h-4" />
            <span>Итог расчёта и РТО</span>
          </div>

          <div className="text-lg font-bold text-slate-900">
            {origin} → {destination}
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-indigo-950 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-600" />
                <span>Время в пути по РТО</span>
              </span>
              <span className="text-base font-extrabold text-indigo-700">
                {totalTripHoursRto.toFixed(1)} ч ({totalTripDaysRto.toFixed(1)} сут)
              </span>
            </div>

            <div className="pt-1 border-t border-indigo-200/60 space-y-1 text-[11px] text-slate-700">
              <div className="flex justify-between">
                <span>Чистое время за рулём ({avgSpeedKmh} км/ч)</span>
                <span className="font-semibold">{drivingHours.toFixed(1)} ч</span>
              </div>
              <div className="flex justify-between">
                <span>Паузы по 45 мин (каждые 4,5 ч)</span>
                <span className="font-semibold">
                  {shortBreaksCount} шт. ({shortBreaksHours.toFixed(2)} ч)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Суточный отдых по 11 ч</span>
                <span className="font-semibold">
                  {dailyRestCount} раз ({dailyRestHours} ч)
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Смен / суток водителя</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{shiftsCount} смен</div>
              <div className="text-[11px] text-slate-400">по {shiftHours} ч на смену</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Fuel className="w-3.5 h-3.5" /> Всего топлива
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {Math.round(totalFuelLiters)} л
              </div>
              {thermoEnabled && (
                <div className="text-[11px] text-sky-700 flex items-center gap-1">
                  <ThermometerSnowflake className="w-3 h-3" /> ХОУ: {Math.round(thermoFuelLiters)} л
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Дизель (тягач + ХОУ)</span>
              <span className="font-semibold text-slate-800">
                {Math.round(fuelCostRub).toLocaleString('ru-RU')} ₽
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                ЗП водителя ({shiftsCount} смен × {driverRatePerShift.toLocaleString('ru-RU')} ₽)
              </span>
              <span className="font-semibold text-slate-800">
                {driverSalaryRub.toLocaleString('ru-RU')} ₽
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                Платные дороги ({tollAutoEstimate ? `авто · ${estimatedTollKm} км` : 'ручной ввод'})
              </span>
              <span className="font-semibold text-slate-800">
                {activeTollRub.toLocaleString('ru-RU')} ₽
              </span>
            </div>
            <div className="flex justify-between items-baseline pt-3 border-t border-slate-200 text-sm">
              <span className="font-bold text-slate-900">Итого расходов на рейс</span>
              <span className="text-xl font-extrabold text-indigo-700">
                {totalEstimateRub.toLocaleString('ru-RU')} ₽
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSendToFleet}
          className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-xs"
        >
          <span>Передать в назначение рейса</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
