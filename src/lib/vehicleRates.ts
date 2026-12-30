export interface VehiclePricingRules {
  oneWayPerKm: number;
  roundTripPerKm: number;
  tourPerKm: number;
  weddingPerKm: number;
  carRentPerDay: number;
  haltPerDay: number;
}

export function getDefaultPricingRules(vehicleName?: string): VehiclePricingRules {
  const name = (vehicleName || '').toLowerCase();
  if (name.includes('traveller') || name.includes('van') || name.includes('bus')) {
    return {
      oneWayPerKm: 28,
      roundTripPerKm: 28,
      tourPerKm: 28,
      weddingPerKm: 28,
      carRentPerDay: 4500,
      haltPerDay: 3000,
    };
  }
  if (name.includes('ertiga') || name.includes('crysta') || name.includes('innova') || name.includes('suv')) {
    return {
      oneWayPerKm: 14,
      roundTripPerKm: 14,
      tourPerKm: 14,
      weddingPerKm: 14,
      carRentPerDay: 2500,
      haltPerDay: 1500,
    };
  }
  return {
    oneWayPerKm: 13,
    roundTripPerKm: 13,
    tourPerKm: 13,
    weddingPerKm: 13,
    carRentPerDay: 2000,
    haltPerDay: 1000,
  };
}

export function parsePricingRules(raw: any, vehicleName?: string): VehiclePricingRules {
  const defaults = getDefaultPricingRules(vehicleName);
  if (!raw) return defaults;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return defaults;
    const toPos = (val: any, fallback: number) => {
      const n = Number(val);
      return Number.isFinite(n) && n > 0 ? n : fallback;
    };
    return {
      oneWayPerKm: toPos(obj.oneWayPerKm, defaults.oneWayPerKm),
      roundTripPerKm: toPos(obj.roundTripPerKm, defaults.roundTripPerKm),
      tourPerKm: toPos(obj.tourPerKm, defaults.tourPerKm),
      weddingPerKm: toPos(obj.weddingPerKm, defaults.weddingPerKm),
      carRentPerDay: toPos(obj.carRentPerDay, defaults.carRentPerDay),
      haltPerDay: toPos(obj.haltPerDay, defaults.haltPerDay),
    };
  } catch {
    return defaults;
  }
}

export function getTripRatePerKm(rules: VehiclePricingRules, tripType: string): number {
  switch (tripType) {
    case 'Round-trip':
      return rules.roundTripPerKm;
    case 'Tour':
      return rules.tourPerKm;
    case 'Wedding':
      return rules.weddingPerKm;
    default:
      return rules.oneWayPerKm;
  }
}

export function inferSeatingCapacity(vehicleName?: string, rawCap?: any): number {
  const parsed = parseInt(String(rawCap || '0'), 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  const name = (vehicleName || '').toLowerCase();
  if (name.includes('22')) return 22;
  if (name.includes('traveller') || name.includes('van') || name.includes('bus') || name.includes('18')) return 18;
  if (name.includes('ertiga') || name.includes('crysta') || name.includes('innova') || name.includes('suv')) return 7;
  return 4;
}
