import type {
  AgentAdrRecommendation,
  AnomalyAlert,
  AuditLogEntry,
  CanonicalOptionSpec,
  CanonicalResponseRow,
  ClassroomCohort,
  CollectiveExamWindow,
  CopyrightModerationItem,
  FunnelStageMetric,
  InstitutionTenant,
  LecturerAccount,
  PayoutBatchItem,
  QuestionFrictionMetric,
  StreamMasterySummary,
  StudentEnrollmentRecord,
} from './contracts.ts';

export const SEED_INSTITUTIONS: InstitutionTenant[] = [
  {
    id: 'inst-rva',
    name: 'Rift Valley Star Academy',
    tier: 'Academy 300',
    seatCap: 300,
    activeSeats: 248,
    staffVerificationCode: 'RVA-STAFF-8421',
    monthlyKes: 15000,
    nextRenewalDate: '2027-01-05',
    lastMpesaReceipt: 'TK84MPX91Q',
  },
  {
    id: 'inst-nsh',
    name: 'Nairobi Science Tuition Hub',
    tier: 'Starter 60',
    seatCap: 60,
    activeSeats: 54,
    staffVerificationCode: 'NSH-STAFF-3094',
    monthlyKes: 4500,
    nextRenewalDate: '2027-01-12',
    lastMpesaReceipt: 'TK91RPL20Z',
  },
];

export const SEED_LECTURERS: LecturerAccount[] = [
  {
    id: 'lec-wambui',
    name: 'Mwalimu Grace Wambui',
    email: 'grace.wambui@rva.ac.ke',
    institutionId: 'inst-rva',
    institutionName: 'Rift Valley Star Academy',
    subjectFocus: 'KCPE & KCSE Mathematics',
    tscNumber: 'TSC-482910',
    kycStatus: 'VERIFIED',
    submittedAt: '2026-11-18',
    booksPublished: 3,
    pendingPayoutKes: 18400,
  },
  {
    id: 'lec-kamau',
    name: 'Mr. Peter Kamau',
    email: 'p.kamau@rva.ac.ke',
    institutionId: 'inst-rva',
    institutionName: 'Rift Valley Star Academy',
    subjectFocus: 'KCSE Chemistry & Physics',
    tscNumber: 'TSC-519304',
    kycStatus: 'PENDING_VERIFICATION',
    submittedAt: '2026-12-14',
    booksPublished: 0,
    pendingPayoutKes: 0,
  },
  {
    id: 'lec-mutua',
    name: 'Dr. Brian Mutua',
    email: 'brian@mutuamath.co.ke',
    institutionId: null,
    institutionName: 'Independent Tutor • Machakos',
    subjectFocus: 'KCSE Mathematics Paper 1',
    tscNumber: 'TSC-603112',
    kycStatus: 'PENDING_VERIFICATION',
    submittedAt: '2026-12-14',
    booksPublished: 0,
    pendingPayoutKes: 0,
  },
  {
    id: 'lec-awino',
    name: 'Md.Faith Achieng',
    email: 'f.achieng@nsh.co.ke',
    institutionId: 'inst-nsh',
    institutionName: 'Nairobi Science Tuition Hub',
    subjectFocus: 'Biology & Integrated Science',
    tscNumber: 'TSC-398441',
    kycStatus: 'VERIFIED',
    submittedAt: '2026-12-01',
    booksPublished: 2,
    pendingPayoutKes: 11200,
  },
];

export const SEED_CLASSROOMS: ClassroomCohort[] = [
  {
    id: 'cls-std8-east',
    teacherId: 'lec-wambui',
    institutionId: 'inst-rva',
    name: 'Standard 8 East — Morning Maths',
    level: 'KCPE',
    subject: 'Mathematics',
    classroomPin: '482910',
  },
  {
    id: 'cls-f4-north',
    teacherId: 'lec-wambui',
    institutionId: 'inst-rva',
    name: 'Form 4 North — Friday Drills',
    level: 'KCSE',
    subject: 'Mathematics',
    classroomPin: '731045',
  },
];

