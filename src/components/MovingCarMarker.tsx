import React, { useEffect, useRef } from 'react';
import { Marker } from 'react-leaflet';
import L from 'leaflet';

interface MovingCarMarkerProps {
  routePath: L.LatLngExpression[];
  durationMs?: number;
}

const createCarIcon = () => {
  const svgString = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 30 50" width="100%" height="100%">
      <defs>
        <filter id="car-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="rgba(0,0,0,0.35)" />
        </filter>
      </defs>
      <g filter="url(#car-shadow)">
        <rect x="2" y="2" width="16" height="36" rx="4" fill="#ef4444" />
        <rect x="4" y="12" width="12" height="16" rx="2" fill="#991b1b" />
        <path d="M 4 12 L 16 12 L 14 8 L 6 8 Z" fill="#3b82f6" />
        <path d="M 4 28 L 16 28 L 14 32 L 6 32 Z" fill="#3b82f6" />
        <circle cx="5" cy="3" r="2" fill="#fef08a" />
        <circle cx="15" cy="3" r="2" fill="#fef08a" />
        <rect x="3" y="36" width="4" height="2" fill="#f472b6" />
        <rect x="13" y="36" width="4" height="2" fill="#f472b6" />
      </g>
    </svg>
  `;

  return new L.DivIcon({
    className: 'custom-car-icon',
    html: `<div class="car-rotator" style="width: 22px; height: 42px; margin-left: -11px; margin-top: -21px; will-change: transform;">${svgString}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
};

export default function MovingCarMarker({ routePath, durationMs }: MovingCarMarkerProps) {
  const markerRef = useRef<L.Marker>(null);
  const iconRef = useRef<L.DivIcon>(createCarIcon());
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!routePath || routePath.length < 2) {
      return;
    }

    let totalDistance = 0;
    const segments: number[] = [];

    for (let i = 0; i < routePath.length - 1; i++) {
      const p1 = L.latLng(routePath[i]);
      const p2 = L.latLng(routePath[i + 1]);
      const dist = p1.distanceTo(p2);
      totalDistance += dist;
      segments.push(dist);
    }

    const calculatedDuration = (totalDistance / 1000) * 24;
    const duration = durationMs || Math.max(8000, Math.min(24000, calculatedDuration));

    let startTime: number | null = null;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = (elapsed % duration) / duration;

      const targetDistance = progress * totalDistance;
      let currentDistance = 0;
      let segmentIndex = 0;

      for (let i = 0; i < segments.length; i++) {
        if (currentDistance + segments[i] >= targetDistance) {
          segmentIndex = i;
          break;
        }
        currentDistance += segments[i];
      }

      if (segmentIndex >= routePath.length - 1) {
        segmentIndex = routePath.length - 2;
      }

      const p1 = L.latLng(routePath[segmentIndex]);
      const p2 = L.latLng(routePath[segmentIndex + 1]);
      const segmentProgress =
        segments[segmentIndex] === 0
          ? 0
          : (targetDistance - currentDistance) / segments[segmentIndex];

      const lat = p1.lat + (p2.lat - p1.lat) * segmentProgress;
      const lng = p1.lng + (p2.lng - p1.lng) * segmentProgress;
      const angle = Math.atan2(p2.lng - p1.lng, p2.lat - p1.lat) * (180 / Math.PI);

      // Update Leaflet marker & CSS transform directly for smooth 60fps without React re-renders
      const marker = markerRef.current;
      if (marker) {
        marker.setLatLng([lat, lng]);
        const el = marker.getElement();
        if (el) {
          const rotator = el.querySelector('.car-rotator') as HTMLElement | null;
          if (rotator) {
            rotator.style.transform = `rotate(${angle}deg)`;
          }
        }
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [routePath, durationMs]);

  if (!routePath || routePath.length < 2) return null;

  return (
    <Marker
      position={routePath[0]}
      icon={iconRef.current}
      ref={markerRef}
      zIndexOffset={1000}
    />
  );
}
