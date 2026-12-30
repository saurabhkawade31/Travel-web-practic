import { Router } from 'express';
import { localLocations } from '../src/data/localLocations.ts';

const router = Router();
const cache = new Map<string, any[]>();

router.get('/location', async (req, res) => {
  try {
    const query = (req.query.q as string || '').trim();
    const rideType = (req.query.rideType as string || '').trim();

    if (!query) {
      return res.status(400).json({ error: 'Query required' });
    }

    const cacheKey = `${query.toLowerCase()}-${rideType.toLowerCase()}`;
    if (cache.has(cacheKey)) {
      return res.json(cache.get(cacheKey));
    }

    const qLower = query.toLowerCase();
    const localMatches = localLocations
      .filter((loc) => loc.name.toLowerCase().includes(qLower) || loc.state.toLowerCase().includes(qLower))
      .slice(0, 6)
      .map((loc) => ({
        name: loc.name,
        city: loc.name,
        district: '',
        state: loc.state,
        country: 'India',
        lat: loc.lat,
        lng: loc.lon,
        displayName: `${loc.name}, ${loc.state}`,
        primaryText: loc.name,
        secondaryText: `${loc.state}, India`,
        addresstype: loc.type,
      }));

    let photonResults: any[] = [];
    try {
      const response = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=20.5937&lon=78.9629&limit=15`,
        {
          headers: { 'User-Agent': 'RideBookingApp/1.0' },
          signal: AbortSignal.timeout(2500),
        }
      );

      if (response.ok) {
        const data = await response.json();
        photonResults = (data.features || [])
          .filter((item: any) => {
            const props = item.properties || {};
            if (props.countrycode && props.countrycode.toUpperCase() !== 'IN') return false;

            const type = props.type;
            const osm_value = props.osm_value;
            const name = props.name?.toLowerCase() || '';
            if (name.includes('seoni airport')) return false;

            const allowedAddressTypes = [
              'city', 'town', 'village', 'municipality', 'suburb', 'neighbourhood',
              'hamlet', 'locality', 'aeroway', 'aerodrome', 'station', 'bus_station',
              'airport', 'train_station', 'state_district', 'district', 'county',
              'state', 'administrative', 'region', 'island', 'archipelago',
              'amenity', 'building', 'highway', 'tourism', 'historic', 'leisure',
            ];

            if (allowedAddressTypes.includes(osm_value) || allowedAddressTypes.includes(type)) return true;
            if (name.includes('airport') || name.includes('railway station') || name.includes('bus station') || name.includes('bus stand')) {
              return true;
            }
            return false;
          })
          .slice(0, 10)
          .map((item: any) => {
            const props = item.properties;
            const name = props.name || '';
            const city = props.city || props.town || props.village || props.municipality || '';
            const district = props.district || props.county || props.state_district || '';
            const state = props.state || '';
            const country = props.country || 'India';

            const hierarchyParts = [...new Set([district, state, country].filter(Boolean))];
            const displayNameParts = [...new Set([name, district, state].filter(Boolean))];

            return {
              name,
              city,
              district,
              state,
              country,
              lat: parseFloat(item.geometry.coordinates[1]),
              lng: parseFloat(item.geometry.coordinates[0]),
              displayName: displayNameParts.join(', '),
              primaryText: name || city || state,
              secondaryText: hierarchyParts.join(' > '),
              addresstype: props.osm_value || props.type,
            };
          });
      }
    } catch {
      // Fallback gracefully to localMatches if Photon times out
    }

    const resultsMap = new Map<string, any>();
    for (const item of [...localMatches, ...photonResults]) {
      const existing = resultsMap.get(item.displayName);
      const isImportant =
        item.city === item.name ||
        item.primaryText === item.city ||
        item.addresstype === 'city' ||
        item.addresstype === 'town' ||
        item.addresstype === 'state';

      if (!existing) {
        resultsMap.set(item.displayName, item);
      } else {
        const existingIsImportant =
          existing.city === existing.name ||
          existing.primaryText === existing.city ||
          existing.addresstype === 'city' ||
          existing.addresstype === 'town' ||
          existing.addresstype === 'state';
        if (!existingIsImportant && isImportant) {
          resultsMap.set(item.displayName, item);
        }
      }
    }

    const uniqueResults = Array.from(resultsMap.values());
    uniqueResults.sort((a: any, b: any) => {
      const aStarts = (a.primaryText || '').toLowerCase().startsWith(qLower);
      const bStarts = (b.primaryText || '').toLowerCase().startsWith(qLower);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      const aIsImportant = a.city === a.name || a.primaryText === a.city || a.addresstype === 'city' || a.addresstype === 'town' || a.addresstype === 'state';
      const bIsImportant = b.city === b.name || b.primaryText === b.city || b.addresstype === 'city' || b.addresstype === 'town' || b.addresstype === 'state';
      if (aIsImportant && !bIsImportant) return -1;
      if (!aIsImportant && bIsImportant) return 1;
      return 0;
    });

    cache.set(cacheKey, uniqueResults);
    res.json(uniqueResults);
  } catch (error) {
    console.error('Failed to fetch locations:', error);
    res.status(500).json({ error: 'Failed to fetch locations' });
  }
});

export default router;