export const SEED_ENROLLMENTS: StudentEnrollmentRecord[] = [
  {
    id: 'enr-1',
    classroomId: 'cls-std8-east',
    studentId: 'stu-amina',
    studentName: 'Amina Wanjiku',
    admissionNumber: 'ADM-2041',
    status: 'ACTIVE',
    minorConsent: 'VERIFIED',
    guardianPhoneMasked: '+254 7** *** 218',
    latestScorePct: 82,
  },
  {
    id: 'enr-2',
    classroomId: 'cls-std8-east',
    studentId: 'stu-kiprop',
    studentName: 'Kevin Kiprop',
    admissionNumber: 'ADM-2042',
    status: 'ACTIVE',
    minorConsent: 'VERIFIED',
    guardianPhoneMasked: '+254 7** *** 904',
    latestScorePct: 54,
  },
  {
    id: 'enr-3',
    classroomId: 'cls-std8-east',
    studentId: 'stu-njoroge',
    studentName: 'Faith Njoroge',
    admissionNumber: 'ADM-2043',
    status: 'INVITED',
    inviteCode: 'INV-2043-9F3K',
    minorConsent: 'PENDING_GUARDIAN_OTP',
    guardianPhoneMasked: '+254 7** *** 551',
    latestScorePct: 0,
  },
  {
    id: 'enr-4',
    classroomId: 'cls-std8-east',
    studentId: 'stu-otieno',
    studentName: 'Daniel Otieno',
    admissionNumber: 'ADM-2044',
    status: 'ACTIVE',
    minorConsent: 'PENDING_GUARDIAN_OTP',
    guardianPhoneMasked: '+254 7** *** 117',
    latestScorePct: 41,
  },
];

export const SEED_EXAM_WINDOWS: CollectiveExamWindow[] = [
  {
    id: 'win-friday-8am',
    classroomId: 'cls-std8-east',
    teacherId: 'lec-wambui',
    paperCode: 'KCPE 503',
    title: 'Friday 8:00 a.m. Collective Mathematics Mock',
    windowStartLabel: 'Today 08:00 EAT',
    windowEndLabel: 'Today 09:00 EAT',
    releasePolicy: 'manual_teacher',
    embargoStatus: 'EMBARGOED',
    submittedCount: 38,
    enrolledCount: 42,
    flaggedRuns: 3,
  },
  {
    id: 'win-last-week',
    classroomId: 'cls-std8-east',
    teacherId: 'lec-wambui',
    paperCode: 'KCPE 501',
    title: 'Week 4 Commercial Arithmetic Drill',
    windowStartLabel: 'Dec 07 • 08:00 EAT',
    windowEndLabel: 'Dec 07 • 09:00 EAT',
    releasePolicy: 'after_window',
    embargoStatus: 'UNLOCKED',
    submittedCount: 41,
    enrolledCount: 42,
    flaggedRuns: 1,
  },
];

export const SEED_QUESTION_CATALOG: Array<{
  questionId: string;
  questionNumber: number;
  topic: string;
  prompt: string;
  options: CanonicalOptionSpec[];
}> = [
  {
    questionId: 'q1',
    questionNumber: 1,
    topic: 'Place Value',
    prompt: 'What is the total value of digit 7 in 4,873,295?',
    options: [
      { optionId: 'a', text: '700,000', isCorrect: false, rationale: '7 sits in ten-thousands, not hundred-thousands (8).' },
      { optionId: 'b', text: '70,000', isCorrect: true },
      { optionId: 'c', text: '7,000', isCorrect: false, rationale: '7,000 is the thousands place (occupied by 3).' },
      { optionId: 'd', text: '700', isCorrect: false, rationale: '700 corresponds to the hundreds place.' },
    ],
  },
  {
    questionId: 'q2',
    questionNumber: 2,
    topic: 'Commercial Arithmetic',
    prompt: 'Work out 25% of 480, after subtracting a 10% discount on KES 2,400.',
    options: [
      { optionId: 'a', text: 'KES 2,160 / 35% profit', isCorrect: true },
      { optionId: 'b', text: '96 (used 20% instead of 25%)', isCorrect: false, rationale: 'Confused 1/5 (20%) with 1/4 (25%) or deducted discount from markup directly.' },
      { optionId: 'c', text: '40% profit (markup minus 10%)', isCorrect: false, rationale: 'Trap: subtracted 10% discount straight from 50% markup instead of taking 10% of marked price.' },
      { optionId: 'd', text: '50% (ignored discount)', isCorrect: false, rationale: 'Forgot to apply the 10% sale discount before computing profit.' },
    ],
  },
  {
    questionId: 'q3',
    questionNumber: 3,
    topic: 'Fractions & BODMAS',
    prompt: 'Work out: (3/4 + 1/2) × 2/5',
    options: [
      { optionId: 'a', text: '1/2', isCorrect: true },
      { optionId: 'b', text: '2/5', isCorrect: false, rationale: 'Assumed 3/4 + 1/2 = 1 instead of 5/4.' },
      { optionId: 'c', text: '3/10', isCorrect: false, rationale: 'Multiplied 3/4 × 2/5 first, skipping the brackets (BODMAS violation).' },
      { optionId: 'd', text: '5/8', isCorrect: false, rationale: 'Added numerators and denominators directly.' },
    ],
  },
  {
    questionId: 'q4',
    questionNumber: 4,
    topic: 'Measurement & Perimeter',
    prompt: 'Calculate the perimeter of a semicircle of diameter 14 cm (π = 22/7).',
    options: [
      { optionId: 'a', text: '22 cm', isCorrect: false, rationale: '22 cm is only the curved arc; forgot to close the base by adding diameter +14 cm.' },
      { optionId: 'b', text: '36 cm', isCorrect: true },
      { optionId: 'c', text: '44 cm', isCorrect: false, rationale: 'Full-circle circumference instead of semicircle.' },
      { optionId: 'd', text: '58 cm', isCorrect: false, rationale: 'Added full circumference (44) to diameter (14).' },
    ],
  },
];

