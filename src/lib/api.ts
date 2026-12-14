import type {
  AgentAdrRecommendation,
  AnomalyAlert,
  AuditLogEntry,
  ClassroomCohort,
  CollectiveExamWindow,
  CopyrightModerationItem,
  FunnelStageMetric,
  InstitutionTenant,
  LecturerAccount,
  PayoutBatchItem,
  QuestionFrictionMetric,
  SimamaQuestionInsight,
  StreamMasterySummary,
  StudentEnrollmentRecord,
  StudentResultProjection,
} from '../../modules/core-engine/index.ts';

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const resp = await fetch(url, { ...options, headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : `Request failed (${resp.status})`
    );
  }
  return data as T;
}

export interface AuthUserInfo {
  id: string;
  role: string;
  email: string;
  name: string;
  institutionId?: string | null;
  kycStatus?: string;
  admissionNumber?: string;
}

export async function loginRoleAccount(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUserInfo }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

// Teacher API
export interface TeacherDashboardPayload {
  lecturer: LecturerAccount;
  classrooms: ClassroomCohort[];
  enrollments: StudentEnrollmentRecord[];
  windows: CollectiveExamWindow[];
  primaryExamId: string;
  simamaInsights: SimamaQuestionInsight[];
}

export async function fetchTeacherDashboard(
  token: string
): Promise<TeacherDashboardPayload> {
  return apiRequest('/api/teacher/dashboard', {}, token);
}

export async function rotateClassroomPin(
  token: string,
  classroomId: string
): Promise<{ classroomPin: string }> {
  return apiRequest(
    `/api/teacher/classrooms/${classroomId}/rotate-pin`,
    { method: 'POST' },
    token
  );
}

export async function issueBoundInvite(
  token: string,
  classroomId: string,
  payload: { studentName: string; admissionNumber: string; guardianPhone?: string }
): Promise<{
  invite: {
    id: string;
    classroomId: string;
    inviteCode: string;
    boundStudentName: string;
    boundAdmissionNumber: string;
  };
}> {
  return apiRequest(
    `/api/teacher/classrooms/${classroomId}/invites`,
    { method: 'POST', body: JSON.stringify(payload) },
    token
  );
}

