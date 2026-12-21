import mongoose from 'mongoose';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { DoctorModel } from '../../models/Doctor.model';
import { HospitalModel } from '../../models/Hospital.model';
import { validate } from '../../middleware/validate';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import type {
  DoctorDiscoveryDoctorItem,
  DoctorDiscoveryHospitalItem,
  DoctorDiscoveryResult,
} from '@medonly/shared-types';

const router = Router();

const CURATED_SERVICES = [
  'General Consultation',
  'Specialist Consultation',
  'Emergency Care',
  'Diagnostic Services',
  'Laboratory Tests',
  'Radiology and Imaging',
  'Surgery',
  'Physiotherapy',
  'Dental Care',
  'Eye Care',
  'Maternity Services',
  'Rehabilitation',
  'Preventive Health Checkup',
  'Home Healthcare',
];

const SERVICE_KEYWORDS: Record<string, string[]> = {
  'General Consultation': ['opd', 'general', 'consultation', 'physician'],
  'Specialist Consultation': ['opd', 'specialist', 'cardiology', 'orthopedics', 'neurology', 'gynecology'],
  'Emergency Care': ['emergency', '24x7', 'trauma', 'icu'],
  'Diagnostic Services': ['diagnostic', 'lab', 'pathology', 'mri', 'ct', 'ultrasound', 'x-ray'],
  'Laboratory Tests': ['lab', 'pathology', 'blood', 'cbc'],
  'Radiology and Imaging': ['mri', 'ct', 'x-ray', 'ultrasound', 'imaging', 'radiology'],
  Surgery: ['surgery', 'ot', 'daycare surgery', 'operation'],
  Physiotherapy: ['physio', 'rehab'],
  'Dental Care': ['dental'],
  'Eye Care': ['eye', 'optical', 'ophthalm'],
  'Maternity Services': ['maternity', 'gynecology', 'labour', 'delivery'],
  Rehabilitation: ['rehab', 'physio'],
  'Preventive Health Checkup': ['checkup', 'opd', 'lab', 'preventive'],
  'Home Healthcare': ['home'],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidCoordPair(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function extractHospitalCoords(h: Record<string, unknown>): {
  latitude: number | null;
  longitude: number | null;
  valid: boolean;
} {
  const loc = h.location as { coordinates?: number[] } | undefined;
  const coords = Array.isArray(loc?.coordinates) && loc!.coordinates.length === 2 ? loc!.coordinates : null;
  const lat = typeof h.latitude === 'number' ? h.latitude : coords ? coords[1] : null;
  const lng = typeof h.longitude === 'number' ? h.longitude : coords ? coords[0] : null;
  const valid =
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;
  return { latitude: valid ? lat : null, longitude: valid ? lng : null, valid };
}

function serializeDoctor(d: Record<string, unknown>) {
  const hospitals = Array.isArray(d.hospitalIds) ? d.hospitalIds : [];
  return {
    id: String(d._id),
    fullName: d.fullName as string,
    profileImage: d.profileImage as string | undefined,
    specialty: d.specialty as string,
    qualifications: (d.qualifications as string[]) ?? [],
    experienceYears: (d.experienceYears as number | null) ?? null,
    hospitalIds: hospitals.map((h: unknown) =>
      typeof h === 'object' && h !== null && '_id' in h ? String((h as { _id: unknown })._id) : String(h),
    ),
    hospitalNames: hospitals
      .filter((h: unknown): h is { name: string } => typeof h === 'object' && h !== null && 'name' in h)
      .map((h) => h.name),
    consultationAddress: d.consultationAddress as string | undefined,
    city: d.city as string,
    state: d.state as string,
    consultationType: ((d.consultationType as ('IN_PERSON' | 'TELECONSULT')[]) ?? ['IN_PERSON']),
    languages: (d.languages as string[]) ?? [],
    consultationFee: (d.consultationFee as number | null) ?? null,
    registrationNumber: d.registrationNumber as string | undefined,
    provenance: d.provenance as DoctorDiscoveryDoctorItem['provenance'],
  };
}

function hospitalMatchesService(h: Record<string, unknown>, requestedService: string): boolean {
  const target = requestedService.trim().toLowerCase();
  const facilities = ((h.facilities as string[]) ?? []).map((f) => f.toLowerCase());
  const specialties = ((h.specialties as string[]) ?? []).map((s) => s.toLowerCase());
  const emergency = Boolean(h.emergencyAvailable);

  if (target.includes('emergency') && emergency) return true;
  if (facilities.some((f) => f.includes(target) || target.includes(f))) return true;
  if (specialties.some((s) => s.includes(target) || target.includes(s))) return true;

  const keywords = SERVICE_KEYWORDS[requestedService] ?? target.split(/\s+/).filter((w) => w.length > 2);
  return keywords.some(
    (kw) =>
      facilities.some((f) => f.includes(kw)) ||
      (kw === 'emergency' && emergency),
  );
}

// Discovery options for dropdowns & chips
router.get('/discovery/options', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [
      doctorSpecialties,
      hospitalSpecialties,
      doctorCities,
      hospitalCities,
      hospitalStates,
      hospitalCountries,
      hospitalLocalities,
      hospitalFacilities,
    ] = await Promise.all([
      DoctorModel.distinct('specialty', { isActive: true }),
      HospitalModel.distinct('specialties', { isActive: true, publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] } }),
      DoctorModel.distinct('city', { isActive: true }),
      HospitalModel.distinct('city', { isActive: true, publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] } }),
      HospitalModel.distinct('state', { isActive: true, publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] } }),
      HospitalModel.distinct('country', { isActive: true, publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] } }),
      HospitalModel.distinct('locality', { isActive: true, publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] } }),
      HospitalModel.distinct('facilities', { isActive: true, publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] } }),
    ]);

    const cleanSort = (arr: unknown[]) =>
      [...new Set(arr.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim()))].sort();

    sendSuccess(res, 200, 'Doctor discovery options retrieved.', {
      countries: cleanSort(hospitalCountries).length ? cleanSort(hospitalCountries) : ['India'],
      states: cleanSort(hospitalStates),
      cities: cleanSort([...doctorCities, ...hospitalCities]),
      localities: cleanSort(hospitalLocalities),
      services: cleanSort([...CURATED_SERVICES, ...hospitalFacilities]),
      specialities: cleanSort([...doctorSpecialties, ...hospitalSpecialties]),
      distancePresetsKm: [2, 5, 10, 20, 50],
    });
  } catch (err) {
    next(err);
  }
});

