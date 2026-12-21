import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { UserModel } from '../models/User.model';
import { HospitalModel } from '../models/Hospital.model';
import { DoctorModel } from '../models/Doctor.model';
import { TreatmentCostRecordModel } from '../models/TreatmentCostRecord.model';
import { DiagnosticCostRecordModel } from '../models/Diagnostic.model';
import { MedicineProductModel } from '../models/Medicine.model';
import { DataSourceModel } from '../models/DataSource.model';
import { MedicalBillModel, BillItemModel, BillFindingModel } from '../models/MedicalBill.model';
import { BudgetModel } from '../models/Budget.model';
import { ConversationModel } from '../models/Conversation.model';
import { MessageModel } from '../models/Message.model';
import { SavedItemModel } from '../models/SavedItem.model';
import { NotificationModel } from '../models/Notification.model';
import { AdminAuditLogModel } from '../models/AdminAuditLog.model';

async function cleanup() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo cleanup in production!');
  }

  await connectDatabase();
  console.log('🧹 Cleaning up ONLY tagged Bhopal synthetic demo records...');

  const demoUsers = await UserModel.find({ email: /^demo\.bhopal\.\d+@example\.com$/ }).select('_id').lean();
  const demoUserIds = demoUsers.map((u) => u._id);

  const demoBills = await MedicalBillModel.find({ storageKey: /^demo\/bhopal\// }).select('_id').lean();
  const demoBillIds = demoBills.map((b) => b._id);

  const demoConvs = await ConversationModel.find({ 'contextState.demoSeed': 'BHOPAL_V1' }).select('_id').lean();
  const demoConvIds = demoConvs.map((c) => c._id);

  await Promise.all([
    BillItemModel.deleteMany({ billId: { $in: demoBillIds } }),
    BillFindingModel.deleteMany({ billId: { $in: demoBillIds } }),
    MedicalBillModel.deleteMany({ _id: { $in: demoBillIds } }),
    MessageModel.deleteMany({ conversationId: { $in: demoConvIds } }),
    ConversationModel.deleteMany({ _id: { $in: demoConvIds } }),
    BudgetModel.deleteMany({ userId: { $in: demoUserIds }, budgetName: /\(Demo/ }),
    SavedItemModel.deleteMany({ userId: { $in: demoUserIds } }),
    NotificationModel.deleteMany({ title: /^\[DEMO\]/ }),
    TreatmentCostRecordModel.deleteMany({ 'provenance.sourceName': /MedOnly Bhopal Demo Seed/ }),
    DiagnosticCostRecordModel.deleteMany({ 'provenance.sourceName': /MedOnly Bhopal Demo Seed/ }),
    MedicineProductModel.deleteMany({ 'provenance.sourceName': /\[DEMO\]/ }),
    DataSourceModel.deleteMany({ name: /^\[DEMO\]/ }),
    DoctorModel.deleteMany({ 'provenance.sourceName': /MedOnly Bhopal Demo Seed/ }),
    HospitalModel.deleteMany({ 'provenance.sourceName': /MedOnly Bhopal Demo Seed/ }),
    AdminAuditLogModel.deleteMany({ 'metadata.demoSeed': 'BHOPAL_V1' }),
    UserModel.deleteMany({ _id: { $in: demoUserIds } }),
  ]);

  console.log('✅ Demo cleanup complete. Genuine accounts and data untouched.');
  await disconnectDatabase();
}

cleanup().catch((err) => {
  console.error('❌ Cleanup failed:', err);
  process.exit(1);
});
