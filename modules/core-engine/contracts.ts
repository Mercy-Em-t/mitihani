export type RoleType =
  | 'VERIFIED_LECTURER'
  | 'PENDING_LECTURER'
  | 'INSTITUTION_ADMIN'
  | 'PLATFORM_ADMIN'
  | 'ANALYTICS_REPORTER';

export type EnrollmentStatus = 'ACTIVE' | 'INVITED' | 'REVOKED';
export type EmbargoStatus = 'EMBARGOED' | 'UNLOCKED';
export type KycStatus = 'VERIFIED' | 'PENDING_VERIFICATION' | 'SUSPENDED' | 'REJECTED';
export type MinorConsentStatus = 'VERIFIED' | 'PENDING_GUARDIAN_OTP' | 'ADULT_EXEMPT';
export type ModerationStatus = 'FLAGGED' | 'CLEARED' | 'TAKEDOWN';
export type AdrTrack = 'ADDITIVE' | 'DEDUCTIVE' | 'REINFORCEMENT';
export type RecommendationStatus = 'OPEN' | 'SCHEDULED' | 'SHIPPED';

export interface InstitutionTenant {
  id: string;
  name: string;
  tier: 'Starter 60' | 'Academy 300' | 'Enterprise';
  seatCap: number;
  activeSeats: number;
  staffVerificationCode: string;
  monthlyKes: number;
  nextRenewalDate: string;
  lastMpesaReceipt: string;
}

export interface LecturerAccount {
  id: string;
  name: string;
  email: string;
  institutionId: string | null;
  institutionName: string;
  subjectFocus: string;
  tscNumber: string;
  kycStatus: KycStatus;
  submittedAt: string;
  booksPublished: number;
  pendingPayoutKes: number;
}

export interface StudentEnrollmentRecord {
  id: string;
  classroomId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  status: EnrollmentStatus;
  inviteCode?: string;
  minorConsent: MinorConsentStatus;
  guardianPhoneMasked: string;
  latestScorePct: number;
}

export interface ClassroomCohort {
  id: string;
  teacherId: string;
  institutionId: string | null;
  name: string;
  level: 'KCPE' | 'KCSE' | 'KPSEA' | 'KJSEA';
  subject: string;
  classroomPin: string;
}

export interface CollectiveExamWindow {
  id: string;
  classroomId: string;
  teacherId: string;
  paperCode: string;
  title: string;
  windowStartLabel: string;
  windowEndLabel: string;
  releasePolicy: 'manual_teacher' | 'after_window' | 'immediate_effort_gated';
  embargoStatus: EmbargoStatus;
  submittedCount: number;
  enrolledCount: number;
  flaggedRuns: number;
}

export interface CanonicalOptionSpec {
  optionId: string;
  text: string;
  isCorrect: boolean;
  rationale?: string;
}

export interface CanonicalResponseRow {
  sessionId: string;
  questionId: string;
  questionNumber: number;
  topic: string;
  prompt: string;
  chosenOptionId: string;
  isCorrect: boolean;
  isRemedial?: boolean;
}

export interface DistractorClusterMetric {
  optionId: string;
  text: string;
  isCorrect: boolean;
  count: number;
  pctOfResponses: number;
  rationale?: string;
}

export interface SimamaQuestionInsight {
  questionId: string;
  questionNumber: number;
  topic: string;
  prompt: string;
  totalAttempts: number;
  failCount: number;
  failRatePct: number;
  simamaTriggered: boolean;
  dominantTrapOptionId: string | null;
  dominantTrapPct: number;
  dominantTrapRationale: string;
  options: DistractorClusterMetric[];
}

export interface StreamMasterySummary {
  classroomId: string;
  streamName: string;
  teacherName: string;
  candidatesSat: number;
  meanPct: number;
  cleanRunPct: number;
  weakestTopic: string;
  weakestTopicPct: number;
}

export interface CopyrightModerationItem {
  id: string;
  bookTitle: string;
  authorName: string;
  reason: string;
  reportedAt: string;
  status: ModerationStatus;
  escrowHeldKes: number;
}

export interface PayoutBatchItem {
  id: string;
  teacherId: string;
  teacherName: string;
  mpesaPhoneMasked: string;
  grossSalesKes: number;
  revSharePct: number;
  netPayoutKes: number;
  status: 'PENDING' | 'SETTLED';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: string;
  action: string;
  target: string;
  outcome: 'ALLOWED' | 'BLOCKED_403' | 'THROTTLED_429';
}

export interface FunnelStageMetric {
  stage: string;
  label: string;
  actorCount: number;
  conversionPct: number;
  dropOffPct: number;
}

export interface QuestionFrictionMetric {
  questionNumber: number;
  paperTitle: string;
  topic: string;
  failRatePct: number;
  medianDwellSec: number;
  optionChangeRatePct: number;
  rightToWrongFlipPct: number;
  flaggedPct: number;
}

export interface AnomalyAlert {
  id: 'ANOM-SIMAMA-TRAP' | 'ANOM-Q-AMBIG' | 'ANOM-SUBMIT-FRICTION' | 'ANOM-HARVEST-PROBE';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  metricSummary: string;
  recommendedAction: string;
}

export interface AgentAdrRecommendation {
  id: string;
  track: AdrTrack;
  title: string;
  evidence: string;
  expectedImpact: string;
  status: RecommendationStatus;
}
