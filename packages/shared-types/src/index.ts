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

export type SavedItemType = 'HOSPITAL' | 'DOCTOR' | 'MEDICINE';

export interface SavedItemSummary {
  id: string;
  itemType: SavedItemType;
  itemId: string;
  hospital?: HospitalSummary | null;
  doctor?: DoctorSummary | null;
  medicine?: MedicineProductSummary | null;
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
export type EquivalenceStatus =
  | 'EXACT_EQUIVALENT'
  | 'NOT_EQUIVALENT'
  | 'INSUFFICIENT_DATA'
  | 'REQUIRES_PHARMACIST_REVIEW';

export interface MedicineIngredient {
  name: string;
  strength: string;
  unit: string;
}

export interface MedicineProductSummary {
  id: string;
  medicineId: string;
  name?: string;
  brandName: string;
  genericName: string;
  isGeneric: boolean;
  category?: string;
  description?: string;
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
  regulatoryStatus?: string;
  price: number | null;
  pricePerUnit: number | null;
  currency: string;
  pharmacyProvider?: string;
  inStock: boolean | null;
  dataSource: string;
  isDemo: boolean;
  lastUpdatedAt: string;
  provenance: DataProvenance;
}

export interface PharmacyPriceSummary {
  id: string;
  medicineId: string;
  pharmacyId?: string | null;
  pharmacyName: string;
  brandName: string;
  mrp: number | null;
  sellingPrice: number | null;
  discountPercent: number | null;
  packSize: number;
  packUnit: string;
  pricePerUnit: number | null;
  currency: string;
  availability: 'IN_STOCK' | 'OUT_OF_STOCK' | 'LIMITED' | 'UNAVAILABLE';
  source: string;
  isVerified: boolean;
  isDemo: boolean;
  purchaseUrl?: string | null;
  lastUpdatedAt: string;
}

export interface MedicinePriceHistoryPoint {
  recordedAt: string;
  mrp: number | null;
  sellingPrice: number | null;
  packSize: number;
  packUnit: string;
  pricePerUnit: number | null;
  source: string;
  isVerified: boolean;
  isDemo: boolean;
}

export interface MedicineEquivalenceEvaluation {
  status: EquivalenceStatus;
  reasons: string[];
  warnings: string[];
  normalizedSignature?: string;
}

export interface MedicinePriceOptimization {
  comparableCount: number;
  currency: string;
  packUnit: string;
  referencePackSize: number;
  lowestUnitPrice: number | null;
  highestUnitPrice: number | null;
  lowestNormalizedPackPrice: number | null;
  highestNormalizedPackPrice: number | null;
  maxSavingsAmount: number | null;
  maxSavingsPercent: number | null;
  hasVerifiedPrices: boolean;
  onlyDemoPrices: boolean;
  note: string;
}

export interface MedicineComparisonAlternative {
  product: MedicineProductSummary;
  equivalenceStatus: EquivalenceStatus;
  equivalenceReasons: string[];
  perUnitPrice: number | null;
  referencePerUnitPrice: number | null;
  normalizedPackPrice: number | null;
  potentialSavingsAmount: number | null;
  potentialSavingsPercent: number | null;
  assumption: string;
}

export interface MedicineComparisonResult {
  comparable: boolean;
  incompatibilityReasons: string[];
  rejectedCandidates?: Array<{
    productId: string;
    brandName: string;
    genericName: string;
    status: EquivalenceStatus;
    reasons: string[];
  }>;
  referenceProduct: MedicineProductSummary;
  alternatives: MedicineComparisonAlternative[];
  optimization?: MedicinePriceOptimization;
  pharmacyPrices?: PharmacyPriceSummary[];
  livePharmacyAvailable?: boolean;
  safetyWarnings: string[];
  disclaimer: string;
}

export interface MedicineFacets {
  categories: string[];
  dosageForms: string[];
  manufacturers: string[];
  strengths: string[];
  ingredients: string[];
}

// ============================================================================
// Healthcare Cost Estimator (Quick, Custom & AI-Assisted)
// ============================================================================
export type EstimateMode = 'QUICK' | 'CUSTOM' | 'AI_ASSISTED';

export type HealthcareEstimateStatus =
  | 'VERIFIED_ESTIMATE'
  | 'INDICATIVE_ESTIMATE'
  | 'USER_PROVIDED_ESTIMATE'
  | 'ILLUSTRATIVE_DEMO_ESTIMATE'
  | 'INSUFFICIENT_PRICING_DATA';

export interface HealthcareCostCategoryDef {
  id: string;
  label: string;
  subcategories: string[];
  requiresHospitalization: boolean;
}

export interface HealthcareEstimateItem {
  id?: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  source: 'DATABASE' | 'HOSPITAL_SUBMITTED' | 'USER_PROVIDED' | 'DEMO_ILLUSTRATIVE';
  notes?: string;
}

export interface HealthcareEstimateSummary {
  id: string;
  userId: string;
  mode: EstimateMode;
  serviceName: string;
  category: string;
  city: string;
  hospitalId?: string | null;
  hospitalName?: string | null;
  hospitalType: string;
  roomCategory: string;
  duration?: number | null;
  currency: string;
  items: HealthcareEstimateItem[];
  subtotal: number;
  discount: number;
  confirmedInsuranceCoverage: number;
  netEstimatedCost: number;
  outOfPocketEstimate: number;
  minimumEstimate: number | null;
  maximumEstimate: number | null;
  estimateStatus: HealthcareEstimateStatus;
  dataSources: DataProvenance[];
  excludedExpenses: string[];
  missingInformation: string[];
  aiExplanation?: string | null;
  disclaimer: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuickHealthcareEstimateResult {
  available: boolean;
  serviceName: string;
  treatmentId?: string | null;
  category: string;
  city: string;
  hospitalType: string;
  hospitalId?: string | null;
  hospitalName?: string | null;
  roomCategory: string;
  duration?: number | null;
  currency: string;
  estimateStatus: HealthcareEstimateStatus;
  minimumCost: number | null;
  maximumCost: number | null;
  midpointCost: number | null;
  costComponents: Array<{
    name: string;
    label: string;
    minimumAmount: number;
    maximumAmount: number;
    source: string;
    confidence: string;
  }>;
  excludedExpenses: string[];
  sourceInformation: DataProvenance[];
  lastUpdatedAt: string | null;
  limitations: string[];
  reason?: string;
  disclaimer: string;
}

export interface AiHealthcareEstimateResult {
  serviceName: string;
  category: string;
  city: string;
  hospitalType: string;
  roomCategory: string;
  duration: number | null;
  currency: string;
  estimateStatus: HealthcareEstimateStatus;
  costRange: {
    minimum: number | null;
    maximum: number | null;
  };
  costBreakdown: Array<{
    category: string;
    minimum: number;
    maximum: number;
    source: string;
    confidence: string;
  }>;
  suggestedExpenseCategories: string[];
  excludedExpenses: string[];
  missingInformation: string[];
  clarificationQuestion: string | null;
  explanation: string;
  sourceInformation: DataProvenance[];
  aiProvider: string;
  aiModel: string;
  disclaimer: string;
}

// ============================================================================
// Preference-Based Doctor Discovery
// ============================================================================
export type DoctorDiscoveryPreference = 'LOCATION' | 'DISTANCE' | 'SERVICES' | 'SPECIALITY';

export interface DoctorDiscoveryOptions {
  countries: string[];
  states: string[];
  cities: string[];
  localities: string[];
  services: string[];
  specialities: string[];
  distancePresetsKm: number[];
}

export interface DoctorDiscoveryHospitalItem extends HospitalSummary {
  associatedDoctorCount: number;
  hasValidCoordinates: boolean;
  latitude?: number | null;
  longitude?: number | null;
  geolocationMetadata?: { source?: string; verified?: boolean } | null;
}

export interface DoctorDiscoveryDoctorItem extends DoctorSummary {
  distanceKm: number | null;
  hasValidCoordinates: boolean;
  primaryHospital?: {
    id: string;
    name: string;
    city: string;
    locality?: string;
    hospitalType: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
}

export interface DoctorDiscoveryResult {
  preference: DoctorDiscoveryPreference;
  appliedFilters: Record<string, unknown>;
  referenceLocation: { latitude: number; longitude: number } | null;
  doctors: DoctorDiscoveryDoctorItem[];
  hospitals: DoctorDiscoveryHospitalItem[];
  counts: {
    doctors: number;
    hospitals: number;
    excludedForMissingCoordinates: number;
  };
  pagination: {
    page: number;
    limit: number;
    totalDoctors: number;
    totalPages: number;
  };
  message?: string | null;
}

// ============================================================================
// AI Medical Report Simplifier
// ============================================================================
export type MedicalReportStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'OCR_COMPLETED'
  | 'ANALYZING'
  | 'COMPLETED'
  | 'NEEDS_REVIEW'
  | 'FAILED';

export interface MedicalReportFileMeta {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  pageNumber?: number | null;
}

export interface MedicalReportTestResult {
  testName: string;
  value: string;
  unit?: string | null;
  referenceRange?: string | null;
  reportedStatus?: string | null;
  outsideReferenceRange?: boolean | null;
  simpleExplanation: string;
}

export interface MedicalReportMedicineItem {
  name: string;
  brandName?: string | null;
  genericName?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  frequency?: string | null;
  duration?: string | null;
  timing?: string | null;
  instructions?: string | null;
  needsConfirmation?: boolean;
}

export interface MedicalReportRecommendedTest {
  testName: string;
  purpose: string;
  status: 'ORDERED' | 'SUGGESTED_FOR_DISCUSSION' | 'MENTIONED';
  timing?: string | null;
  preparation?: string | null;
}

export interface MedicalReportStructuredAnalysis {
  reportOverview: {
    reportTitle: string;
    reportCategory: string;
    facilityName?: string | null;
    patientName?: string | null;
    reportDate?: string | null;
    doctorName?: string | null;
    summary: string;
    pageCount?: number | null;
  };
  symptomsMentioned: Array<{
    symptom: string;
    source: 'PATIENT_REPORTED' | 'DOCTOR_DOCUMENTED';
  }>;
  documentedDiagnosis: string[];
  medicalFindings: Array<{
    finding: string;
    findingType: 'ABNORMAL' | 'NORMAL' | 'UNCERTAIN';
    simpleExplanation: string;
  }>;
  testResults: MedicalReportTestResult[];
  prescribedMedicines: MedicalReportMedicineItem[];
  doctorInstructions: string[];
  recommendedTests: MedicalReportRecommendedTest[];
  followUpAppointments: Array<{
    detail: string;
    isExactDate: boolean;
    doctorOrSpeciality?: string | null;
  }>;
  precautions: Array<{
    instruction: string;
    source: 'DOCTOR_DOCUMENTED' | 'GENERAL_EDUCATIONAL';
  }>;
  uncertainFields: string[];
  missingInformation: string[];
  questionsForDoctor: string[];
  emergencyDetected: boolean;
  emergencyNotice?: string | null;
  disclaimer: string;
}

export interface MedicalReportCostLineItem {
  itemName: string;
  category: 'MEDICINE' | 'DIAGNOSTIC' | 'PROCEDURE' | 'CONSULTATION' | 'OTHER';
  strengthOrForm?: string | null;
  quantity?: number | null;
  unitPriceMin: number | null;
  unitPriceMax: number | null;
  totalMin: number | null;
  totalMax: number | null;
  currency: string;
  sourceName: string | null;
  verificationStatus: string;
  lastUpdatedAt: string | null;
  available: boolean;
  note?: string | null;
}

export interface MedicalReportCostSummary {
  city: string;
  currency: string;
  items: MedicalReportCostLineItem[];
  medicineTotalMin: number;
  medicineTotalMax: number;
  diagnosticTotalMin: number;
  diagnosticTotalMax: number;
  procedureTotalMin: number;
  procedureTotalMax: number;
  consultationTotalMin: number;
  consultationTotalMax: number;
  otherTotalMin: number;
  otherTotalMax: number;
  overallVerifiedMin: number | null;
  overallVerifiedMax: number | null;
  overallDemoMin: number | null;
  overallDemoMax: number | null;
  hasDemoPrices: boolean;
  hasVerifiedPrices: boolean;
  disclaimer: string;
}

export interface MedicalReportSummary {
  id: string;
  userId: string;
  title: string;
  reportType: string;
  files: MedicalReportFileMeta[];
  reportDate?: string | null;
  uploadedAt: string;
  processingStatus: MedicalReportStatus;
  ocrStatus: 'PENDING' | 'COMPLETED' | 'LOW_CONFIDENCE' | 'UNAVAILABLE' | 'FAILED';
  analysisStatus: 'PENDING' | 'COMPLETED' | 'NEEDS_REVIEW' | 'FAILED';
  selectedLanguage: string;
  userNote?: string | null;
  extractedTextAvailable: boolean;
  extractedTextPreview?: string | null;
  structuredAnalysis?: MedicalReportStructuredAnalysis | null;
  simplificationText?: string | null;
  costEstimate?: MedicalReportCostSummary | null;
  aiProvider?: string | null;
  aiModel?: string | null;
  errorMessage?: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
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
