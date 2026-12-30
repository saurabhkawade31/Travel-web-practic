import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Tooltip, useMap, Polyline, ZoomControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import MovingCarMarker from './MovingCarMarker';

export interface RouteOption {
  index: number;
  distanceKm: number;
  durationMin: number;
  coordinates: L.LatLngExpression[];
}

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

const routeCache = new Map<string, RouteOption[]>();

// Decode Valhalla precision-6 encoded polyline into [lat, lng] coordinates
function decodePolyline6(encoded: string): L.LatLngExpression[] {
  const coords: L.LatLngExpression[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push([lat / 1e6, lng / 1e6]);
  }
  return coords;
}

function parseValhallaTrip(trip: any): Omit<RouteOption, 'index'> | null {
  if (!trip || !Array.isArray(trip.legs) || trip.legs.length === 0) return null;
  const coordinates: L.LatLngExpression[] = [];
  for (const leg of trip.legs) {
    if (leg.shape) {
      coordinates.push(...decodePolyline6(leg.shape));
    }
  }
  if (coordinates.length < 2) return null;
  const distKm = parseFloat(Number(trip.summary?.length || 0).toFixed(2));
  const durMin = Math.max(1, Math.round(Number(trip.summary?.time || 0) / 60));
  return { distanceKm: distKm, durationMin: durMin, coordinates };
}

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
  selectedRouteIndex?: number;
  onSelectRoute?: (index: number) => void;
  onRoutesLoaded?: (routes: RouteOption[], shortestIndex: number) => void;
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
  const lastKeyRef = React.useRef<string>('');

  const pointsKey = [
    from ? `${from.lat.toFixed(4)},${from.lng.toFixed(4)}` : '',
    ...destinations.map((d) => (d ? `${d.lat.toFixed(4)},${d.lng.toFixed(4)}` : '')),
    to ? `${to.lat.toFixed(4)},${to.lng.toFixed(4)}` : '',
  ]
    .filter(Boolean)
    .join('|');

  useEffect(() => {
    if (lastKeyRef.current === pointsKey) return;
    lastKeyRef.current = pointsKey;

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
        map.fitBounds(bounds, {
          paddingTopLeft: [90, 90],
          paddingBottomRight: [90, 90],
          maxZoom: 11,
          animate: true,
          duration: 0.4,
        });
      }
    } else {
      map.setView([20.9, 76.8], 6);
    }
  }, [pointsKey, map, isSheetExpanded, compact]);

  return null;
}

