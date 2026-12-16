import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { TruckStatus, TruckUnit } from '../types/tms';

interface FleetMapProps {
  trucks: TruckUnit[];
  selectedTruckId?: string | null;
  onSelectTruck?: (truckId: string) => void;
  routeCoords?: [number, number][];
  heightClass?: string;
}

const STATUS_COLOR: Record<TruckStatus, string> = {
  in_transit: '#16a34a',
  loading: '#d97706',
  delayed: '#dc2626',
  idle: '#64748b',
};

const STATUS_LABEL: Record<TruckStatus, string> = {
  in_transit: 'В пути',
  loading: 'Погрузка',
  delayed: 'Опоздание / задержка',
  idle: 'Свободен',
};

function createTruckIcon(status: TruckStatus, isSelected: boolean): L.DivIcon {
  const bg = STATUS_COLOR[status];
  const scale = isSelected
    ? 'transform: scale(1.15); box-shadow: 0 0 0 3px rgba(79,70,229,0.35);'
    : '';
  return L.divIcon({
    className: 'custom-truck-marker',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `
      <div style="width:34px;height:34px;border-radius:10px;background:${bg};border:2px solid #ffffff;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 3px 8px rgba(15,23,42,0.25);${scale}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
          <path d="M15 18H9"/>
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/>
          <circle cx="17" cy="18" r="2"/>
          <circle cx="7" cy="18" r="2"/>
        </svg>
      </div>
    `,
  });
}

export const FleetMap: React.FC<FleetMapProps> = ({
  trucks,
  selectedTruckId,
  onSelectTruck,
  routeCoords,
  heightClass = 'h-[420px]',
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [56.5, 62.0],
      zoom: 4,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    trucks.forEach((truck) => {
      const marker = L.marker(truck.coords, {
        icon: createTruckIcon(truck.status, truck.id === selectedTruckId),
      });

      const thermoLine = truck.thermoEnabled
        ? `<div style="margin-top:4px;font-size:12px;color:#0369a1;"><strong>Режим:</strong> ${truck.targetTempC} °C (${truck.thermoStatusText || 'ХОУ'})</div>`
        : '';

      marker.bindPopup(`
        <div style="min-width:190px;font-family:system-ui,sans-serif;">
          <div style="font-weight:700;font-size:14px;color:#0f172a;">${truck.tractorPlate} <span style="font-weight:400;color:#64748b;">/ ${truck.trailerPlate}</span></div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">${truck.model}</div>
          <div style="font-size:12px;margin-top:6px;"><strong>Водитель:</strong> ${truck.driverName}</div>
          <div style="font-size:12px;"><strong>Скорость:</strong> ${truck.speedKmh} км/ч</div>
          <div style="font-size:12px;"><strong>Статус:</strong> ${STATUS_LABEL[truck.status]}</div>
          ${thermoLine}
        </div>
      `);

      marker.on('click', () => {
        if (onSelectTruck) onSelectTruck(truck.id);
      });

      marker.addTo(layer);
    });

    if (selectedTruckId) {
      const active = trucks.find((t) => t.id === selectedTruckId);
      if (active) {
        map.panTo(active.coords, { animate: true });
      }
    }
  }, [trucks, selectedTruckId, onSelectTruck]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }

    if (routeCoords && routeCoords.length > 1) {
      const polyline = L.polyline(routeCoords, {
        color: '#4f46e5',
        weight: 4,
        opacity: 0.85,
      }).addTo(map);
      routeLayerRef.current = polyline;
      map.fitBounds(polyline.getBounds(), { padding: [32, 32] });
    }
  }, [routeCoords]);

  return (
    <div
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative z-0`}
    >
      <div ref={mapContainerRef} className="w-full h-full" />
    </div>
  );
};