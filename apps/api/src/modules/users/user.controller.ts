import type { NextFunction, Request, Response } from 'express';
import { UserModel } from '../../models/User.model';
import { SessionModel } from '../../models/Session.model';
import { NotificationModel } from '../../models/Notification.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { hashPassword, verifyPassword } from '../../utils/password';

export async function getProfileController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await UserModel.findById(req.user!.id);
    if (!user) throw new AppError(404, 'User not found.');
    sendSuccess(res, 200, 'Profile retrieved.', { user: user.toPublicUser() });
  } catch (err) {
    next(err);
  }
}

export async function updateProfileController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await UserModel.findById(req.user!.id);
    if (!user) throw new AppError(404, 'User not found.');

    const {
      fullName,
      phone,
      dateOfBirth,
      gender,
      address,
      city,
      state,
      pincode,
      notificationPreferences,
    } = req.body;

    if (fullName !== undefined) user.fullName = fullName;
    if (phone !== undefined) user.phone = phone || undefined;
    if (dateOfBirth !== undefined) user.dateOfBirth = new Date(dateOfBirth);
    if (gender !== undefined) user.gender = gender;
    if (address !== undefined) user.address = address;
    if (city !== undefined) user.city = city;
    if (state !== undefined) user.state = state;
    if (pincode !== undefined) user.pincode = pincode;
    if (notificationPreferences !== undefined) {
      user.notificationPreferences = {
        ...user.notificationPreferences,
        ...notificationPreferences,
      };
    }

    await user.save();
    sendSuccess(res, 200, 'Profile updated successfully.', { user: user.toPublicUser() });
  } catch (err) {
    next(err);
  }
}

export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await UserModel.findById(req.user!.id).select('+passwordHash');
    if (!user) throw new AppError(404, 'User not found.');

    const valid = await verifyPassword(req.body.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError(400, 'Current password is incorrect.');
    }

    user.passwordHash = await hashPassword(req.body.newPassword);
    await user.save();

    await SessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );

    await NotificationModel.create({
      userId: user._id,
      category: 'SECURITY',
      title: 'Password changed',
      message: 'Your password was updated. Active sessions have been signed out for security.',
    });

    sendSuccess(res, 200, 'Password changed successfully. Please sign in again.');
  } catch (err) {
    next(err);
  }
}

export async function deleteAccountController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await UserModel.findById(req.user!.id);
    if (!user) throw new AppError(404, 'User not found.');

    user.isActive = false;
    await user.save();

    await SessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );

    sendSuccess(res, 200, 'Account deactivated and active sessions revoked.');
  } catch (err) {
    next(err);
  }
}
