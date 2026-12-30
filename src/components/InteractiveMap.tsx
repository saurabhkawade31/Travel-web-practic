import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import MovingCarMarker from './MovingCarMarker';

const createCustomIcon = (color: string, label: string) => {
  return new L.DivIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div style="
        background-color: ${color};
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 3px solid white;
        box-shadow: 0 4px 10px rgba(0,0,0,0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <span style="transform: rotate(45deg); color: white; font-weight: bold; font-size: 13px; font-family: sans-serif;">
          ${label}
        </span>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

const startIcon = createCustomIcon('#16a34a', 'A');
const endIcon = createCustomIcon('#dc2626', 'B');
const waypointIcon = (index: number) => createCustomIcon('#2563eb', String(index));

// Ambient fleet routes shown on map when no route is selected yet
const AMBIENT_ROUTES: L.LatLngExpression[][] = [
  [[20.2564, 75.1376], [19.8762, 75.3433]], // Kannad <-> Chhatrapati Sambhajinagar
  [[22.0869, 79.5435], [21.1458, 79.0882]], // Seoni <-> Nagpur
  [[22.0869, 79.5435], [23.1815, 79.9864]], // Seoni <-> Jabalpur
  [[19.0760, 72.8777], [18.5204, 73.8567]], // Mumbai <-> Pune
];

const routeCache = new Map<string, L.LatLngExpression[]>();

interface LocationData {
  lat: number;
  lng: number;
  displayName: string;
}

interface InteractiveMapProps {
  fromLocation: LocationData | null;
  toLocation: LocationData | null;
  destinations?: (LocationData | null)[];
  isSheetExpanded?: boolean;
  compact?: boolean;
}

function MapUpdater({
  from,
  to,
  destinations,
  isSheetExpanded,
  compact,
}: {
  from: LocationData | null;
  to: LocationData | null;
  destinations: (LocationData | null)[];
  isSheetExpanded?: boolean;
  compact?: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    const points: L.LatLngExpression[] = [];
    if (from) points.push([from.lat, from.lng]);
    destinations.forEach((d) => {
      if (d) points.push([d.lat, d.lng]);
    });
    if (to) points.push([to.lat, to.lng]);

    if (points.length === 1) {
      map.flyTo(points[0], 11, { animate: true, duration: 0.4 });
    } else if (points.length > 1) {
      const bounds = L.latLngBounds(points);
      if (compact) {
        map.fitBounds(bounds, {
          padding: [36, 36],
          maxZoom: 12,
          animate: true,
          duration: 0.4,
        });
      } else {
        const bottomPadding = isSheetExpanded ? 80 : 40;
        map.fitBounds(bounds, {
          paddingTopLeft: [40, 80],
          paddingBottomRight: [40, bottomPadding],
          maxZoom: 12,
          animate: true,
          duration: 0.4,
        });
      }
    } else {
      // Focus cleanly on Central/Western India fleet region
      map.setView([20.9, 76.8], compact ? 6 : 6);
    }
  }, [from, to, destinations, map, isSheetExpanded, compact]);

  return null;
}

export default function InteractiveMap({
  fromLocation,
  toLocation,
  destinations = [],
  isSheetExpanded = false,
  compact = false,
}: InteractiveMapProps) {
  const [routePath, setRoutePath] = useState<L.LatLngExpression[]>([]);

  const points = useMemo(() => {
    const pts: L.LatLngExpression[] = [];
    if (fromLocation) pts.push([fromLocation.lat, fromLocation.lng]);
    destinations.forEach((d) => {
      if (d) pts.push([d.lat, d.lng]);
    });
    if (toLocation) pts.push([toLocation.lat, toLocation.lng]);
    return pts;
  }, [fromLocation?.lat, fromLocation?.lng, toLocation?.lat, toLocation?.lng, JSON.stringify(destinations)]);

  useEffect(() => {
    if (points.length < 2) {
      setRoutePath([]);
      return;
    }

    // Show straight-line route & moving car immediately (0ms) while road route loads
    const coordsKey = points.map((p) => `${(p as number[])[1].toFixed(4)},${(p as number[])[0].toFixed(4)}`).join(';');
    const cached = routeCache.get(coordsKey);
    if (cached) {
      setRoutePath(cached);
      return;
    }

    setRoutePath(points);

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const coords = points.map((p) => `${(p as number[])[1]},${(p as number[])[0]}`).join(';');
        const res = await fetch(
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=simplified&geometries=geojson`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.routes && data.routes[0]) {
          const routeCoords = data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]);
          routeCache.set(coordsKey, routeCoords);
          setRoutePath(routeCoords);
        }
      } catch {
        // Keep immediate straight-line path on timeout/abort
      }
    }, 150);

    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [points]);

  // Fast, bright Carto Voyager vector-styled raster tiles
  const tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

  return (
    <div className="h-full w-full z-0">
      <MapContainer
        center={[20.9, 76.8]}
        zoom={6}
        style={{ height: '100%', width: '100%' }}
        attributionControl={false}
        zoomControl={compact}
      >
        <TileLayer url={tileUrl} />

        {/* Ambient Moving Fleet Cars when user hasn't picked a 2-point route yet */}
        {points.length < 2 &&
          AMBIENT_ROUTES.map((ambRoute, idx) => (
            <React.Fragment key={`ambient-${idx}`}>
              <Polyline
                positions={ambRoute}
                color="#3b82f6"
                weight={2.5}
                dashArray="6, 8"
                opacity={0.45}
              />
              <MovingCarMarker routePath={ambRoute} durationMs={9000 + idx * 1500} />
            </React.Fragment>
          ))}

        {fromLocation && (
          <Marker position={[fromLocation.lat, fromLocation.lng]} icon={startIcon}>
            <Popup>Pickup: {fromLocation.displayName}</Popup>
          </Marker>
        )}

        {destinations.map(
          (d, i) =>
            d && (
              <Marker key={`dest-${d.lat}-${d.lng}-${i}`} position={[d.lat, d.lng]} icon={waypointIcon(i + 1)}>
                <Popup>
                  Stop {i + 1}: {d.displayName}
                </Popup>
              </Marker>
            )
        )}

        {toLocation && (
          <Marker position={[toLocation.lat, toLocation.lng]} icon={endIcon}>
            <Popup>Dropoff: {toLocation.displayName}</Popup>
          </Marker>
        )}

        {routePath.length > 1 && (
          <>
            <Polyline positions={routePath} color="#2563eb" weight={5} opacity={0.3} />
            <Polyline
              positions={routePath}
              color="#2563eb"
              weight={4}
              opacity={0.9}
              className="animated-route-path"
            />
            <MovingCarMarker routePath={routePath} />
          </>
        )}

        <MapUpdater
          from={fromLocation}
          to={toLocation}
          destinations={destinations}
          isSheetExpanded={isSheetExpanded}
          compact={compact}
        />
      </MapContainer>
    </div>
  );
}