function buildResponses(): CanonicalResponseRow[] {
  const rows: CanonicalResponseRow[] = [];
  for (let i = 1; i <= 38; i++) {
    const sid = `sess-${i}`;
    // Q1: 31 correct (b), 5 chose (a), 2 chose (c)
    rows.push({
      sessionId: sid,
      questionId: 'q1',
      questionNumber: 1,
      topic: 'Place Value',
      prompt: SEED_QUESTION_CATALOG[0].prompt,
      chosenOptionId: i <= 31 ? 'b' : i <= 36 ? 'a' : 'c',
      isCorrect: i <= 31,
    });
    // Q2: Classic "Kama umefail Number 2, simama!": only 11 correct (a), 20 picked Trap C, 5 picked B, 2 picked D (71.1% failed!)
    rows.push({
      sessionId: sid,
      questionId: 'q2',
      questionNumber: 2,
      topic: 'Commercial Arithmetic',
      prompt: SEED_QUESTION_CATALOG[1].prompt,
      chosenOptionId: i <= 11 ? 'a' : i <= 31 ? 'c' : i <= 36 ? 'b' : 'd',
      isCorrect: i <= 11,
    });
    // Q3: 17 correct (a), 14 picked C (BODMAS skip), 5 picked D, 2 picked B (55.3% failed!)
    rows.push({
      sessionId: sid,
      questionId: 'q3',
      questionNumber: 3,
      topic: 'Fractions & BODMAS',
      prompt: SEED_QUESTION_CATALOG[2].prompt,
      chosenOptionId: i <= 17 ? 'a' : i <= 31 ? 'c' : i <= 36 ? 'd' : 'b',
      isCorrect: i <= 17,
    });
    // Q4: 18 correct (b), 16 picked A (forgot +14cm diameter), 4 picked C (52.6% failed!)
    rows.push({
      sessionId: sid,
      questionId: 'q4',
      questionNumber: 4,
      topic: 'Measurement & Perimeter',
      prompt: SEED_QUESTION_CATALOG[3].prompt,
      chosenOptionId: i <= 18 ? 'b' : i <= 34 ? 'a' : 'c',
      isCorrect: i <= 18,
    });
  }
  return rows;
}

export const SEED_RESPONSES: CanonicalResponseRow[] = buildResponses();

