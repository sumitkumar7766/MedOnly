import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/environment';
import { UserModel } from '../models/User.model';
import { hashPassword } from '../utils/password';

/**
 * Provisions an ADMIN account strictly from environment variables.
 * Never hardcodes admin credentials in source code.
 */
async function seedAdmin(): Promise<void> {
  const name = env.ADMIN_SEED_NAME?.trim();
  const email = env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_SEED_PASSWORD;

  if (!name || !email || !password || password.length < 10) {
    throw new Error(
      'Set ADMIN_SEED_NAME, ADMIN_SEED_EMAIL, and ADMIN_SEED_PASSWORD (>=10 chars) in .env before running seed:admin.',
    );
  }

  await connectDatabase();
  try {
    const existing = await UserModel.findOne({ email });
    if (existing) {
      console.log(`Admin account already exists for ${email}. No changes made.`);
      return;
    }

    const passwordHash = await hashPassword(password);
    await UserModel.create({
      fullName: name,
      email,
      phone: env.ADMIN_SEED_PHONE?.trim() || undefined,
      passwordHash,
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
    });
    console.log(`Admin account provisioned for ${email}.`);
  } finally {
    await disconnectDatabase();
  }
}

seedAdmin().catch((err) => {
  console.error('seed:admin failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