const discoverySearchSchema = z.object({
  preference: z.enum(['LOCATION', 'DISTANCE', 'SERVICES', 'SPECIALITY']),
  filters: z
    .object({
      country: z.string().trim().max(80).optional(),
      state: z.string().trim().max(80).optional(),
      city: z.string().trim().max(80).optional(),
      locality: z.string().trim().max(120).optional(),
      pincode: z.string().trim().max(12).optional(),
      latitude: z.number().finite().min(-90).max(90).optional(),
      longitude: z.number().finite().min(-180).max(180).optional(),
      radiusKm: z.number().finite().min(0.5).max(200).optional(),
      services: z.array(z.string().trim().min(1).max(100)).max(10).optional(),
      speciality: z.string().trim().max(100).optional(),
    })
    .default({}),
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(50).optional().default(20),
});

router.post(
  '/discovery/search',
  validate({ body: discoverySearchSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { preference, filters, page, limit } = req.body as z.infer<typeof discoverySearchSchema>;
      const hospitalBaseFilter: Record<string, unknown> = {
        isActive: true,
        publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] },
      };

      let referenceLocation: { latitude: number; longitude: number } | null = null;
      let matchedHospitalsRaw: Array<Record<string, unknown>> = [];
      let matchedDoctorsRaw: Array<Record<string, unknown>> = [];
      let excludedForMissingCoordinates = 0;
      let message: string | null = null;

      if (preference === 'LOCATION') {
        const hFilter: Record<string, unknown> = { ...hospitalBaseFilter };
        const dFilter: Record<string, unknown> = { isActive: true };

        if (filters.country?.trim()) {
          hFilter.country = new RegExp(`^${escapeRegex(filters.country.trim())}$`, 'i');
        }
        if (filters.state?.trim()) {
          const rx = new RegExp(`^${escapeRegex(filters.state.trim())}$`, 'i');
          hFilter.state = rx;
          dFilter.state = rx;
        }
        if (filters.city?.trim()) {
          const rx = new RegExp(`^${escapeRegex(filters.city.trim())}$`, 'i');
          hFilter.city = rx;
          dFilter.city = rx;
        }
        if (filters.locality?.trim()) {
          const rx = new RegExp(escapeRegex(filters.locality.trim()), 'i');
          hFilter.$or = [{ locality: rx }, { address: rx }];
        }
        if (filters.pincode?.trim()) {
          hFilter.pincode = filters.pincode.trim();
        }

        matchedHospitalsRaw = (await HospitalModel.find(hFilter).limit(100).lean()) as unknown as Array<Record<string, unknown>>;
        const hospIds = matchedHospitalsRaw.map((h) => h._id);

        if (filters.locality?.trim() || filters.pincode?.trim()) {
          // Strict locality/pincode match: only doctors affiliated with matching hospitals or address
          const orClauses: Record<string, unknown>[] = [];
          if (hospIds.length > 0) orClauses.push({ hospitalIds: { $in: hospIds } });
          if (filters.locality?.trim()) {
            orClauses.push({ consultationAddress: new RegExp(escapeRegex(filters.locality.trim()), 'i') });
          }
          if (orClauses.length > 0) {
            dFilter.$or = orClauses;
            matchedDoctorsRaw = (await DoctorModel.find(dFilter)
              .populate('hospitalIds', 'name city locality hospitalType location latitude longitude geolocationMetadata')
              .limit(100)
              .lean()) as unknown as Array<Record<string, unknown>>;
          }
        } else {
          matchedDoctorsRaw = (await DoctorModel.find(dFilter)
            .populate('hospitalIds', 'name city locality hospitalType location latitude longitude geolocationMetadata')
            .limit(100)
            .lean()) as unknown as Array<Record<string, unknown>>;
        }
      } else if (preference === 'DISTANCE') {
        const radiusKm = filters.radiusKm ?? 10;
        const hasCoords = isValidCoordPair(filters.latitude, filters.longitude);

        if (hasCoords) {
          referenceLocation = {
            latitude: filters.latitude!,
            longitude: filters.longitude!,
          };
          const allHospitals = (await HospitalModel.find(hospitalBaseFilter)
            .limit(200)
            .lean()) as unknown as Array<Record<string, unknown>>;

          for (const h of allHospitals) {
            const c = extractHospitalCoords(h);
            if (!c.valid || c.latitude === null || c.longitude === null) {
              excludedForMissingCoordinates++;
              continue;
            }
            const dist = haversineKm(filters.latitude!, filters.longitude!, c.latitude, c.longitude);
            if (dist <= radiusKm) {
              matchedHospitalsRaw.push({ ...h, _distanceKm: dist });
            }
          }
          matchedHospitalsRaw.sort(
            (a, b) => Number(a._distanceKm ?? 99999) - Number(b._distanceKm ?? 99999),
          );
          const hospIds = matchedHospitalsRaw.map((h) => h._id);
          if (hospIds.length > 0) {
            matchedDoctorsRaw = (await DoctorModel.find({
              isActive: true,
              hospitalIds: { $in: hospIds },
            })
              .populate('hospitalIds', 'name city locality hospitalType location latitude longitude geolocationMetadata')
              .limit(100)
              .lean()) as unknown as Array<Record<string, unknown>>;
          } else {
            message = `No hospitals or doctors with verified coordinates found within ${radiusKm} km.`;
          }
        } else if (filters.city?.trim()) {
          // Manual city fallback when GPS permission denied — never claim exact proximity
          message = 'GPS coordinates unavailable. Showing facilities in the selected city without distance claims.';
          matchedHospitalsRaw = (await HospitalModel.find({
            ...hospitalBaseFilter,
            city: new RegExp(`^${escapeRegex(filters.city.trim())}$`, 'i'),
          })
            .limit(100)
            .lean()) as unknown as Array<Record<string, unknown>>;
          matchedDoctorsRaw = (await DoctorModel.find({
            isActive: true,
            city: new RegExp(`^${escapeRegex(filters.city.trim())}$`, 'i'),
          })
            .populate('hospitalIds', 'name city locality hospitalType location latitude longitude geolocationMetadata')
            .limit(100)
            .lean()) as unknown as Array<Record<string, unknown>>;
        } else {
          throw new AppError(
            400,
            'Provide valid latitude and longitude, or enter a city manually when location permission is denied.',
          );
        }
      } else if (preference === 'SERVICES') {
        const services = (filters.services ?? []).map((s) => s.trim()).filter(Boolean);
        if (services.length === 0) {
          throw new AppError(400, 'Select at least one healthcare service.');
        }
        const hFilter: Record<string, unknown> = { ...hospitalBaseFilter };
        if (filters.city?.trim()) {
          hFilter.city = new RegExp(`^${escapeRegex(filters.city.trim())}$`, 'i');
        }
        const allHospitals = (await HospitalModel.find(hFilter).limit(200).lean()) as unknown as Array<Record<string, unknown>>;
        matchedHospitalsRaw = allHospitals.filter((h) =>
          services.every((srv) => hospitalMatchesService(h, srv)),
        );
        const hospIds = matchedHospitalsRaw.map((h) => h._id);
        if (hospIds.length > 0) {
          matchedDoctorsRaw = (await DoctorModel.find({
            isActive: true,
            hospitalIds: { $in: hospIds },
          })
            .populate('hospitalIds', 'name city locality hospitalType location latitude longitude geolocationMetadata')
            .limit(100)
            .lean()) as unknown as Array<Record<string, unknown>>;
        }
      } else if (preference === 'SPECIALITY') {
        if (!filters.speciality?.trim()) {
          throw new AppError(400, 'Select a medical speciality.');
        }
        const specRx = new RegExp(escapeRegex(filters.speciality.trim()), 'i');
        const dFilter: Record<string, unknown> = { isActive: true, specialty: specRx };
        if (filters.city?.trim()) {
          dFilter.city = new RegExp(`^${escapeRegex(filters.city.trim())}$`, 'i');
        }
        matchedDoctorsRaw = (await DoctorModel.find(dFilter)
          .populate('hospitalIds', 'name city locality hospitalType location latitude longitude geolocationMetadata')
          .limit(100)
          .lean()) as unknown as Array<Record<string, unknown>>;

        // Gather affiliated hospitals + hospitals listing the speciality
        const affiliatedIds = new Set<string>();
        for (const d of matchedDoctorsRaw) {
          const hs = Array.isArray(d.hospitalIds) ? d.hospitalIds : [];
          for (const h of hs) {
            const id = typeof h === 'object' && h !== null && '_id' in h ? String((h as { _id: unknown })._id) : String(h);
            if (mongoose.isValidObjectId(id)) affiliatedIds.add(id);
          }
        }
        const hFilter: Record<string, unknown> = {
          ...hospitalBaseFilter,
          $or: [
            ...(affiliatedIds.size > 0
              ? [{ _id: { $in: [...affiliatedIds].map((id) => new mongoose.Types.ObjectId(id)) } }]
              : []),
            { specialties: specRx },
          ],
        };
        if (filters.city?.trim()) {
          hFilter.city = new RegExp(`^${escapeRegex(filters.city.trim())}$`, 'i');
        }
        matchedHospitalsRaw = (await HospitalModel.find(hFilter).limit(100).lean()) as unknown as Array<Record<string, unknown>>;
      }

      // Compute doctor count per hospital
      const docCountByHospital = new Map<string, number>();
      const hospitalLookup = new Map<string, Record<string, unknown>>();
      for (const h of matchedHospitalsRaw) {
        hospitalLookup.set(String(h._id), h);
      }
      for (const d of matchedDoctorsRaw) {
        const hs = Array.isArray(d.hospitalIds) ? d.hospitalIds : [];
        for (const h of hs) {
          const id = typeof h === 'object' && h !== null && '_id' in h ? String((h as { _id: unknown })._id) : String(h);
          docCountByHospital.set(id, (docCountByHospital.get(id) ?? 0) + 1);
        }
      }

      const hospitals: DoctorDiscoveryHospitalItem[] = matchedHospitalsRaw.map((h) => {
        const coords = extractHospitalCoords(h);
        const dist =
          typeof h._distanceKm === 'number'
            ? (h._distanceKm as number)
            : referenceLocation && coords.valid && coords.latitude !== null && coords.longitude !== null
              ? haversineKm(referenceLocation.latitude, referenceLocation.longitude, coords.latitude, coords.longitude)
              : null;
        return {
          id: String(h._id),
          name: h.name as string,
          hospitalType: h.hospitalType as DoctorDiscoveryHospitalItem['hospitalType'],
          address: h.address as string,
          locality: h.locality as string | undefined,
          city: h.city as string,
          state: h.state as string,
          pincode: h.pincode as string | undefined,
          location: h.location as DoctorDiscoveryHospitalItem['location'],
          latitude: coords.latitude,
          longitude: coords.longitude,
          hasValidCoordinates: coords.valid,
          distanceKm: dist,
          geolocationMetadata: (h.geolocationMetadata as DoctorDiscoveryHospitalItem['geolocationMetadata']) ?? null,
          specialties: (h.specialties as string[]) ?? [],
          facilities: (h.facilities as string[]) ?? [],
          emergencyAvailable: Boolean(h.emergencyAvailable),
          phone: h.phone as string | undefined,
          website: h.website as string | undefined,
          verifiedRating: (h.verifiedRating as number | null) ?? null,
          provenance: h.provenance as DoctorDiscoveryHospitalItem['provenance'],
          associatedDoctorCount: docCountByHospital.get(String(h._id)) ?? 0,
        };
      });

      const doctorsAll: DoctorDiscoveryDoctorItem[] = matchedDoctorsRaw.map((d) => {
        const base = serializeDoctor(d);
        const rawHospitals = Array.isArray(d.hospitalIds) ? (d.hospitalIds as Array<Record<string, unknown>>) : [];
        let primaryHospital: DoctorDiscoveryDoctorItem['primaryHospital'] = null;
        let minDist: number | null = null;
        let hasValidCoords = false;

        for (const rh of rawHospitals) {
          if (typeof rh !== 'object' || rh === null || !('_id' in rh)) continue;
          const hid = String(rh._id);
          const fullH = hospitalLookup.get(hid) ?? rh;
          const coords = extractHospitalCoords(fullH);
          if (coords.valid) hasValidCoords = true;
          const dist =
            referenceLocation && coords.valid && coords.latitude !== null && coords.longitude !== null
              ? haversineKm(referenceLocation.latitude, referenceLocation.longitude, coords.latitude, coords.longitude)
              : null;
          if (!primaryHospital || (dist !== null && (minDist === null || dist < minDist))) {
            minDist = dist;
            primaryHospital = {
              id: hid,
              name: String(rh.name ?? fullH.name ?? ''),
              city: String(rh.city ?? fullH.city ?? d.city ?? ''),
              locality: (rh.locality ?? fullH.locality) as string | undefined,
              hospitalType: String(rh.hospitalType ?? fullH.hospitalType ?? ''),
              latitude: coords.latitude,
              longitude: coords.longitude,
            };
          }
        }

        return {
          ...base,
          distanceKm: minDist,
          hasValidCoordinates: hasValidCoords,
          primaryHospital,
        };
      });

      if (preference === 'DISTANCE' && referenceLocation) {
        doctorsAll.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
      } else {
        doctorsAll.sort((a, b) => a.fullName.localeCompare(b.fullName));
      }

      const totalDoctors = doctorsAll.length;
      const start = (page - 1) * limit;
      const doctors = doctorsAll.slice(start, start + limit);

      const payload: DoctorDiscoveryResult = {
        preference,
        appliedFilters: filters,
        referenceLocation,
        doctors,
        hospitals,
        counts: {
          doctors: totalDoctors,
          hospitals: hospitals.length,
          excludedForMissingCoordinates,
        },
        pagination: {
          page,
          limit,
          totalDoctors,
          totalPages: Math.max(1, Math.ceil(totalDoctors / limit)),
        },
        message,
      };

      sendSuccess(res, 200, 'Doctor discovery completed.', payload);
    } catch (err) {
      next(err);
    }
  },
);

