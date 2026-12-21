import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { UserModel } from '../../models/User.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import {
  changePasswordController,
  deleteAccountController,
  getProfileController,
  updateProfileController,
} from './user.controller';
import { changePasswordSchema, updateProfileSchema } from './user.validation';

const router = Router();

router.use(authenticate);

router.get('/me', getProfileController);
router.patch('/me', validate({ body: updateProfileSchema }), updateProfileController);
router.patch('/me/password', validate({ body: changePasswordSchema }), changePasswordController);
router.patch(
  '/preferences/language',
  validate({
    body: z.object({
      language: z.enum(['en', 'hi', 'bn', 'mr', 'ta']),
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await UserModel.findByIdAndUpdate(
        req.user!.id,
        { $set: { preferredLanguage: req.body.language } },
        { new: true },
      );
      if (!user) throw new AppError(404, 'User not found.');
      sendSuccess(res, 200, 'Language preference updated.', {
        preferredLanguage: user.preferredLanguage,
        user: user.toPublicUser(),
      });
    } catch (err) {
      next(err);
    }
  },
);
router.delete('/me', deleteAccountController);

export const usersRouter = router;