export async function updateEnrollmentStatus(
  token: string,
  enrollmentId: string,
  status: 'ACTIVE' | 'REVOKED'
): Promise<void> {
  await apiRequest(
    `/api/teacher/enrollments/${enrollmentId}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token
  );
}

export async function releaseWindowScheme(
  token: string,
  windowId: string
): Promise<{ windowId: string; embargoStatus: 'UNLOCKED' }> {
  return apiRequest(
    `/api/teacher/windows/${windowId}/release-scheme`,
    { method: 'POST' },
    token
  );
}

export async function createRemedialQuiz(
  token: string,
  examId: string
): Promise<{ remedialExam: { id: string; examCode: string; topics: string[] } }> {
  return apiRequest(
    `/api/teacher/examinations/${examId}/remedial`,
    { method: 'POST' },
    token
  );
}

// Teacher Script Inspector API
export interface TeacherScriptStudentRow {
  sessionId: string;
  studentName: string;
  admissionNumber: string | null;
  score: number;
  maxScore: number;
  percentage: number;
  grade: string;
  integrityStatus: string;
  preventedCount: number;
  breachCount: number;
  timeTakenSeconds: number;
  submittedAt: string;
  answeredCount: number;
  totalQuestions: number;
}

export interface TeacherScriptResponseRow {
  sessionId: string;
  studentName: string;
  admissionNumber: string | null;
  chosenOptionId: string | null;
  userAnswerDisplay: string;
  awardedMarks: number;
  maxMarks: number;
  isCorrect: boolean;
  isPartial: boolean;
  isBlank: boolean;
  wrongOptionRationale?: string;
}

export interface TeacherScriptQuestionRow {
  questionId: string;
  number: number;
  type: 'mcq' | 'structured';
  topic: string;
  prompt: string;
  maxMarks: number;
  correctAnswerDisplay: string;
  explanation: string;
  attempts: number;
  correctCount: number;
  wrongCount: number;
  partialCount: number;
  blankCount: number;
  failRatePct: number;
  optionClusters: Array<{
    optionId: string;
    label: string;
    isCorrect: boolean;
    rationale?: string;
    count: number;
  }>;
  responses: TeacherScriptResponseRow[];
}

export interface TeacherScriptsReport {
  examinationId: string;
  title: string;
  code: string;
  students: TeacherScriptStudentRow[];
  questions: TeacherScriptQuestionRow[];
}

export interface TeacherStudentScript extends TeacherScriptStudentRow {
  examinationId: string;
  paperTitle: string;
  integrityEvents: Array<{ type: string; outcome: string; detail?: string; timestamp: string }>;
  questions: Array<{
    questionId: string;
    number: number;
    type: 'mcq' | 'structured';
    topic: string;
    prompt: string;
    maxMarks: number;
    awardedMarks: number;
    userAnswerDisplay: string;
    isCorrect: boolean;
    isPartial: boolean;
    isBlank: boolean;
    correctAnswerDisplay: string;
    wrongOptionRationale?: string;
    explanation: string;
  }>;
}

export async function fetchTeacherScripts(
  token: string,
  examId: string
): Promise<TeacherScriptsReport> {
  return apiRequest(`/api/teacher/examinations/${examId}/scripts`, {}, token);
}

export async function fetchTeacherStudentScript(
  token: string,
  examId: string,
  sessionId: string
): Promise<{ script: TeacherStudentScript; roster: Array<{ sessionId: string; studentName: string }> }> {
  return apiRequest(
    `/api/teacher/examinations/${examId}/scripts/${sessionId}`,
    {},
    token
  );
}

// Institution Admin API
export interface InstitutionDashboardPayload {
  tenant: InstitutionTenant;
  lecturers: LecturerAccount[];
  enrollments: StudentEnrollmentRecord[];
  streams: StreamMasterySummary[];
}

export async function fetchInstitutionDashboard(
  token: string
): Promise<InstitutionDashboardPayload> {
  return apiRequest('/api/institution/dashboard', {}, token);
}

export async function rotateInstitutionStaffCode(
  token: string
): Promise<{ staffVerificationCode: string }> {
  return apiRequest('/api/institution/rotate-staff-code', { method: 'POST' }, token);
}

export async function updateInstitutionLecturerStatus(
  token: string,
  lecturerId: string,
  status: 'VERIFIED' | 'SUSPENDED'
): Promise<void> {
  await apiRequest(
    `/api/institution/lecturers/${lecturerId}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token
  );
}

export async function verifyStudentMinorConsent(
  token: string,
  studentId: string
): Promise<void> {
  await apiRequest(
    `/api/institution/students/${studentId}/verify-consent`,
    { method: 'POST' },
    token
  );
}

// Platform Admin API
export interface PlatformAdminDashboardPayload {
  lecturers: LecturerAccount[];
  institutions: InstitutionTenant[];
  moderation: CopyrightModerationItem[];
  payouts: PayoutBatchItem[];
  auditLogs: AuditLogEntry[];
}

export async function fetchPlatformAdminDashboard(
  token: string
): Promise<PlatformAdminDashboardPayload> {
  return apiRequest('/api/admin/dashboard', {}, token);
}

export async function updateLecturerKyc(
  token: string,
  lecturerId: string,
  status: 'VERIFIED' | 'REJECTED'
): Promise<void> {
  await apiRequest(
    `/api/admin/lecturers/${lecturerId}/kyc`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token
  );
}

export async function updateModerationItem(
  token: string,
  bookId: string,
  status: 'CLEARED' | 'TAKEDOWN'
): Promise<void> {
  await apiRequest(
    `/api/admin/moderation/${bookId}`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token
  );
}

export async function settlePayoutBatch(token: string): Promise<void> {
  await apiRequest('/api/admin/payouts/settle', { method: 'POST' }, token);
}

// Analytics API (Zero-PII)
export interface AnalyticsDashboardPayload {
  dbRole: string;
  piiFree: boolean;
  funnel: FunnelStageMetric[];
  friction: QuestionFrictionMetric[];
  anomalies: AnomalyAlert[];
  recommendations: AgentAdrRecommendation[];
}

