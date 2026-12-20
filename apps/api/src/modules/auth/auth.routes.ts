import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authLimiter, forgotPasswordLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import {
  forgotPasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
  resetPasswordController,
} from './auth.controller';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.validation';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), registerController);
router.post('/login', authLimiter, validate({ body: loginSchema }), loginController);
router.post('/refresh', validate({ body: refreshSchema }), refreshController);
router.post('/logout', logoutController);
router.get('/me', authenticate, meController);
router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPasswordController,
);
router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordController,
);

export const authRouter = router;