export const SEED_STREAM_MASTERY: StreamMasterySummary[] = [
  {
    classroomId: 'cls-std8-east',
    streamName: 'Standard 8 East',
    teacherName: 'Mwalimu Grace Wambui',
    candidatesSat: 38,
    meanPct: 58.4,
    cleanRunPct: 92.1,
    weakestTopic: 'Commercial Arithmetic',
    weakestTopicPct: 28.9,
  },
  {
    classroomId: 'cls-std8-west',
    streamName: 'Standard 8 West',
    teacherName: 'Mr. David Karanja',
    candidatesSat: 40,
    meanPct: 61.2,
    cleanRunPct: 95.0,
    weakestTopic: 'Fractions & BODMAS',
    weakestTopicPct: 44.0,
  },
  {
    classroomId: 'cls-f4-north',
    streamName: 'Form 4 North',
    teacherName: 'Mwalimu Grace Wambui',
    candidatesSat: 36,
    meanPct: 66.8,
    cleanRunPct: 94.4,
    weakestTopic: 'Measurement & Perimeter',
    weakestTopicPct: 47.4,
  },
];

export const SEED_MODERATION_QUEUE: CopyrightModerationItem[] = [
  {
    id: 'mod-1',
    bookTitle: 'KCSE 2019–2023 Top Mark Photocopy Pack',
    authorName: 'Mr. Evans Omondi',
    reason: 'Automated similarity match against external publisher scan (82% text overlap).',
    reportedAt: '2026-12-14 09:14 EAT',
    status: 'FLAGGED',
    escrowHeldKes: 12600,
  },
  {
    id: 'mod-2',
    bookTitle: 'Standard 8 Perimeter & Volume Visual Drills',
    authorName: 'Mwalimu Grace Wambui',
    reason: 'Original diagrams verified clean during spot-check.',
    reportedAt: '2026-12-12 16:40 EAT',
    status: 'CLEARED',
    escrowHeldKes: 0,
  },
];

export const SEED_PAYOUT_BATCH: PayoutBatchItem[] = [
  {
    id: 'pay-1',
    teacherId: 'lec-wambui',
    teacherName: 'Mwalimu Grace Wambui',
    mpesaPhoneMasked: '+254 7** *** 401',
    grossSalesKes: 23000,
    revSharePct: 80,
    netPayoutKes: 18400,
    status: 'PENDING',
  },
  {
    id: 'pay-2',
    teacherId: 'lec-awino',
    teacherName: 'Md. Faith Achieng',
    mpesaPhoneMasked: '+254 7** *** 889',
    grossSalesKes: 14000,
    revSharePct: 80,
    netPayoutKes: 11200,
    status: 'PENDING',
  },
];

export const SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    timestamp: '08:42:11 EAT',
    actorRole: 'STUDENT (outsider-hash-9a1)',
    action: 'GET /api/classes/cls-std8-east/exams',
    target: 'Standard 8 East Roster',
    outcome: 'BLOCKED_403',
  },
  {
    id: 'aud-2',
    timestamp: '08:31:04 EAT',
    actorRole: 'STUDENT (adm-2042)',
    action: 'POST /api/sessions/submit (48th req in 90s)',
    target: 'win-friday-8am',
    outcome: 'THROTTLED_429',
  },
  {
    id: 'aud-3',
    timestamp: '08:05:19 EAT',
    actorRole: 'TEACHER (lec-wambui)',
    action: 'POST /invites { admissionNo: ADM-2043 }',
    target: 'cls-std8-east',
    outcome: 'ALLOWED',
  },
];

export const SEED_FUNNEL_STAGES: FunnelStageMetric[] = [
  { stage: 'hall_viewed', label: 'Exam Hall / Challenge Viewed', actorCount: 2400, conversionPct: 100, dropOffPct: 0 },
  { stage: 'paper_previewed', label: 'Paper Briefing Opened', actorCount: 1680, conversionPct: 70.0, dropOffPct: 30.0 },
  { stage: 'session_started', label: 'Exam Sitting Started', actorCount: 1320, conversionPct: 55.0, dropOffPct: 21.4 },
  { stage: 'session_submitted', label: 'Paper Completed & Marked', actorCount: 1140, conversionPct: 47.5, dropOffPct: 13.6 },
  { stage: 'marking_scheme_viewed', label: 'Opened Marking Scheme Review', actorCount: 890, conversionPct: 37.1, dropOffPct: 21.9 },
  { stage: 'share_toggled_on', label: 'Shared Result / Downloaded PNG', actorCount: 268, conversionPct: 11.2, dropOffPct: 69.9 },
  { stage: 'challenge_link_clicked', label: 'Friends Clicked Challenge Link', actorCount: 412, conversionPct: 17.2, dropOffPct: 0 },
];

