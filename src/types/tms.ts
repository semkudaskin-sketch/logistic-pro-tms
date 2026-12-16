export type TruckStatus = 'in_transit' | 'loading' | 'delayed' | 'idle';

export type ThermoMode = 'frozen' | 'chilled' | 'heated' | 'warm' | 'off';

export interface TripRecord {
  id: string;
  cargo: string;
  weightTons: number;
  origin: string;
  destination: string;
  loadingDate?: string;
  loadingTime?: string;
  plannedUnloadAt: string;
  etaAt: string;
  status: 'active' | 'completed';
  thermoEnabled?: boolean;
  thermoMode?: ThermoMode;
  targetTempC?: number;
  thermoFuelLph?: number;
  progressPercent?: number;
}

export interface TruckUnit {
  id: string;
  tractorPlate: string;
  trailerPlate: string;
  bodyType: 'Рефрижератор' | 'Тентованный полуприцеп' | string;
  model: string;
  driverName: string;
  driverPhone: string;
  status: TruckStatus;
  origin: string;
  destination: string;
  plannedUnloadAt: string;
  progressPercent: number;
  speedKmh: number;
  coords: [number, number];
  wialonTrackerId: string;
  thermoEnabled: boolean;
  thermoMode: ThermoMode;
  targetTempC?: number;
  thermoFuelLph?: number;
  thermoStatusText?: string;
  trips: TripRecord[];
}

export interface DispatchEvent {
  id: string;
  time: string;
  text: string;
  type: 'info' | 'success' | 'warning' | 'danger';
}