router.get('/specialties', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const specialties = await DoctorModel.distinct('specialty', { isActive: true });
    sendSuccess(res, 200, 'Doctor specialties retrieved.', {
      items: (specialties as string[]).sort(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 20), 1), 50);
    const filter: Record<string, unknown> = { isActive: true };

    if (req.query.q && typeof req.query.q === 'string') {
      const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
      filter.$or = [{ fullName: rx }, { specialty: rx }, { city: rx }];
    }
    if (req.query.specialty && typeof req.query.specialty === 'string') {
      filter.specialty = new RegExp(escapeRegex(req.query.specialty.trim()), 'i');
    }
    if (req.query.city && typeof req.query.city === 'string') {
      filter.city = new RegExp(`^${escapeRegex(req.query.city.trim())}$`, 'i');
    }
    if (req.query.hospitalId && typeof req.query.hospitalId === 'string') {
      filter.hospitalIds = req.query.hospitalId.trim();
    }

    const [docs, total] = await Promise.all([
      DoctorModel.find(filter)
        .populate('hospitalIds', 'name')
        .sort({ fullName: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      DoctorModel.countDocuments(filter),
    ]);

    sendSuccess(res, 200, 'Doctors retrieved.', {
      items: docs.map((d) => serializeDoctor(d as unknown as Record<string, unknown>)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!id || !mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid doctor ID.');
    }
    const doc = await DoctorModel.findById(id).populate('hospitalIds', 'name').lean();
    if (!doc || !doc.isActive) throw new AppError(404, 'Doctor not found.');
    sendSuccess(res, 200, 'Doctor retrieved.', {
      doctor: serializeDoctor(doc as unknown as Record<string, unknown>),
    });
  } catch (err) {
    next(err);
  }
});

export const doctorsRouter = router;