export const SEED_QUESTION_FRICTION: QuestionFrictionMetric[] = [
  {
    questionNumber: 2,
    paperTitle: 'KCPE 503 Mathematics',
    topic: 'Commercial Arithmetic',
    failRatePct: 71.1,
    medianDwellSec: 52,
    optionChangeRatePct: 29.4,
    rightToWrongFlipPct: 18.4,
    flaggedPct: 34.2,
  },
  {
    questionNumber: 3,
    paperTitle: 'KCPE 503 Mathematics',
    topic: 'Fractions & BODMAS',
    failRatePct: 55.3,
    medianDwellSec: 47,
    optionChangeRatePct: 24.0,
    rightToWrongFlipPct: 15.8,
    flaggedPct: 26.0,
  },
  {
    questionNumber: 4,
    paperTitle: 'KCPE 503 Mathematics',
    topic: 'Measurement & Perimeter',
    failRatePct: 52.6,
    medianDwellSec: 69,
    optionChangeRatePct: 31.5,
    rightToWrongFlipPct: 21.2,
    flaggedPct: 28.9,
  },
  {
    questionNumber: 1,
    paperTitle: 'KCPE 503 Mathematics',
    topic: 'Place Value',
    failRatePct: 18.4,
    medianDwellSec: 18,
    optionChangeRatePct: 6.5,
    rightToWrongFlipPct: 2.1,
    flaggedPct: 4.0,
  },
];

export const SEED_ANOMALY_ALERTS: AnomalyAlert[] = [
  {
    id: 'ANOM-SIMAMA-TRAP',
    severity: 'HIGH',
    title: 'KCPE 503 Q2 is a Textbook Distractor Magnet (71.1% Failed)',
    metricSummary: '52.6% of entire cohort chose canonical Trap C (subtracting 10% discount straight from 50% markup).',
    recommendedAction: 'Trigger 1-Click Remedial Quiz on Commercial Arithmetic & surface worked price-base contrast before class.',
  },
  {
    id: 'ANOM-Q-AMBIG',
    severity: 'MEDIUM',
    title: 'Q4 Perimeter Exhibits High Right-to-Wrong Hesitation (21.2%)',
    metricSummary: 'Median dwell is 69s (2.3x paper median) with 31.5% option flipping; many change 36 cm to 22 cm last second.',
    recommendedAction: 'Add bold emphasis on "closed semicircle" in stem and check semicircle SVG diagram callout.',
  },
  {
    id: 'ANOM-HARVEST-PROBE',
    severity: 'LOW',
    title: '2 Rapid-Click Self-Paced Submissions Blocked by Effort Gate',
    metricSummary: 'Sessions completed in < 14% of paper duration received Score-Only receipt (`schemeUnlocked: false`).',
    recommendedAction: 'No leak occurred; keep 70% answered + 20% duration threshold active.',
  },
];

export const SEED_AGENT_RECOMMENDATIONS: AgentAdrRecommendation[] = [
  {
    id: 'REC-ADD-01',
    track: 'ADDITIVE',
    title: 'Surface Top 2 "Simama" Traps Directly on WhatsApp Teacher Digest',
    evidence: '78% of verified teachers open Monday merit CSVs, but only 38% drill down into per-question distractor bars.',
    expectedImpact: '+2.1x 1-click remedial quiz generation rate within 14 days.',
    status: 'OPEN',
  },
  {
    id: 'REC-DED-01',
    track: 'DEDUCTIVE',
    title: 'Retire Raw Unbound Public Catalog Codes for Private Tuition Cohorts',
    evidence: '14 outsider join probes hit 403 against Standard 8 East last week; bound invites had 0 leaked seats.',
    expectedImpact: 'Eliminates unauthorized WhatsApp link forwarding across tuition streams.',
    status: 'SHIPPED',
  },
  {
    id: 'REC-REI-01',
    track: 'REINFORCEMENT',
    title: 'Move 1080x1350 Result Slip Share CTA Above Mobile Fold on Clean Runs',
    evidence: 'CLEAN_RUN sittings download Result Slips 3.4x more often than FLAGGED sittings, yet 69.9% drop before scrolling.',
    expectedImpact: '+35% challenge_link_clicked K-factor growth on adult Quick Sprints.',
    status: 'SCHEDULED',
  },
];
