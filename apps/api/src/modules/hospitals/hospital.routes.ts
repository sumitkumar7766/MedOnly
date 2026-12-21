import { Router, type NextFunction, type Request, type Response } from 'express';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';

const router = Router();

function serializeHospital(h: Record<string, unknown>, distanceKm: number | null = null) {
  const loc = h.location as { type?: string; coordinates?: number[] } | undefined;
  const coords = Array.isArray(loc?.coordinates) && loc!.coordinates.length === 2 ? loc!.coordinates : null;
  const latitude = typeof h.latitude === 'number' ? h.latitude : coords ? coords[1] : null;
  const longitude = typeof h.longitude === 'number' ? h.longitude : coords ? coords[0] : null;
  return {
    id: String(h._id),
    name: h.name,
    hospitalType: h.hospitalType,
    address: h.address,
    locality: h.locality,
    city: h.city,
    state: h.state,
    pincode: h.pincode,
    location: loc,
    latitude,
    longitude,
    geolocationMetadata: h.geolocationMetadata ?? null,
    distanceKm,
    specialties: h.specialties ?? [],
    facilities: h.facilities ?? [],
    emergencyAvailable: Boolean(h.emergencyAvailable),
    phone: h.phone,
    website: h.website,
    verifiedRating: h.verifiedRating ?? null,
    publicationStatus: h.publicationStatus ?? 'PUBLISHED',
    provenance: h.provenance,
  };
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

router.get('/specialties', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const specialties = await HospitalModel.distinct('specialties', { isActive: true });
    sendSuccess(res, 200, 'Hospital specialties retrieved.', {
      items: (specialties as string[]).sort(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/map', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = {
      isActive: true,
      publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] },
      'location.coordinates.1': { $exists: true },
    };
    if (req.query.city && typeof req.query.city === 'string') {
      filter.city = new RegExp(`^${req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }
    if (req.query.specialty && typeof req.query.specialty === 'string') {
      filter.specialties = new RegExp(req.query.specialty.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    if (req.query.hospitalType && typeof req.query.hospitalType === 'string') {
      filter.hospitalType = req.query.hospitalType.trim().toUpperCase();
    }

    const originLat = Number(req.query.latitude ?? req.query.lat);
    const originLng = Number(req.query.longitude ?? req.query.lng);
    const hasOrigin =
      Number.isFinite(originLat) &&
      Number.isFinite(originLng) &&
      originLat >= -90 &&
      originLat <= 90 &&
      originLng >= -180 &&
      originLng <= 180;

    const docs = await HospitalModel.find(filter)
      .select('name hospitalType locality city state pincode address location latitude longitude geolocationMetadata specialties facilities emergencyAvailable provenance')
      .limit(200)
      .lean();

    const items = docs.map((h) => {
      const coords = h.location?.coordinates;
      const dist = hasOrigin && coords ? haversineKm(originLat, originLng, coords[1], coords[0]) : null;
      return serializeHospital(h as unknown as Record<string, unknown>, dist);
    });

    if (hasOrigin) {
      items.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }

    sendSuccess(res, 200, 'Hospital map markers retrieved.', {
      defaultCenter: { latitude: 23.225, longitude: 77.434 },
      distanceType: 'STRAIGHT_LINE',
      routingConfigured: false,
      items,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/compare', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ids = Array.isArray(req.body?.hospitalIds) ? req.body.hospitalIds.slice(0, 4) : [];
    if (ids.length < 2) {
      throw new AppError(400, 'Select between 2 and 4 hospitals to compare.');
    }
    const originLat = Number(req.body?.latitude);
    const originLng = Number(req.body?.longitude);
    const hasOrigin =
      Number.isFinite(originLat) && Number.isFinite(originLng) && originLat >= -90 && originLat <= 90 && originLng >= -180 && originLng <= 180;

    const docs = await HospitalModel.find({
      _id: { $in: ids },
      isActive: true,
      publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] },
    }).lean();

    const items = await Promise.all(
      docs.map(async (h) => {
        const coords = h.location?.coordinates;
        const dist = hasOrigin && coords ? haversineKm(originLat, originLng, coords[1], coords[0]) : null;
        const [doctorFees, costRanges] = await Promise.all([
          DoctorModel.find({ hospitalIds: h._id, isActive: true, consultationFee: { $ne: null } })
            .select('consultationFee')
            .lean(),
          TreatmentCostRecordModel.find({ hospitalId: h._id, isActive: true })
            .select('minimumCost maximumCost pricingType')
            .lean(),
        ]);
        const fees = doctorFees.map((d) => Number(d.consultationFee)).filter((n) => Number.isFinite(n));
        const minFee = fees.length ? Math.min(...fees) : null;
        const maxFee = fees.length ? Math.max(...fees) : null;
        const minCost = costRanges.length ? Math.min(...costRanges.map((c) => c.minimumCost)) : null;
        const maxCost = costRanges.length ? Math.max(...costRanges.map((c) => c.maximumCost)) : null;

        return {
          ...serializeHospital(h as unknown as Record<string, unknown>, dist),
          consultationFeeRange: minFee !== null && maxFee !== null ? { min: minFee, max: maxFee } : null,
          treatmentCostRange: minCost !== null && maxCost !== null ? { min: minCost, max: maxCost } : null,
          doctorCount: doctorFees.length,
        };
      }),
    );

    sendSuccess(res, 200, 'Hospital comparison retrieved.', {
      distanceType: 'STRAIGHT_LINE',
      routingConfigured: false,
      items,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/nearby', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lat = Number(req.query.latitude ?? req.query.lat);
    const lng = Number(req.query.longitude ?? req.query.lng);
    const maxDistanceKm = Math.min(Math.max(Number(req.query.radiusKm || 15), 1), 100);
    const limit = Math.min(Math.max(Number(req.query.limit || 30), 1), 50);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new AppError(400, 'Valid latitude and longitude query parameters are required.');
    }

    const filter: Record<string, unknown> = {
      isActive: true,
      publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] },
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: maxDistanceKm * 1000,
        },
      },
    };
    if (req.query.specialty && typeof req.query.specialty === 'string') {
      filter.specialties = new RegExp(req.query.specialty.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    if (req.query.hospitalType && typeof req.query.hospitalType === 'string') {
      filter.hospitalType = req.query.hospitalType.trim().toUpperCase();
    }

    const docs = await HospitalModel.find(filter).limit(limit).lean();

    const items = docs.map((h) => {
      const coords = h.location?.coordinates;
      const dist = coords ? haversineKm(lat, lng, coords[1], coords[0]) : null;
      return serializeHospital(h as unknown as Record<string, unknown>, dist);
    });

    sendSuccess(res, 200, 'Nearby hospitals retrieved.', {
      distanceType: 'STRAIGHT_LINE',
      routingConfigured: false,
      radiusKm: maxDistanceKm,
      items,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 20), 1), 50);
    const filter: Record<string, unknown> = {
      isActive: true,
      publicationStatus: { $nin: ['DRAFT', 'UNPUBLISHED'] },
    };

    if (req.query.q && typeof req.query.q === 'string') {
      const rx = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { city: rx }, { locality: rx }, { specialties: rx }];
    }
    if (req.query.city && typeof req.query.city === 'string') {
      filter.city = new RegExp(`^${req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }
    if (req.query.pincode && typeof req.query.pincode === 'string') {
      filter.pincode = req.query.pincode.trim();
    }
    if (req.query.specialty && typeof req.query.specialty === 'string') {
      filter.specialties = new RegExp(req.query.specialty.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    if (req.query.type && typeof req.query.type === 'string') {
      filter.hospitalType = req.query.type.trim().toUpperCase();
    }
    if (req.query.emergency === 'true') {
      filter.emergencyAvailable = true;
    }

    const [docs, total] = await Promise.all([
      HospitalModel.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      HospitalModel.countDocuments(filter),
    ]);

    sendSuccess(res, 200, 'Hospitals retrieved.', {
      items: docs.map((h) => serializeHospital(h as unknown as Record<string, unknown>)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/location', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await HospitalModel.findById(req.params.id)
      .select('name address locality city state pincode location latitude longitude geolocationMetadata publicationStatus isActive')
      .lean();
    if (!doc || !doc.isActive || doc.publicationStatus === 'DRAFT' || doc.publicationStatus === 'UNPUBLISHED') {
      throw new AppError(404, 'Hospital location not found.');
    }
    const coords = doc.location?.coordinates;
    sendSuccess(res, 200, 'Hospital location retrieved.', {
      id: doc._id.toString(),
      name: doc.name,
      address: doc.address,
      locality: doc.locality,
      city: doc.city,
      state: doc.state,
      pincode: doc.pincode,
      location: doc.location ?? null,
      latitude: doc.latitude ?? (coords ? coords[1] : null),
      longitude: doc.longitude ?? (coords ? coords[0] : null),
      geolocationMetadata: doc.geolocationMetadata ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await HospitalModel.findById(req.params.id).lean();
    if (!doc || !doc.isActive) throw new AppError(404, 'Hospital not found.');
    sendSuccess(res, 200, 'Hospital retrieved.', {
      hospital: serializeHospital(doc as unknown as Record<string, unknown>),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/doctors', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctors = await DoctorModel.find({
      hospitalIds: req.params.id,
      isActive: true,
    }).lean();
    sendSuccess(res, 200, 'Hospital doctors retrieved.', {
      items: doctors.map((d) => ({
        id: d._id.toString(),
        fullName: d.fullName,
        specialty: d.specialty,
        qualifications: d.qualifications,
        experienceYears: d.experienceYears,
        hospitalIds: d.hospitalIds.map((id) => id.toString()),
        city: d.city,
        state: d.state,
        consultationType: d.consultationType,
        languages: d.languages,
        consultationFee: d.consultationFee,
        registrationNumber: d.registrationNumber,
        provenance: d.provenance,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/costs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const records = await TreatmentCostRecordModel.find({
      hospitalId: req.params.id,
      isActive: true,
    })
      .populate('treatmentId', 'name code category specialty')
      .lean();
    sendSuccess(res, 200, 'Hospital cost records retrieved.', { items: records });
  } catch (err) {
    next(err);
  }
});

export const hospitalsRouter = router;
