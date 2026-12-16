import React, { useState } from 'react';
import {
  Calculator,
  Route,
  Clock,
  Fuel,
  Wallet,
  CalendarCheck,
  ThermometerSnowflake,
  ArrowRight,
} from 'lucide-react';
import { RouteCalcInput, RouteCalcResult, ThermoMode } from '../types/tms';
import { buildRouteGeometry, geocodeCity, KNOWN_CITIES } from '../services/wialonService';
import { FleetMap } from './FleetMap';
import { NewTripDraft } from './FleetView';

interface RouteCalculatorViewProps {
  onCreateTripFromCalc: (draft: Partial<NewTripDraft>) => void;
}

const CITY_CHIPS = [
  'Новокузнецк',
  'Новосибирск',
  'Омск',
  'Москва',
  'Екатеринбург',
  'Казань',
  'Мурманск',
  'Владивосток',
];

function suggestThermoFuelLph(tempC: number): number {
  if (tempC <= -18) return 3.9;
  if (tempC < 0) return 3.2;
  if (tempC <= 6) return 2.5;
  return 2.0;
}

function resolveThermoMode(tempC: number): ThermoMode {
  if (tempC < 0) return 'frozen';
  if (tempC <= 7) return 'chilled';
  return 'warm';
}

function formatDateTimeRu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RouteCalculatorView: React.FC<RouteCalculatorViewProps> = ({
  onCreateTripFromCalc,
}) => {
  const nowLocalInput = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);

  const [input, setInput] = useState<RouteCalcInput>({
    origin: 'Новокузнецк',
    destination: 'Омск',
    fuelConsumptionPer100Km: 33,
    fuelPricePerLiter: 68,
    avgSpeedKmh: 65,
    driversCount: 1,
    dailyDrivingHours: 9,
    includeTolls: true,
    tollMode: 'auto',
    manualTollRub: 6500,
    thermoEnabled: true,
    targetTempC: -18,
    thermoFuelLph: suggestThermoFuelLph(-18),
    departureIso: nowLocalInput,
  });

  const [result, setResult] = useState<RouteCalcResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTempChange = (tempVal: number) => {
    setInput((prev) => ({
      ...prev,
      targetTempC: tempVal,
      thermoFuelLph: suggestThermoFuelLph(tempVal),
    }));
  };

  const handleDriversSwitch = (count: 1 | 2) => {
    setInput((prev) => ({
      ...prev,
      driversCount: count,
      dailyDrivingHours: count === 2 ? 16 : 9,
    }));
  };

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const startCoords = await geocodeCity(input.origin);
      const endCoords = await geocodeCity(input.destination);

      if (!startCoords || !endCoords) {
        setErrorMsg('Не удалось определить координаты одного из городов. Проверьте название или выберите из подсказок.');
        setLoading(false);
        return;
      }

      const geom = await buildRouteGeometry(startCoords, endCoords);
      const distanceKm = geom.distanceKm;

      const safeSpeed = Math.max(25, input.avgSpeedKmh || 65);
      const drivingHours = Number((distanceKm / safeSpeed).toFixed(1));

      const dailyCap = Math.max(4, input.dailyDrivingHours || (input.driversCount === 2 ? 16 : 9));
      const drivingDaysNeeded = Math.max(1, Math.ceil(drivingHours / dailyCap));
      const restAndStopHours =
        input.driversCount === 1
          ? Number(((drivingDaysNeeded - 1) * 15 + Math.max(1, drivingHours / 4.5)).toFixed(1))
          : Number(((drivingDaysNeeded - 1) * 8 + Math.max(1, drivingHours / 6)).toFixed(1));

      const totalHours = Number((drivingHours + restAndStopHours).toFixed(1));
      const daysEstimate = Number((totalHours / 24).toFixed(1));

      const tractorFuelLiters = Math.round((distanceKm * input.fuelConsumptionPer100Km) / 100);
      const thermoFuelLiters = input.thermoEnabled
        ? Math.round(totalHours * input.thermoFuelLph)
        : 0;
      const totalFuelLiters = tractorFuelLiters + thermoFuelLiters;
      const fuelCostRub = Math.round(totalFuelLiters * input.fuelPricePerLiter);

      const estimatedAutoTolls = Math.round(distanceKm * 4.2);
      const tollCostRub = !input.includeTolls
        ? 0
        : input.tollMode === 'manual'
        ? Math.max(0, Math.round(input.manualTollRub))
        : estimatedAutoTolls;

      const totalCostRub = fuelCostRub + tollCostRub;

      const depMs = new Date(input.departureIso).getTime() || Date.now();
      const etaIso = new Date(depMs + totalHours * 3600 * 1000).toISOString();

      setResult({
        distanceKm,
        drivingHours,
        restAndStopHours,
        totalHours,
        daysEstimate,
        tractorFuelLiters,
        thermoFuelLiters,
        totalFuelLiters,
        fuelCostRub,
        tollCostRub,
        totalCostRub,
        etaIso,
        routeCoords: geom.coords,
        sourceNote: geom.isFallback
          ? 'Расчёт по координатам с коэффициентом кривизны дорог 1.25 (резервный режим)'
          : 'Маршрут построен по дорогам OpenStreetMap / OSRM',
      });
    } catch {
      setErrorMsg('Ошибка при расчёте маршрута. Попробуйте повторить.');
    } finally {
      setLoading(false);
    }
  };

  const handleTransferToTrip = () => {
    const formattedUnload = result ? formatDateTimeRu(result.etaIso) : '2026-12-18 18:00';
    onCreateTripFromCalc({
      origin: input.origin,
      destination: input.destination,
      plannedUnloadAt: formattedUnload,
      thermoEnabled: input.thermoEnabled,
      thermoMode: input.thermoEnabled ? resolveThermoMode(input.targetTempC) : 'off',
      targetTempC: input.targetTempC,
      thermoFuelLph: input.thermoFuelLph,
    });
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCalculate} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Калькулятор рейса и себестоимости</h1>
              <p className="text-xs text-slate-500">
                Пробег, время с учётом РТО, топливо тягача и рефрижератора, платные трассы
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Откуда</label>
            <input
              type="text"
              required
              list="cities-list"
              value={input.origin}
              onChange={(e) => setInput({ ...input, origin: e.target.value })}
              placeholder="Например: Новокузнецк"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {CITY_CHIPS.slice(0, 4).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setInput({ ...input, origin: c })}
                  className="px-2 py-0.5 text-[11px] rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Куда</label>
            <input
              type="text"
              required
              list="cities-list"
              value={input.destination}
              onChange={(e) => setInput({ ...input, destination: e.target.value })}
              placeholder="Например: Омск"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {CITY_CHIPS.slice(4).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setInput({ ...input, destination: c })}
                  className="px-2 py-0.5 text-[11px] rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <datalist id="cities-list">
          {Object.keys(KNOWN_CITIES).map((city) => (
            <option key={city} value={city.charAt(0).toUpperCase() + city.slice(1)} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Расход тягача (л / 100 км)
            </label>
            <input
              type="number"
              step="0.5"
              min="15"
              max="65"
              value={input.fuelConsumptionPer100Km}
              onChange={(e) =>
                setInput({ ...input, fuelConsumptionPer100Km: Number(e.target.value) })
              }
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
              min="30"
              max="150"
              value={input.fuelPricePerLiter}
              onChange={(e) => setInput({ ...input, fuelPricePerLiter: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Средняя скорость (км/ч)
            </label>
            <input
              type="number"
              min="30"
              max="100"
              value={input.avgSpeedKmh}
              onChange={(e) => setInput({ ...input, avgSpeedKmh: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Дата выезда</label>
            <input
              type="datetime-local"
              value={input.departureIso}
              onChange={(e) => setInput({ ...input, departureIso: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="text-xs font-bold text-slate-800">Режим труда и отдыха (РТО)</div>
            <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5 text-xs w-full">
              <button
                type="button"
                onClick={() => handleDriversSwitch(1)}
                className={`flex-1 py-1.5 rounded-lg font-semibold ${
                  input.driversCount === 1 ? 'bg-indigo-600 text-white' : 'text-slate-600'
                }`}
              >
                1 водитель
              </button>
              <button
                type="button"
                onClick={() => handleDriversSwitch(2)}
                className={`flex-1 py-1.5 rounded-lg font-semibold ${
                  input.driversCount === 2 ? 'bg-indigo-600 text-white' : 'text-slate-600'
                }`}
              >
                2 водителя (экипаж)
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                Вождение в сутки (ч, норма 1 вод.: ~9 ч / 600–650 км)
              </label>
              <input
                type="number"
                min="4"
                max="22"
                value={input.dailyDrivingHours}
                onChange={(e) =>
                  setInput({ ...input, dailyDrivingHours: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Платные дороги</span>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={input.includeTolls}
                  onChange={(e) => setInput({ ...input, includeTolls: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Учитывать</span>
              </label>
            </div>

            {input.includeTolls && (
              <>
                <div className="inline-flex rounded-xl bg-white border border-slate-200 p-0.5 text-xs w-full">
                  <button
                    type="button"
                    onClick={() => setInput({ ...input, tollMode: 'auto' })}
                    className={`flex-1 py-1.5 rounded-lg font-semibold ${
                      input.tollMode === 'auto' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    Авто-оценка
                  </button>
                  <button
                    type="button"
                    onClick={() => setInput({ ...input, tollMode: 'manual' })}
                    className={`flex-1 py-1.5 rounded-lg font-semibold ${
                      input.tollMode === 'manual' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    Вручную (₽)
                  </button>
                </div>

                {input.tollMode === 'manual' ? (
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={input.manualTollRub}
                    onChange={(e) => setInput({ ...input, manualTollRub: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                ) : (
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Ориентировочная оценка по пробегу. Точные тарифы зависят от трассы, класса ТС и транспондера.
                  </p>
                )}
              </>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={input.thermoEnabled}
                onChange={(e) => setInput({ ...input, thermoEnabled: e.target.checked })}
                className="rounded border-slate-300 text-indigo-600"
              />
              <ThermometerSnowflake className="w-4 h-4 text-sky-600" />
              <span>Едет в температурном режиме</span>
            </label>

            {input.thermoEnabled && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Температура (°C)
                  </label>
                  <input
                    type="number"
                    min="-25"
                    max="20"
                    value={input.targetTempC}
                    onChange={(e) => handleTempChange(Number(e.target.value))}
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
                    value={input.thermoFuelLph}
                    onChange={(e) =>
                      setInput({ ...input, thermoFuelLph: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 shadow-xs transition"
          >
            <Route className="w-4 h-4" />
            <span>{loading ? 'Строим маршрут...' : 'Рассчитать маршрут'}</span>
          </button>

          {result && (
            <button
              type="button"
              onClick={handleTransferToTrip}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center gap-2 transition"
            >
              <span>Создать рейс из расчёта</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>

      {result && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                <Route className="w-4 h-4 text-indigo-600" />
                <span>Расстояние</span>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5">
                {result.distanceKm.toLocaleString('ru-RU')} км
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{result.sourceNote}</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-600" />
                <span>Время в пути и РТО</span>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5">
                ~{result.daysEstimate} сут.
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {result.drivingHours} ч за рулём + {result.restAndStopHours} ч отдых ({result.totalHours} ч всего)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                <Fuel className="w-4 h-4 text-indigo-600" />
                <span>Расход топлива</span>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5">
                {result.totalFuelLiters.toLocaleString('ru-RU')} л
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Тягач: {result.tractorFuelLiters} л
                {input.thermoEnabled ? ` + ХОУ: ${result.thermoFuelLiters} л` : ''}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-indigo-600" />
                <span>Затраты (топливо + платка)</span>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5">
                {result.totalCostRub.toLocaleString('ru-RU')} ₽
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Топливо: {result.fuelCostRub.toLocaleString('ru-RU')} ₽ · Платные:{' '}
                {result.tollCostRub.toLocaleString('ru-RU')} ₽
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-indigo-600" />
                <span>Прибытие (ориентир)</span>
              </div>
              <div className="text-base font-bold text-slate-900 mt-2">
                {formatDateTimeRu(result.etaIso)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {input.origin} → {input.destination}
              </div>
            </div>
          </div>

          <FleetMap trucks={[]} routeCoords={result.routeCoords} heightClass="h-[360px]" />
        </>
      )}
    </div>
  );
};