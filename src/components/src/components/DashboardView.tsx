import React from 'react';
import { Truck, Calculator, AlertTriangle, CheckCircle2, Clock, Radio } from 'lucide-react';
import { DispatchEvent, TruckUnit } from '../types/tms';

interface DashboardViewProps {
  trucks: TruckUnit[];
  events: DispatchEvent[];
  userName: string;
  onNavigateFleet: () => void;
  onNavigateCalculator: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  trucks,
  events,
  userName,
  onNavigateFleet,
  onNavigateCalculator,
}) => {
  const totalCount = trucks.length;
  const activeTripsCount = trucks.filter((t) => t.status === 'in_transit' || t.status === 'loading').length;
  const idleCount = trucks.filter((t) => t.status === 'idle').length;
  const attentionCount = trucks.filter((t) => t.status === 'delayed').length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 mb-1">
              Сводка смены на сегодня
            </p>
            <h1 className="text-2xl font-bold text-slate-900">Добрый день, {userName}</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Оперативный контроль тягачей, полуприцепов и рефрижераторов на магистралях РФ.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium self-start">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>Телеметрия активна (mock / Wialon ready)</span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
            <div className="text-xs text-slate-500 font-medium">Всего машин в парке</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</div>
          </div>
          <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-4">
            <div className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>В рейсе / погрузке</span>
            </div>
            <div className="text-2xl font-bold text-emerald-800 mt-1">{activeTripsCount}</div>
          </div>
          <div className="bg-slate-100/80 border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-600 font-medium flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Свободны</span>
            </div>
            <div className="text-2xl font-bold text-slate-800 mt-1">{idleCount}</div>
          </div>
          <div className="bg-red-50/70 border border-red-200 rounded-xl p-4">
            <div className="text-xs text-red-700 font-medium flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Требуют внимания</span>
            </div>
            <div className="text-2xl font-bold text-red-800 mt-1">{attentionCount}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <button
          type="button"
          onClick={onNavigateFleet}
          className="group text-left bg-white hover:bg-indigo-50/40 border-2 border-slate-200 hover:border-indigo-500 rounded-2xl p-6 shadow-sm transition flex flex-col justify-between min-h-[176px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition">
              <Truck className="w-6 h-6" />
            </div>
            <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
              Активных рейсов: {activeTripsCount}
            </span>
          </div>
          <div className="mt-5">
            <div className="text-xl font-bold text-slate-900 group-hover:text-indigo-700 transition">
              Машины в работе
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Карта РФ, статусы фур, температура рефрижераторов, история и назначение рейсов.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onNavigateCalculator}
          className="group text-left bg-white hover:bg-slate-50 border-2 border-slate-200 hover:border-slate-800 rounded-2xl p-6 shadow-sm transition flex flex-col justify-between min-h-[176px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition">
              <Calculator className="w-6 h-6" />
            </div>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
              РТО · ХОУ · Платные трассы
            </span>
          </div>
          <div className="mt-5">
            <div className="text-xl font-bold text-slate-900 group-hover:text-slate-700 transition">
              Расчёт маршрута
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Пробег, время в пути с учётом тахографа, расход топлива тягача и рефрижератора, смета.
            </p>
          </div>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-base font-bold text-slate-900">Последние события диспетчерской</h2>
          <span className="text-xs text-slate-400">Сегодня</span>
        </div>
        <div className="divide-y divide-slate-100">
          {events.map((ev) => {
            const dotColor =
              ev.type === 'success'
                ? 'bg-emerald-500'
                : ev.type === 'warning'
                ? 'bg-amber-500'
                : ev.type === 'danger'
                ? 'bg-red-500'
                : 'bg-indigo-500';
            return (
              <div key={ev.id} className="py-2.5 flex items-start gap-3 text-sm">
                <span className={`w-2 h-2 rounded-full mt-2 shrink-0 ${dotColor}`} />
                <span className="text-xs font-mono text-slate-400 mt-0.5 shrink-0">{ev.time}</span>
                <p className="text-slate-700">{ev.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};