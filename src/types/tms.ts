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