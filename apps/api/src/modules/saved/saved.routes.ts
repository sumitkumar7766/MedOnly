import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { SavedItemModel } from '../../models/SavedItem.model';
import { HospitalModel } from '../../models/Hospital.model';
import { DoctorModel } from '../../models/Doctor.model';
import { MedicineProductModel } from '../../models/Medicine.model';
import { serializeMedicineProduct } from '../medicines/medicineEquivalenceService';
import { AppError, sendSuccess } from '../../utils/apiResponse';

const router = Router();
router.use(authenticate);

const addSavedSchema = z.object({
  itemType: z.enum(['HOSPITAL', 'DOCTOR', 'MEDICINE']),
  itemId: z.string().min(12),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { userId: req.user!.id };
    if (
      req.query.type === 'HOSPITAL' ||
      req.query.type === 'DOCTOR' ||
      req.query.type === 'MEDICINE'
    ) {
      filter.itemType = req.query.type;
    }

    const savedDocs = await SavedItemModel.find(filter).sort({ createdAt: -1 }).lean();
    const hospitalIds = savedDocs.filter((s) => s.itemType === 'HOSPITAL').map((s) => s.itemId);
    const doctorIds = savedDocs.filter((s) => s.itemType === 'DOCTOR').map((s) => s.itemId);
    const medicineIds = savedDocs.filter((s) => s.itemType === 'MEDICINE').map((s) => s.itemId);

    const [hospitals, doctors, medicines] = await Promise.all([
      hospitalIds.length ? HospitalModel.find({ _id: { $in: hospitalIds } }).lean() : [],
      doctorIds.length ? DoctorModel.find({ _id: { $in: doctorIds } }).lean() : [],
      medicineIds.length ? MedicineProductModel.find({ _id: { $in: medicineIds } }) : [],
    ]);

    const hospitalMap = new Map(hospitals.map((h) => [h._id.toString(), h]));
    const doctorMap = new Map(doctors.map((d) => [d._id.toString(), d]));
    const medicineMap = new Map(medicines.map((m) => [m._id.toString(), serializeMedicineProduct(m)]));

    const items = savedDocs.map((s) => {
      const idStr = s.itemId.toString();
      const h = s.itemType === 'HOSPITAL' ? hospitalMap.get(idStr) : null;
      const d = s.itemType === 'DOCTOR' ? doctorMap.get(idStr) : null;
      const m = s.itemType === 'MEDICINE' ? medicineMap.get(idStr) : null;
      return {
        id: s._id.toString(),
        itemType: s.itemType,
        itemId: idStr,
        hospital: h ? { ...h, id: h._id.toString() } : null,
        doctor: d ? { ...d, id: d._id.toString(), hospitalIds: d.hospitalIds.map(String) } : null,
        medicine: m ?? null,
        createdAt: s.createdAt.toISOString(),
      };
    });

    sendSuccess(res, 200, 'Saved items retrieved.', { items });
  } catch (err) {
    next(err);
  }
});

router.post('/', validate({ body: addSavedSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { itemType, itemId } = req.body;
    const exists =
      itemType === 'HOSPITAL'
        ? await HospitalModel.exists({ _id: itemId, isActive: true })
        : itemType === 'DOCTOR'
          ? await DoctorModel.exists({ _id: itemId, isActive: true })
          : await MedicineProductModel.exists({ _id: itemId, isActive: true });

    if (!exists) {
      const label = itemType === 'HOSPITAL' ? 'Hospital' : itemType === 'DOCTOR' ? 'Doctor' : 'Medicine';
      throw new AppError(404, `${label} not found.`);
    }

    const doc = await SavedItemModel.findOneAndUpdate(
      { userId: req.user!.id, itemType, itemId },
      { $setOnInsert: { userId: req.user!.id, itemType, itemId } },
      { upsert: true, new: true },
    );

    sendSuccess(res, 201, 'Saved successfully.', {
      id: doc._id.toString(),
      itemType: doc.itemType,
      itemId: doc.itemId.toString(),
      createdAt: doc.createdAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await SavedItemModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!deleted) throw new AppError(404, 'Saved item not found.');
    sendSuccess(res, 200, 'Removed from saved items.');
  } catch (err) {
    next(err);
  }
});

export const savedItemsRouter = router;