export async function fetchAnalyticsDashboard(
  token: string
): Promise<AnalyticsDashboardPayload> {
  return apiRequest('/api/analytics/dashboard', {}, token);
}

export function sendAnalyticsEvents(
  token: string | null,
  events: Array<{
    eventName: string;
    sessionId?: string;
    examinationId?: string;
    deviceClass?: 'mobile' | 'tablet' | 'desktop';
    props?: Record<string, unknown>;
  }>
): void {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  void fetch('/api/analytics/events', {
    method: 'POST',
    headers,
    body: JSON.stringify({ events }),
    keepalive: true,
  }).catch(() => undefined);
}

// Student Hall & Session API
export interface StudentHallExamItem {
  id: string;
  examCode: string;
  code: string;
  title: string;
  level: string;
  subject: string;
  description: string;
  durationMinutes: number;
  questionCount: number;
  classroomName?: string;
  releasePolicy: string;
  embargoed?: boolean;
  alreadySatSessionId?: string | null;
  isRemedial?: boolean;
}

export async function fetchStudentHall(
  token?: string | null
): Promise<{
  publicExams: StudentHallExamItem[];
  classroomExams: StudentHallExamItem[];
}> {
  return apiRequest('/api/student/hall', {}, token);
}

export async function claimStudentInvite(
  token: string,
  inviteCode: string
): Promise<{ claimed: boolean; classroomId: string; status: string }> {
  return apiRequest(
    `/api/student/invites/${encodeURIComponent(inviteCode)}/claim`,
    { method: 'POST' },
    token
  );
}

export interface ActiveSittingPayload {
  sessionId: string;
  ownerToken: string;
  paper: {
    id: string;
    code: string;
    title: string;
    level: string;
    subject: string;
    durationMinutes: number;
  };
  studentName: string;
  admissionNumber?: string | null;
  attemptKind: string;
  windowMode: 'fullscreen' | 'windowed';
  startedAt: string;
  durationSeconds: number;
  expiresAt: string;
  questions: Array<{
    id: string;
    number: number;
    type: 'mcq' | 'structured';
    topic: string;
    prompt: string;
    marks: number;
    options: Array<{ id: string; text: string }>;
  }>;
}

export async function startStudentSession(
  token: string | null,
  payload: {
    paperId: string;
    studentName?: string;
    windowMode: 'fullscreen' | 'windowed';
  }
): Promise<ActiveSittingPayload> {
  return apiRequest(
    '/api/sessions',
    { method: 'POST', body: JSON.stringify(payload) },
    token
  );
}

export async function sendSessionTelemetry(
  sessionId: string,
  ownerToken: string,
  payload: {
    type:
      | 'tab_switch'
      | 'window_blur'
      | 'fullscreen_exit'
      | 'copy_attempt'
      | 'context_menu'
      | 'paste_attempt'
      | 'devtools_shortcut'
      | 'exit_attempt'
      | 'print_attempt'
      | 'split_screen';
    outcome?: 'PREVENTED' | 'BREACHED';
    detail?: string;
    durationMs?: number;
  }
): Promise<void> {
  await apiRequest(`/api/sessions/${sessionId}/telemetry`, {
    method: 'POST',
    headers: { 'x-owner-token': ownerToken },
    body: JSON.stringify(payload),
  }).catch(() => undefined);
}

export async function submitStudentSession(
  sessionId: string,
  ownerToken: string,
  answers: Record<string, string>,
  allowIncomplete = false
): Promise<{ result: StudentResultProjection }> {
  return apiRequest(`/api/sessions/${sessionId}/submit`, {
    method: 'POST',
    headers: { 'x-owner-token': ownerToken },
    body: JSON.stringify({ answers, allowIncomplete }),
  });
}

export async function fetchStudentSessionResult(
  sessionId: string,
  ownerToken: string
): Promise<{ result: StudentResultProjection }> {
  return apiRequest(`/api/sessions/${sessionId}`, {
    headers: { 'x-owner-token': ownerToken },
  });
}
