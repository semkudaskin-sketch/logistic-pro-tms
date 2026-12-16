export type TruckStatus = 'in_transit' | 'loading' | 'idle' | 'delayed';

export type ThermoMode = 'frozen' | 'chilled' | 'warm' | 'off';

export interface TripRecord {
  id: string;
  cargo: string;
  weightTons: number;
  origin: string;
  destination: string;
  plannedUnloadAt: string;
  etaAt: string;
  status: 'active' | 'completed' | 'planned';
  thermoEnabled: boolean;
  thermoMode: ThermoMode;
  targetTempC?: number;
  thermoFuelLph?: number;
  progressPercent?: number;
}

export interface TruckUnit {
  id: string;
  tractorPlate: string;
  trailerPlate: string;
  bodyType: 'Рефрижератор' | 'Тентованный полуприцеп';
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
  type: 'success' | 'warning' | 'info' | 'danger';
}

export interface RouteCalcInput {
  origin: string;
  destination: string;
  fuelConsumptionPer100Km: number;
  fuelPricePerLiter: number;
  avgSpeedKmh: number;
  driversCount: 1 | 2;
  dailyDrivingHours: number;
  includeTolls: boolean;
  tollMode: 'auto' | 'manual';
  manualTollRub: number;
  thermoEnabled: boolean;
  targetTempC: number;
  thermoFuelLph: number;
  departureIso: string;
}

export interface RouteCalcResult {
  distanceKm: number;
  drivingHours: number;
  restAndStopHours: number;
  totalHours: number;
  daysEstimate: number;
  tractorFuelLiters: number;
  thermoFuelLiters: number;
  totalFuelLiters: number;
  fuelCostRub: number;
  tollCostRub: number;
  totalCostRub: number;
  etaIso: string;
  routeCoords: [number, number][];
  sourceNote: string;
}