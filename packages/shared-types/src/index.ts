export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: ApiErrorDetail[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedData<T> {
  items: T[];
  pagination: PaginationMeta;
}

// ============================================================================
// Authentication & User Management
// ============================================================================
export type UserRole = 'PATIENT' | 'HOSPITAL_ADMIN' | 'HOSPITAL_STAFF' | 'ADMIN';
export type PreferredLanguage = 'en' | 'hi' | 'bn' | 'mr' | 'ta';
export type HospitalMembershipRole =
  | 'HOSPITAL_ADMIN'
  | 'HOSPITAL_MANAGER'
  | 'HOSPITAL_DATA_MANAGER'
  | 'HOSPITAL_VIEWER';
export type HospitalApplicationStatus =
  | 'DRAFT'
  | 'EMAIL_VERIFICATION_PENDING'
  | 'MOBILE_VERIFICATION_PENDING'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'NEEDS_CORRECTION'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';

export interface NotificationPreferences {
  inApp: boolean;
  email: boolean;
  billUpdates: boolean;
  budgetAlerts: boolean;
  securityAlerts: boolean;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  profileImage?: string;
  dateOfBirth?: string;
  gender?: Gender;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  preferredLanguage?: PreferredLanguage;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface AuthPayload {
  user: PublicUser;
  accessToken: string;
  refreshToken?: string;
  expiresIn: string;
}

// ============================================================================
// Notifications
// ============================================================================
export type NotificationCategory =
  | 'BILL_STATUS'
  | 'BUDGET'
  | 'SAVED_ITEM'
  | 'SECURITY'
  | 'ACCOUNT'
  | 'SYSTEM';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

// ============================================================================
// Verification & Data Provenance
// ============================================================================
export type VerificationStatus =
  | 'VERIFIED'
  | 'HOSPITAL_PUBLISHED'
  | 'PROVIDER_ESTIMATE'
  | 'HISTORICAL'
  | 'UNVERIFIED'
  | 'DEMO_ILLUSTRATIVE';

export interface DataProvenance {
  sourceName: string;
  sourceType: string;
  sourceUrl?: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt?: string | null;
  lastUpdatedAt: string;
}

// ============================================================================
// AI Healthcare Assistant & Symptom Navigation
// ============================================================================
export type ChatRole = 'user' | 'assistant' | 'system';
export type SafetyLevel = 'NORMAL' | 'URGENT' | 'EMERGENCY';
export type AiLanguage = 'english' | 'hindi' | 'hinglish';
export type AiIntent =
  | 'EMERGENCY'
  | 'SYMPTOM_NAVIGATION'
  | 'HOSPITAL_DISCOVERY'
  | 'HOSPITAL_COMPARISON'
  | 'DOCTOR_DISCOVERY'
  | 'COST_ESTIMATION'
  | 'DIAGNOSTICS'
  | 'BILL_EXPLANATION'
  | 'MEDICINE_COMPARISON'
  | 'BUDGET_GUIDANCE'
  | 'SAVED_HOSPITALS'
  | 'VISIT_PREPARATION'
  | 'MEDICATION_SAFETY'
  | 'DIAGNOSIS_BOUNDARY'
  | 'GENERAL_GUIDANCE';

export type AffordabilityTier =
  | 'MORE_AFFORDABLE'
  | 'MID_RANGE'
  | 'HIGHER_ESTIMATED_COST'
  | 'UNAVAILABLE';

export interface SafetyMetadata {
  level: SafetyLevel;
  triggeredRules: string[];
  notice: string | null;
}

export interface SpecialtySuggestion {
  specialty: string;
  reason: string;
  urgencyHint: SafetyLevel;
}

export interface AiGuidanceOption {
  title: string;
  description: string;
  affordabilityTier?: AffordabilityTier;
}

export interface AiGuidanceBlock {
  summary: string;
  options: AiGuidanceOption[];
  considerations: string[];
  nextSteps: string[];
}

export interface AiHospitalResultCard {
  id: string;
  name: string;
  hospitalType: string;
  city: string;
  state: string;
  locality?: string;
  address: string;
  distanceKm?: number | null;
  specialties: string[];
  facilities: string[];
  emergencyAvailable: boolean;
  phone?: string;
  directionsUrl?: string | null;
  verificationStatus: VerificationStatus | string;
  sourceName: string;
  lastVerifiedAt?: string | null;
  affordabilityTier?: AffordabilityTier;
  estimatedMinCost?: number | null;
  estimatedMaxCost?: number | null;
  roomCategory?: RoomCategory | null;
  treatmentName?: string | null;
  missingInformation?: string[];
}

export interface AiCostResultCard {
  treatmentName: string;
  hospitalName?: string | null;
  city: string;
  roomCategory: RoomCategory | string;
  minimumCost: number | null;
  maximumCost: number | null;
  currency: string;
  pricingType?: string | null;
  scope: string;
  affordabilityTier?: AffordabilityTier;
  excludedComponents?: string[];
  verificationStatus?: string;
  lastVerifiedAt?: string | null;
  limitations?: string[];
}

export interface AiDoctorResultCard {
  id: string;
  fullName: string;
  specialty: string;
  qualifications: string[];
  experienceYears?: number | null;
  hospitalNames: string[];
  city: string;
  state: string;
  consultationType: string[];
  consultationFee?: number | null;
  languages: string[];
  verificationStatus: string;
  sourceName: string;
}

export interface AiMedicineResultCard {
  brandName: string;
  genericName: string;
  dosageForm: string;
  route: string;
  releaseType: string;
  packSize: number;
  packUnit: string;
  price: number | null;
  currency: string;
  isEquivalent?: boolean;
  potentialSavingsPercent?: number | null;
  verificationStatus: string;
  warning?: string;
}

export interface AiSourceRef {
  name: string;
  type: string;
  verificationStatus: string;
  lastUpdatedAt?: string | null;
}

export interface ConversationContextState {
  city?: string | null;
  locality?: string | null;
  pincode?: string | null;
  specialty?: string | null;
  treatment?: string | null;
  roomCategory?: RoomCategory | null;
  budgetMax?: number | null;
  hospitalType?: HospitalType | null;
  selectedHospitalIds?: string[];
  activeBillId?: string | null;
  language?: AiLanguage;
  lastIntent?: AiIntent;
}

export interface ConversationSummary {
  id: string;
  title: string;
  status: 'ACTIVE' | 'ARCHIVED';
  contextState?: ConversationContextState;
  lastMessageAt: string;
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: ChatRole;
  content: string;
  intent?: AiIntent;
  language?: AiLanguage;
  emergency?: boolean;
  safetyMetadata: SafetyMetadata;
  guidance?: AiGuidanceBlock | null;
  suggestedSpecialties?: SpecialtySuggestion[];
  followUpQuestions?: string[];
  hospitalResults?: AiHospitalResultCard[];
  costResults?: AiCostResultCard[];
  doctorResults?: AiDoctorResultCard[];
  medicineResults?: AiMedicineResultCard[];
  sources?: AiSourceRef[];
  limitations?: string[];
  model?: string | null;
  createdAt: string;
}

export interface AiChatResponsePayload {
  conversationId: string;
  messageId: string;
  content: string;
  answer: string; // backwards-compatible alias for content
  intent: AiIntent;
  language: AiLanguage;
  emergency: boolean;
  safetyMetadata: SafetyMetadata;
  guidance?: AiGuidanceBlock | null;
  suggestedSpecialties: SpecialtySuggestion[];
  followUpQuestions: string[];
  hospitalResults: AiHospitalResultCard[];
  costResults: AiCostResultCard[];
  doctorResults: AiDoctorResultCard[];
  medicineResults: AiMedicineResultCard[];
  sources: AiSourceRef[];
  limitations: string[];
  contextState?: ConversationContextState;
  model?: string | null;
}

export interface AiStatusPayload {
  serviceReachable: boolean;
  llmConfigured: boolean;
  provider: string;
  model: string | null;
  fallbackModel: string | null;
  streamingSupported: boolean;
  toolsEnabled: string[];
}

export interface SymptomNavigationResult {
  symptoms: string[];
  safetyLevel: SafetyLevel;
  safetyNotice: string | null;
  suggestedSpecialties: SpecialtySuggestion[];
  followUpQuestions: string[];
  disclaimer: string;
}

// ============================================================================
// Hospitals, Doctors & Saved Items
// ============================================================================
export type HospitalType =
  | 'GOVERNMENT'
  | 'PRIVATE'
  | 'TRUST_CHARITABLE'
  | 'CLINIC'
  | 'DIAGNOSTIC_CENTER';

export interface GeoLocation {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

export interface HospitalSummary {
  id: string;
  name: string;
  hospitalType: HospitalType;
  address: string;
  locality?: string;
  city: string;
  state: string;
  pincode?: string;
  location?: GeoLocation;
  distanceKm?: number | null;
  specialties: string[];
  facilities: string[];
  emergencyAvailable: boolean;
  phone?: string;
  website?: string;
  verifiedRating?: number | null;
  provenance: DataProvenance;
}

export interface DoctorSummary {
  id: string;
  fullName: string;
  profileImage?: string;
  specialty: string;
  qualifications: string[];
  experienceYears?: number | null;
  hospitalIds: string[];
  hospitalNames?: string[];
  consultationAddress?: string;
  city: string;
  state: string;
  consultationType: ('IN_PERSON' | 'TELECONSULT')[];
  languages: string[];
  consultationFee?: number | null;
  registrationNumber?: string;
  provenance: DataProvenance;
}

export type SavedItemType = 'HOSPITAL' | 'DOCTOR';

export interface SavedItemSummary {
  id: string;
  itemType: SavedItemType;
  itemId: string;
  hospital?: HospitalSummary | null;
  doctor?: DoctorSummary | null;
  createdAt: string;
}

// ============================================================================
// Medical Cost Intelligence & Budgets
// ============================================================================
export type RoomCategory =
  | 'GENERAL_WARD'
  | 'SHARED_ROOM'
  | 'PRIVATE_ROOM'
  | 'DELUXE_ROOM'
  | 'ICU';

export type PricingType =
  | 'VERIFIED_ACTUAL'
  | 'HOSPITAL_PUBLISHED'
  | 'PROVIDER_ESTIMATE'
  | 'HISTORICAL'
  | 'ESTIMATED'
  | 'DEMO_ILLUSTRATIVE';

export type CostComponentName =
  | 'CONSULTATION'
  | 'DOCTOR_FEES'
  | 'HOSPITAL_CHARGES'
  | 'PROCEDURE_CHARGES'
  | 'OPERATION_THEATRE'
  | 'ROOM_CHARGES'
  | 'NURSING_CHARGES'
  | 'MEDICINES'
  | 'DIAGNOSTIC_TESTS'
  | 'CONSUMABLES'
  | 'ANESTHESIA'
  | 'ICU'
  | 'OTHER_CHARGES';

export interface CostComponent {
  name: CostComponentName;
  label: string;
  minimumAmount: number;
  maximumAmount: number;
  quantity: number;
  unit?: string;
  mandatory: boolean;
  description?: string;
}

export interface TreatmentSummary {
  id: string;
  code: string;
  name: string;
  category: string;
  specialty: string;
  description: string;
  clinicalContext?: string;
  typicalComponents: CostComponentName[];
  isActive: boolean;
  updatedAt: string;
}

export interface DiagnosticTestSummary {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string;
  sampleType?: string;
  isActive: boolean;
}

export interface CostEstimateResult {
  available: boolean;
  reason?: string;
  treatmentId: string;
  treatmentName: string;
  city: string;
  hospitalId?: string | null;
  hospitalName?: string | null;
  roomCategory: RoomCategory;
  minimumCost: number | null;
  maximumCost: number | null;
  currency: string;
  pricingType: PricingType | null;
  scope: 'HOSPITAL_SPECIFIC' | 'REGIONAL_RANGE' | 'UNAVAILABLE';
  costComponents: CostComponent[];
  excludedComponents: string[];
  dataQuality: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT';
  sourceInformation: DataProvenance[];
  lastVerifiedAt: string | null;
  limitations: string[];
  disclaimer: string;
}

export interface HospitalCostComparisonItem {
  hospitalId: string;
  hospitalName: string;
  hospitalType: HospitalType;
  city: string;
  roomCategory: RoomCategory;
  available: boolean;
  minimumCost: number | null;
  maximumCost: number | null;
  currency: string;
  pricingType: PricingType | null;
  includedComponents: CostComponentName[];
  excludedComponents: string[];
  sourceInformation: DataProvenance[];
  lastVerifiedAt: string | null;
  incompleteDataWarning?: string | null;
}

export type BudgetExpenseCategory =
  | 'CONSULTATION'
  | 'DIAGNOSTICS'
  | 'TREATMENT'
  | 'HOSPITALIZATION'
  | 'MEDICINES'
  | 'FOLLOW_UP'
  | 'OTHER';

export interface BudgetExpenseItem {
  id: string;
  category: BudgetExpenseCategory;
  title: string;
  plannedAmount: number;
  actualAmount: number;
  status: 'PLANNED' | 'PAID' | 'CANCELLED';
  notes?: string;
  expenseDate: string;
}

export interface BudgetSummary {
  id: string;
  budgetName: string;
  currency: string;
  plannedAmount: number;
  actualAmount: number;
  totalPlannedExpenses: number;
  totalActualExpenses: number;
  remainingBudget: number;
  utilizationPercent: number;
  startDate: string;
  endDate?: string;
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  expenses: BudgetExpenseItem[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Medical Bill Analyzer
// ============================================================================
export type BillProcessingStatus =
  | 'UPLOADED'
  | 'QUEUED'
  | 'PROCESSING'
  | 'OCR_COMPLETED'
  | 'EXTRACTION_COMPLETED'
  | 'ANALYSIS_COMPLETED'
  | 'FAILED';

export type BillChargeCategory =
  | 'ROOM_CHARGES'
  | 'CONSULTATION'
  | 'DOCTOR_FEES'
  | 'NURSING_CHARGES'
  | 'MEDICINES'
  | 'PHARMACY'
  | 'DIAGNOSTIC_TESTS'
  | 'LABORATORY'
  | 'IMAGING'
  | 'OPERATION_THEATRE'
  | 'SURGERY'
  | 'ANESTHESIA'
  | 'MEDICAL_EQUIPMENT'
  | 'CONSUMABLES'
  | 'ICU'
  | 'PROCEDURES'
  | 'TAXES'
  | 'DISCOUNTS'
  | 'OTHER_CHARGES'
  | 'UNCLASSIFIED';

export type FindingSeverity = 'INFORMATION' | 'LOW' | 'MEDIUM' | 'HIGH';

export type DuplicateReviewStatus =
  | 'POSSIBLE_DUPLICATE'
  | 'NEEDS_REVIEW'
  | 'CONFIRMED_DUPLICATE'
  | 'NOT_DUPLICATE';

export interface BillItemSummary {
  id: string;
  billId: string;
  originalDescription: string;
  normalizedDescription: string;
  category: BillChargeCategory;
  quantity: number | null;
  unit?: string;
  unitPrice: number | null;
  totalAmount: number | null;
  discount: number | null;
  tax: number | null;
  pageNumber: number | null;
  extractionConfidence: number | null;
  classificationSource: 'RULE_BASED' | 'AI_FALLBACK' | 'MANUAL';
  reviewStatus: 'AUTO' | 'REVIEWED' | 'CORRECTED' | 'UNREADABLE';
}

export interface BillFindingSummary {
  id: string;
  billId: string;
  billItemIds: string[];
  findingType:
    | 'POSSIBLE_DUPLICATE'
    | 'ARITHMETIC_MISMATCH'
    | 'HIGH_QUANTITY'
    | 'NEGATIVE_VALUE'
    | 'TAX_DISCREPANCY'
    | 'UNCLASSIFIED_ITEM'
    | 'PRICE_OUTLIER'
    | 'LOW_CONFIDENCE';
  severity: FindingSeverity;
  description: string;
  reason: string;
  evidence: string;
  amountInvolved: number | null;
  detectionMethod: 'DETERMINISTIC' | 'RULE_SIMILARITY' | 'REFERENCE_COMPARISON';
  confidence: number | null;
  reviewStatus: DuplicateReviewStatus;
  suggestedAction: string;
  createdAt: string;
}

export interface BillArithmeticValidation {
  calculatedSubtotal: number | null;
  printedSubtotal: number | null;
  subtotalDifference: number | null;
  calculatedFinalAmount: number | null;
  printedFinalAmount: number | null;
  finalDifference: number | null;
  outstandingCalculated: number | null;
  printedOutstanding: number | null;
  status: 'MATCH' | 'DISCREPANCY' | 'INSUFFICIENT_DATA';
  explanation: string;
}

export interface BillSummary {
  id: string;
  originalFileName: string;
  fileType: string;
  fileSize: number;
  pageCount: number | null;
  billNumber?: string | null;
  invoiceDate?: string | null;
  admissionDate?: string | null;
  dischargeDate?: string | null;
  patientName?: string | null;
  hospitalName?: string | null;
  currency: string;
  printedSubtotal: number | null;
  printedTax: number | null;
  printedDiscount: number | null;
  printedTotal: number | null;
  amountPaid: number | null;
  outstandingAmount: number | null;
  processingStatus: BillProcessingStatus;
  ocrProviderUsed?: string | null;
  processingError?: string | null;
  arithmeticValidation?: BillArithmeticValidation | null;
  aiExplanation?: string | null;
  disclaimer: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Medicine Cost Optimization
// ============================================================================
export interface MedicineIngredient {
  name: string;
  strength: string;
  unit: string;
}

export interface MedicineProductSummary {
  id: string;
  medicineId: string;
  brandName: string;
  genericName: string;
  activeIngredients: MedicineIngredient[];
  dosageForm: string;
  route: string;
  releaseType: string;
  isCombination: boolean;
  narrowTherapeuticIndex: boolean;
  packSize: number;
  packUnit: string;
  manufacturer: string;
  regulatoryCode?: string;
  price: number | null;
  currency: string;
  pharmacyProvider?: string;
  inStock: boolean | null;
  provenance: DataProvenance;
}

export interface MedicineComparisonResult {
  comparable: boolean;
  incompatibilityReasons: string[];
  referenceProduct: MedicineProductSummary;
  alternatives: Array<{
    product: MedicineProductSummary;
    perUnitPrice: number | null;
    referencePerUnitPrice: number | null;
    potentialSavingsAmount: number | null;
    potentialSavingsPercent: number | null;
    assumption: string;
  }>;
  safetyWarnings: string[];
  disclaimer: string;
}

// ============================================================================
// Admin & System Health
// ============================================================================
export interface IntegrationStatusItem {
  name: string;
  category: 'DATABASE' | 'LLM' | 'OCR' | 'STORAGE' | 'EMAIL' | 'HOSPITAL_DATA' | 'PHARMACY_DATA';
  configured: boolean;
  provider: string;
  statusMessage: string;
}

export interface AdminOverviewStats {
  totalPatients: number;
  totalAdmins: number;
  activeUsers: number;
  totalHospitals: number;
  verifiedHospitals: number;
  totalDoctors: number;
  totalTreatments: number;
  totalTreatmentPrices: number;
  totalMedicines: number;
  totalBillsAnalyzed: number;
  unverifiedRecords: number;
  integrations: IntegrationStatusItem[];
}