export default function InteractiveMap({
  fromLocation,
  toLocation,
  destinations = [],
  isSheetExpanded = false,
  compact = false,
  selectedRouteIndex = 0,
  onSelectRoute,
  onRoutesLoaded,
}: InteractiveMapProps) {
  const [routes, setRoutes] = useState<RouteOption[]>([]);

  const points = useMemo(() => {
    const pts: L.LatLngExpression[] = [];
    if (fromLocation) pts.push([fromLocation.lat, fromLocation.lng]);
    destinations.forEach((d) => {
      if (d) pts.push([d.lat, d.lng]);
    });
    if (toLocation) pts.push([toLocation.lat, toLocation.lng]);
    return pts;
  }, [fromLocation?.lat, fromLocation?.lng, toLocation?.lat, toLocation?.lng, JSON.stringify(destinations)]);

  const findShortestIndex = (list: RouteOption[]) => {
    if (list.length === 0) return 0;
    let bestIdx = 0;
    for (let i = 1; i < list.length; i++) {
      if (list[i].distanceKm < list[bestIdx].distanceKm) {
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  useEffect(() => {
    if (points.length < 2) {
      setRoutes([]);
      onRoutesLoaded?.([], 0);
      return;
    }

    const coordsKey = points.map((p) => `${(p as number[])[1].toFixed(4)},${(p as number[])[0].toFixed(4)}`).join(';');
    const cached = routeCache.get(coordsKey);
    if (cached && cached.length > 0) {
      const shortest = findShortestIndex(cached);
      setRoutes(cached);
      onRoutesLoaded?.(cached, shortest);
      return;
    }

    // Immediate straight-line preview while OSRM loads alternative road routes
    const fallbackDist = points.slice(0, -1).reduce((sum, p, i) => {
      return sum + (L.latLng(p).distanceTo(L.latLng(points[i + 1])) / 1000) * 1.3;
    }, 0);
    const immediateRoute: RouteOption[] = [
      {
        index: 0,
        distanceKm: parseFloat(fallbackDist.toFixed(2)),
        durationMin: Math.round((fallbackDist / 50) * 60),
        coordinates: points,
      },
    ];
    setRoutes(immediateRoute);
    onRoutesLoaded?.(immediateRoute, 0);

    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const osrmCoords = points.map((p) => `${(p as number[])[1]},${(p as number[])[0]}`).join(';');
        const valhallaLocs = points.map((p) => ({ lat: (p as number[])[0], lon: (p as number[])[1] }));

        // Query official OSRM (exact full road geometry + alternatives) & Valhalla (shortest road distance) in parallel
        const osrmPrimaryPromise = fetch(
          `https://router.project-osrm.org/route/v1/driving/${osrmCoords}?overview=full&geometries=geojson&alternatives=${points.length === 2 ? '3' : 'false'}`,
          { signal: controller.signal }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);

        const osrmBackupPromise = fetch(
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${osrmCoords}?overview=full&geometries=geojson&alternatives=${points.length === 2 ? 'true' : 'false'}`,
          { signal: controller.signal }
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);

        const valhallaPromise = fetch('https://valhalla1.openstreetmap.de/route', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            locations: valhallaLocs,
            costing: 'auto',
            costing_options: { auto: { shortest: true } },
            units: 'kilometers',
            alternates: points.length === 2 ? 2 : 0,
          }),
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);

        const [osrmPrimary, osrmBackup, valhallaData] = await Promise.all([
          osrmPrimaryPromise,
          osrmBackupPromise,
          valhallaPromise,
        ]);

        const candidates: Omit<RouteOption, 'index'>[] = [];
        const addOsrmRoutes = (data: any) => {
          if (data?.routes?.length > 0) {
            for (const r of data.routes) {
              const coordsList = r.geometry?.coordinates?.map((c: [number, number]) => [c[1], c[0]] as L.LatLngExpression) || [];
              if (coordsList.length >= 2) {
                candidates.push({
                  distanceKm: parseFloat(((r.distance || 0) / 1000).toFixed(2)),
                  durationMin: Math.max(1, Math.round((r.duration || 0) / 60)),
                  coordinates: coordsList,
                });
              }
            }
          }
        };

        addOsrmRoutes(osrmPrimary);
        if (candidates.length === 0) addOsrmRoutes(osrmBackup);

        if (valhallaData?.trip) {
          const primaryValhalla = parseValhallaTrip(valhallaData.trip);
          if (primaryValhalla) candidates.push(primaryValhalla);
          if (Array.isArray(valhallaData.alternates)) {
            for (const alt of valhallaData.alternates) {
              const altParsed = parseValhallaTrip(alt?.trip);
              if (altParsed) candidates.push(altParsed);
            }
          }
        }

        if (candidates.length > 0) {
          // Sort shortest distance first, and deduplicate routes that are nearly identical (within 2 km)
          candidates.sort((a, b) => a.distanceKm - b.distanceKm);
          const uniqueRoutes: RouteOption[] = [];
          for (const c of candidates) {
            const isDup = uniqueRoutes.some((u) => Math.abs(u.distanceKm - c.distanceKm) < 2);
            if (!isDup) {
              uniqueRoutes.push({ ...c, index: uniqueRoutes.length });
            }
            if (uniqueRoutes.length >= 4) break;
          }
          routeCache.set(coordsKey, uniqueRoutes);
          const shortest = findShortestIndex(uniqueRoutes);
          setRoutes(uniqueRoutes);
          onRoutesLoaded?.(uniqueRoutes, shortest);
        }
      } catch {
        // Keep fallback straight-line route on timeout/abort
      }
    }, 100);

    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [points]);

  const activeIndex = routes[selectedRouteIndex] ? selectedRouteIndex : 0;
  const activeRoute = routes[activeIndex];

  // Standard OpenStreetMap tiles (free, no API key required, shows villages & roads clearly)
  const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="h-full w-full z-0">
      <MapContainer
        center={[20.9, 76.8]}
        zoom={6}
        style={{ height: '100%', width: '100%' }}
        attributionControl={false}
        zoomControl={false}
        scrollWheelZoom={true}
        dragging={true}
        touchZoom={true}
      >
        <ZoomControl position="topright" />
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

        {/* Draw unselected alternative routes first so active route sits cleanly on top */}
        {routes.map((route, idx) => {
          if (idx === activeIndex || route.coordinates.length < 2) return null;
          return (
            <Polyline
              key={`alt-route-${idx}`}
              positions={route.coordinates}
              color="#64748b"
              weight={5}
              opacity={0.6}
              dashArray="8, 8"
              eventHandlers={{
                click: () => onSelectRoute?.(idx),
              }}
            >
              <Tooltip sticky>
                Route {idx + 1}: {route.distanceKm} km (~{route.durationMin} min) — Click to select
              </Tooltip>
            </Polyline>
          );
        })}

        {/* Selected active route + moving car */}
        {activeRoute && activeRoute.coordinates.length > 1 && (
          <>
            <Polyline
              positions={activeRoute.coordinates}
              color="#2563eb"
              weight={6}
              opacity={0.3}
              eventHandlers={{
                click: () => onSelectRoute?.(activeIndex),
              }}
            />
            <Polyline
              positions={activeRoute.coordinates}
              color="#2563eb"
              weight={4.5}
              opacity={0.95}
              className="animated-route-path"
              eventHandlers={{
                click: () => onSelectRoute?.(activeIndex),
              }}
            >
              <Tooltip sticky>
                Selected Route {activeIndex + 1}: {activeRoute.distanceKm} km (~{activeRoute.durationMin} min)
              </Tooltip>
            </Polyline>
            <MovingCarMarker routePath={activeRoute.coordinates} />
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
