import { Router, type NextFunction, type Request, type Response } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { NotificationModel } from '../../models/Notification.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await NotificationModel.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(res, 200, 'Notifications retrieved.', {
      items: items.map((n) => ({
        id: n._id.toString(),
        category: n.category,
        title: n.title,
        message: n.message,
        isRead: n.isRead,
        link: n.link,
        createdAt: n.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { $set: { isRead: true } },
      { new: true },
    );
    if (!doc) throw new AppError(404, 'Notification not found.');
    sendSuccess(res, 200, 'Notification marked as read.');
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await NotificationModel.updateMany(
      { userId: req.user!.id, isRead: false },
      { $set: { isRead: true } },
    );
    sendSuccess(res, 200, 'All notifications marked as read.');
  } catch (err) {
    next(err);
  }
});

export const notificationsRouter = router;
