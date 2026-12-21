import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { HospitalModel } from '../models/Hospital.model';

// Distinct approximate coordinates within Bhopal, MP [longitude, latitude]
// DEMO DATA — Synthetic approximate positions only, not verified real hospital addresses.
const BHOPAL_LOCALITY_COORDS: Record<string, [number, number]> = {
  'mp nagar': [77.4344, 23.2313],
  'arera colony': [77.4388, 23.2145],
  'new market': [77.3999, 23.2367],
  'kolar road': [77.4191, 23.1758],
  'bhel': [77.4622, 23.2498],
  'shahpura': [77.4321, 23.1924],
  'hoshangabad road': [77.4561, 23.1892],
  'tt nagar': [77.4052, 23.2349],
  'ayodhya bypass': [77.4728, 23.2719],
  'bawadiya kalan': [77.4422, 23.1765],
  'bittan market': [77.4292, 23.2189],
  'govindpura': [77.4544, 23.2588],
};

async function migrateHospitalLocations() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo coordinate backfill in production!');
  }

  await connectDatabase();
  await HospitalModel.syncIndexes();

  const hospitals = await HospitalModel.find({});
  const stats = {
    inspected: hospitals.length,
    updated: 0,
    skipped: 0,
    missingCoords: 0,
    synthetic: 0,
    verified: 0,
    failed: 0,
  };

  for (let i = 0; i < hospitals.length; i++) {
    const h = hospitals[i];
    try {
      const hasValidCoords =
        h.location?.type === 'Point' &&
        Array.isArray(h.location.coordinates) &&
        h.location.coordinates.length === 2 &&
        Number.isFinite(h.location.coordinates[0]) &&
        Number.isFinite(h.location.coordinates[1]);

      const isDemo =
        h.provenance?.verificationStatus === 'DEMO_ILLUSTRATIVE' ||
        (h.provenance?.sourceName || '').toLowerCase().includes('demo');

      if (hasValidCoords) {
        const [lng, lat] = h.location!.coordinates;
        let changed = false;
        if (h.longitude !== lng || h.latitude !== lat) {
          h.longitude = lng;
          h.latitude = lat;
          changed = true;
        }
        if (isDemo && !h.geolocationMetadata?.verified && h.geolocationMetadata?.source !== 'SYNTHETIC_DEMO') {
          h.geolocationMetadata = {
            source: 'SYNTHETIC_DEMO',
            verified: false,
            accuracyMeters: null,
            pendingReview: false,
            updatedAt: new Date(),
          };
          changed = true;
        } else if (!h.geolocationMetadata?.source) {
          h.geolocationMetadata = {
            source: isDemo ? 'SYNTHETIC_DEMO' : 'MANUAL',
            verified: false,
            accuracyMeters: null,
            pendingReview: !isDemo,
            updatedAt: new Date(),
          };
          changed = true;
        }
        if (changed) {
          await h.save();
          stats.updated++;
        } else {
          stats.skipped++;
        }
        if (h.geolocationMetadata?.source === 'SYNTHETIC_DEMO') stats.synthetic++;
        if (h.geolocationMetadata?.verified) stats.verified++;
        continue;
      }

      // Missing coordinates — backfill ONLY for synthetic Bhopal demo hospitals
      if (isDemo && h.city?.toLowerCase() === 'bhopal') {
        const key = (h.locality || '').toLowerCase().trim();
        const base = BHOPAL_LOCALITY_COORDS[key] || [77.4126, 23.2599];
        const offset = (i % 7) * 0.0009;
        const lng = Number((base[0] + offset).toFixed(6));
        const lat = Number((base[1] + offset * 0.6).toFixed(6));
        h.location = { type: 'Point', coordinates: [lng, lat] };
        h.longitude = lng;
        h.latitude = lat;
        h.geolocationMetadata = {
          source: 'SYNTHETIC_DEMO',
          verified: false,
          accuracyMeters: null,
          pendingReview: false,
          updatedAt: new Date(),
        };
        await h.save();
        stats.updated++;
        stats.synthetic++;
      } else {
        // Real hospital without reliable coordinates — DO NOT invent! Flag for admin review.
        h.geolocationMetadata = {
          source: 'MANUAL',
          verified: false,
          pendingReview: true,
          updatedAt: new Date(),
        };
        await h.save();
        stats.missingCoords++;
      }
    } catch (err) {
      console.error(`Failed migrating hospital ${h._id}:`, err);
      stats.failed++;
    }
  }

  console.log(JSON.stringify({ status: 'completed', index: 'location_2dsphere_synced', stats }, null, 2));
  await disconnectDatabase();
}

migrateHospitalLocations().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
