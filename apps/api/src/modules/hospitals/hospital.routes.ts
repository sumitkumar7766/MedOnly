import { Router, type NextFunction, type Request, type Response } from 'express';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { TreatmentCostRecordModel } from '../../models/TreatmentCostRecord.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';

const router = Router();

function serializeHospital(h: Record<string, unknown>, distanceKm: number | null = null) {
  return {
    id: String(h._id),
    name: h.name,
    hospitalType: h.hospitalType,
    address: h.address,
    locality: h.locality,
    city: h.city,
    state: h.state,
    pincode: h.pincode,
    location: h.location,
    distanceKm,
    specialties: h.specialties ?? [],
    facilities: h.facilities ?? [],
    emergencyAvailable: Boolean(h.emergencyAvailable),
    phone: h.phone,
    website: h.website,
    verifiedRating: h.verifiedRating ?? null,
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

router.get('/nearby', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const maxDistanceKm = Math.min(Math.max(Number(req.query.radiusKm || 15), 1), 100);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new AppError(400, 'Valid latitude (lat) and longitude (lng) query parameters are required.');
    }

    const docs = await HospitalModel.find({
      isActive: true,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: maxDistanceKm * 1000,
        },
      },
    })
      .limit(30)
      .lean();

    const items = docs.map((h) => {
      const coords = h.location?.coordinates;
      const dist = coords ? haversineKm(lat, lng, coords[1], coords[0]) : null;
      return serializeHospital(h as unknown as Record<string, unknown>, dist);
    });

    sendSuccess(res, 200, 'Nearby hospitals retrieved.', { items });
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
