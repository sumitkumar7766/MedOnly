import { Router, type NextFunction, type Request, type Response } from 'express';
import { DoctorModel } from '../../models/Doctor.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';

const router = Router();

function serializeDoctor(d: Record<string, unknown>) {
  const hospitals = Array.isArray(d.hospitalIds) ? d.hospitalIds : [];
  return {
    id: String(d._id),
    fullName: d.fullName,
    profileImage: d.profileImage,
    specialty: d.specialty,
    qualifications: d.qualifications ?? [],
    experienceYears: d.experienceYears ?? null,
    hospitalIds: hospitals.map((h: unknown) =>
      typeof h === 'object' && h !== null && '_id' in h ? String((h as { _id: unknown })._id) : String(h),
    ),
    hospitalNames: hospitals
      .filter((h: unknown): h is { name: string } => typeof h === 'object' && h !== null && 'name' in h)
      .map((h) => h.name),
    consultationAddress: d.consultationAddress,
    city: d.city,
    state: d.state,
    consultationType: d.consultationType ?? ['IN_PERSON'],
    languages: d.languages ?? [],
    consultationFee: d.consultationFee ?? null,
    registrationNumber: d.registrationNumber,
    provenance: d.provenance,
  };
}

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
      const rx = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: rx }, { specialty: rx }, { city: rx }];
    }
    if (req.query.specialty && typeof req.query.specialty === 'string') {
      filter.specialty = new RegExp(req.query.specialty.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    if (req.query.city && typeof req.query.city === 'string') {
      filter.city = new RegExp(`^${req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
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
    const doc = await DoctorModel.findById(req.params.id).populate('hospitalIds', 'name').lean();
    if (!doc || !doc.isActive) throw new AppError(404, 'Doctor not found.');
    sendSuccess(res, 200, 'Doctor retrieved.', {
      doctor: serializeDoctor(doc as unknown as Record<string, unknown>),
    });
  } catch (err) {
    next(err);
  }
});

export const doctorsRouter = router;
