import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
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
router.delete('/me', deleteAccountController);

export const usersRouter = router;
