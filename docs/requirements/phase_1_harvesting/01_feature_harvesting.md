# Phase 1: Unconstrained Feature Harvesting Catalog (100+ Ideas)

> **Standard:** ISO/IEC/IEEE 29148:2018 — Elicitation & Stakeholder Need Harvesting  
> **Scope:** 110 numbered feature concepts across 5 strategic product domains for the **Mtihani** platform, bridging the verified v1 assessment core (`../mtihani`) with the separated Teacher Module, Separated Student Module, anti-harvesting embargo architecture, M-Pesa commercialization, and institutional scale.

---

## Domain A: Viral Nostalgia & Student Acquisition ("Could You Still Pass KCPE/KCSE Today?")
*Focus: Zero-CAC Stage 1 acquisition engine driving WhatsApp Status, X, and TikTok virality and converting adults/parents/teachers into Stage 2 buyers.*

| ID | Feature Concept | Target User | Strategic Value |
| :--- | :--- | :--- | :--- |
| **FH-001** | **Unauthenticated Quick Sprint Mode** (4–8 questions, 5–12 min) from the public Exam Hall | Guest Candidate | Eliminates signup friction for viral traffic |
| **FH-002** | **1080×1350 Archival Result Slip PNG Generator** tailored for WhatsApp Status & IG Stories | Guest Candidate | High-status visual artifact with built-in brand watermark |
| **FH-003** | **Tilted "✓ VERIFIED CLEAN RUN" vs. "FLAGGED" Stamp** on Result Slips | Guest Candidate | Social proof of honesty drives peer trust & banter |
| **FH-004** | **Server-Rendered 1200×630 OpenGraph Link Preview Cards** on `/share/:shareId` | Guest Candidate | Turns shared URLs into rich WhatsApp/X score cards |
| **FH-005** | **"Think You Can Beat This? Sit This Paper" Public Challenge Page** (`/share/:shareId`) | Guest Candidate | Converts passive viewers into active exam sitters in 1 tap |
| **FH-006** | **Head-to-Head Challenge Comparison Banner** ("Beat Brian's 82% in 11m 40s") | Guest Candidate | Triggers alumni & workplace rivalry loops |
| **FH-007** | **Daily Nostalgia Challenge Pin** ("Today's Paper: 2016 KCSE Chemistry Paper 1") | Guest Candidate | Creates habitual daily return traffic |
| **FH-008** | **Alumni Cohort Leaderboard (Top 10 Verified Clean Runs)** per public paper | Guest Candidate | Rewards speed + accuracy + zero-tab-switch honesty |
| **FH-009** | **Graduation Year / Decade Badge Selector** ("Class of 2014 Alumni") on Result Slip | Guest Candidate | Fuels high-school alumni WhatsApp group challenges |
| **FH-010** | **"Are You a Teacher or Tuition Center?" Conversion Bridge** on Exam Hall & Result Slip | Verified Lecturer | Converts viral educator traffic into B2B supply |
| **FH-011** | **Parent-to-Child Challenge Forwarder** ("I got B+ on KCPE Math—try beat Dad") | Guest / Parent | Bridges adult nostalgia directly to student activation |
| **FH-012** | **WhatsApp Status Caption Copy Button** with pre-filled score, grade, and challenge URL | Guest Candidate | Maximizes share completion rate on mobile |
| **FH-013** | **Subject-Specific Nostalgia Packs** (Classic KCSE Math, Bio, Chem, Kiswahili Fasihi, CRE) | Guest Candidate | Broadens appeal across arts & sciences alumni |
| **FH-014** | **Anonymous Alias / Nickname Privacy Toggle** before generating public `/share/:shareId` | Guest Candidate | Lets cautious adults compete without exposing real names |
| **FH-015** | **QR Code Embed on Downloaded Result Slip PNG** pointing directly to `/share/:shareId` | Guest Candidate | Converts TikTok/IG screenshots into scannable traffic |
| **FH-016** | **School / University Alumni Battle Tagging** (opt-in school brag board) | Guest Candidate | Drives inter-school nostalgia rivalry |
| **FH-017** | **Streak Badge for 3-Day / 7-Day Nostalgia Sprint Finishers** | Guest / Student | Builds recurring engagement habit |
| **FH-018** | **Referral Credit Trigger** when a shared Result Slip converts a paid book buyer | Guest / Student | Incentivizes organic word-of-mouth referrals |
| **FH-019** | **Zero-JS/Low-Data Lightweight Challenge Landing Page** (<150 KB initial payload) | Guest Candidate | Ensures instant load on 3G Safaricom/Airtel connections |
| **FH-020** | **Instant Guest-to-Student Account Upgrade** preserving prior sprint history on OTP sign-in | Guest → Student | Retains earned badges and diagnostic baselines |

---

## Domain B: Separated Teacher Module & "Kama umefail Number 2, simama!" Misconception Analytics
*Focus: Dedicated Teacher Workspace (`/teacher/*`) turning raw grading data into immediate classroom pedagogy and zero-prep remediation.*

| ID | Feature Concept | Target User | Strategic Value |
| :--- | :--- | :--- | :--- |
| **FH-021** | **Separated Teacher Module Shell & Role-Scoped Auth** isolated from student exam routes | Verified Lecturer | Clean UX & strict RBAC separation of duties |
| **FH-022** | **"Kama umefail Number 2, simama!" Question Failure Heatmap** ranking Q1..Qn by fail % | Verified Lecturer | Instantly flags class-wide blind spots for live stand-up debrief |
| **FH-023** | **Shuffled-Option Canonical Distractor Clustering** (maps A/B/C/D back to canonical option ID) | Verified Lecturer | Reveals *which* exact misconception fooled students despite option shuffling |
| **FH-024** | **Dominant Wrong-Option Alert Badge** (e.g., "64% chose Distractor C: forgot unit conversion") | Verified Lecturer | Gives teachers exact talking points for the chalkboard |
| **FH-025** | **"Simama List" Classroom Callout Drawer** showing students who missed a specific question | Verified Lecturer | Digital equivalent of "if you failed No. 2, stand up" for targeted help |
| **FH-026** | **1-Click Remedial Micro-Quiz Generator** auto-pulling questions with >40% class failure rate | Verified Lecturer | Eliminates hours of manual remedial paper assembly |
| **FH-027** | **Cross-Exam Topic Mastery Trendlines** (e.g., Quadratics mastery across Weeks 1–6) | Verified Lecturer | Tracks longitudinal cohort improvement across the term |
| **FH-028** | **Structured Marking-Point Pass-Rate Breakdown** (shows *which* M1/A1 mark was lost) | Verified Lecturer | Pinpoints whether students miss method marks or final accuracy marks |
| **FH-029** | **Live "Phones Out" 6-Digit Join Lobby & Simultaneous Start Control** | Verified Lecturer | Synchronizes 10–20 min in-person classroom quizzes |
| **FH-030** | **Real-Time SSE Invigilation Tile Grid** (Green `CLEAN_RUN`, Amber `FLAGGED`, Blue `DONE`) | Verified Lecturer | Enables <1s detection of WhatsApp/ChatGPT tab switches in class |
| **FH-031** | **Visual Book & Question Builder** with drag-and-drop ordering & KNEC scheme fields | Verified Lecturer | Replaces raw JSON editing with intuitive authoring |
| **FH-032** | **"Test My Marking Scheme" Live Dry-Run Sandbox** running `GradingEngine` on sample answers | Verified Lecturer | Lets teachers verify numeric tolerances & keyword groups before publishing |
| **FH-033** | **Bulk Quick-Text & Structured Exam Importer** with live KaTeX math preview | Verified Lecturer | Speeds up digitizing existing Word/PDF/Jesma-style notes |
| **FH-034** | **Geometry & Kinematics Diagram Builder** (`DiagramSpec` visual form editor) | Verified Lecturer | Generates crisp vector diagrams without graphic design tools |
| **FH-035** | **Per-Exam Merit List CSV & Print-Ready PDF Exporter** (KNEC grades, points, integrity) | Verified Lecturer | Instant staffroom & principal reporting |
| **FH-036** | **1-Click Parent WhatsApp Summary Card Generator** per student | Verified Lecturer | Automates weekly parent communication with weak-topic callouts |
| **FH-037** | **Teacher Manual Override / Re-Grade Audit Tool** for borderline structured responses | Verified Lecturer | Gives educators final authority over AI/rubric edge cases |
| **FH-038** | **Paper Versioning Snapshot on Active Sittings** | Verified Lecturer | Prevents mid-exam edits from corrupting live student sessions |
| **FH-039** | **Classroom Co-Teacher / Substitute Invigilator Delegation** (scoped per class) | Verified Lecturer | Supports department team-teaching without leaking other classes |
| **FH-040** | **Topic-Tagged Question Bank Reuse & Search** across the teacher's authored papers | Verified Lecturer | Lets tutors remix past drills into new Friday tests |
| **FH-041** | **CBC Strand & Sub-Strand Rubric Tagging** for KPSEA / KJSEA assessments | Verified Lecturer | Aligns teacher authoring with Ministry of Education CBC structure |
| **FH-042** | **Automated Absentee / Non-Submitter Roster Alert** after collective test windows close | Verified Lecturer | Identifies truant or disconnected students immediately |

---

## Domain C: Separated Student Module & In-App Revision Library
*Focus: Dedicated Student Workspace (`/student/*`) optimized for mobile focus, personal mastery tracking, and frictionless study.*

| ID | Feature Concept | Target User | Strategic Value |
| :--- | :--- | :--- | :--- |
| **FH-043** | **Separated Student Module Shell** (My Classrooms, My Books, Practice Hall, Revision Library) | Enrolled Student | Eliminates clutter and prevents accidental exposure to teacher tools |
| **FH-044** | **1-Question-Per-Screen Archival Exam Canvas** with generous touch targets & A–D hotkeys | Enrolled Student | Proven cognitive focus superior to cramped multi-column newsprint |
| **FH-045** | **Server-Anchored Countdown Timer with Visual Amber/Red Urgency States** | Enrolled Student | Trains authentic KNEC pacing discipline |
| **FH-046** | **Question Navigator Grid & "Flag for Review" Bookmarking** | Enrolled Student | Lets candidates skip hard items and return systematically |
| **FH-047** | **Ruled-Paper Structured Working Input (`exam-ruled`) with Character/Line Guidance** | Enrolled Student | Encourages step-by-step KNEC method presentation |
| **FH-048** | **Fail-Closed KaTeX Math & Vector Diagram Renderer** with graceful fallback | Enrolled Student | Guarantees equations never render as broken raw LaTeX or blank screens |
| **FH-049** | **Offline-Resilient Local Answer Draft Autosave** (IndexedDB/localStorage keyed by session) | Enrolled Student | Protects student work during momentary cellular dropouts |
| **FH-050** | **Point-by-Point Marking Breakdown & Wrong-Option Distractor Rationale** (post-release) | Enrolled Student | Explains *why* their chosen distractor was wrong, not just the right letter |
| **FH-051** | **Personal Weak-Topic Mastery Radar & History Timeline** | Enrolled Student | Guides revision toward lowest-scoring KNEC/CBC topics |
| **FH-052** | **In-App Revision Study Library (`StudyTopic`)** with Key Points, Exam Traps & Worked Examples | Enrolled Student | Connects failed exam questions directly to targeted revision cards |
| **FH-053** | **"Revise This Topic" Deep-Link from Graded Question to Study Library Card** | Enrolled Student | Closes the loop between mistake diagnosis and conceptual remediation |
| **FH-054** | **Assigned Remedial Queue Badge** highlighting teacher-assigned make-up drills | Enrolled Student | Ensures students see and complete mandatory follow-up tests |
| **FH-055** | **Classroom Schedule & Upcoming Collective Exam Countdown Card** | Enrolled Student | Keeps students aware of 8:00 a.m. Friday/Saturday mock windows |
| **FH-056** | **Personal Past-Attempt Archive & Score Progression Sparkline** | Enrolled Student | Shows tangible improvement from Form 3 to Form 4 |
| **FH-057** | **Low-Data Dark/Cream Contrast Reading Mode** for evening prep without eye strain | Enrolled Student | Adapts to Kenyan boarding/day student evening study environments |
| **FH-058** | **Interactive Formula Sheet / Mathematical Tables Drawer** (teacher-toggleable per exam) | Enrolled Student | Mirrors official KNEC exam rules (allowed for Paper 2, locked for Paper 1) |
| **FH-059** | **Accessible Keyboard-Only & Screen-Reader Navigation** across options and modals | Enrolled Student | Supports inclusive education compliance |
| **FH-060** | **Pre-Exam Hardware & Network Readiness Check Modal** | Enrolled Student | Catches stale app bundles or offline state before the exam clock starts |

---

## Domain D: Trust, Anti-Harvesting Marking Scheme Embargo & Teacher-Initiated Classrooms
*Focus: Strict security, anti-piracy, role isolation, and verified governance expected by serious schools and tuition brands.*

| ID | Feature Concept | Target User | Strategic Value |
| :--- | :--- | :--- | :--- |
| **FH-061** | **Lecturer Verification Onboarding & Credential Review Queue** (TSC No. / Institution Letter) | Verified Lecturer / Admin | Prevents impersonation and builds institutional trust |
| **FH-062** | **Teacher-Initiated Classroom Enrollment** (students cannot self-browse or join without invite) | Verified Lecturer | Prevents cross-class freeloading and rival-tutor student harvesting |
| **FH-063** | **Bound Single-Use Student Invite Links** (tied to student admission no./phone + expiry) | Verified Lecturer | Stops invite links from being forwarded to 200 unauthorized strangers |
| **FH-064** | **Rotating / Time-Limited Classroom PIN Gate** paired with bound invites | Verified Lecturer | Adds two-factor classroom entry for in-person cohorts |
| **FH-065** | **Strict Bidirectional Classroom & Teacher Isolation (IDOR Guards)** | Platform / Tenant | Guarantees zero cross-teacher student leakage and zero peer score snooping |
| **FH-066** | **Instant Student Membership Revocation & Active-Session Termination** | Verified Lecturer | Lets teachers immediately remove transferred or non-compliant students |
| **FH-067** | **Collective Exam Window Lock (e.g., 8:00 a.m.–9:00 a.m. Strict Entry & Close)** | Verified Lecturer | Reproduces authentic national/tuition mock conditions |
| **FH-068** | **Post-Submit Marking Scheme Embargo (`EMBARGOED` state)** returning score/grade slip only | Enrolled Student | Completely stops first-finisher WhatsApp marking-scheme leaks |
| **FH-069** | **Dual Embargo Release Controls (Manual "Release Now" Button OR Scheduled `scheme_release_at`)** | Verified Lecturer | Gives teachers total control over when solutions unlock |
| **FH-070** | **Self-Paced Effort-Gated Marking Scheme Unlock** (>=50% answered + min dwell time) | Enrolled Student | Forces genuine cognitive effort before revealing worked solutions |
| **FH-071** | **Dedicated Remedial Make-Up Sitting Mode** (separate from collective cohort analytics) | Verified Lecturer | Lets absentees sit make-up papers without skewing the primary class rank |
| **FH-072** | **Anti-Bounce Submission Guard & Rate-Limited Single-Flight Submit Lock** | Enrolled Student | Prevents double-tap errors, race conditions, and replay exploits |
| **FH-073** | **Unconditional Server `00:00` Auto-Submit & Grace-Window Reconciliation** | Enrolled Student | Ensures timed-out answers are never lost at clock zero |
| **FH-074** | **Per-Student Watermarked Marking Scheme Rendering** (subtle student ID/phone overlay) | Enrolled Student | Deters commercial piracy of paid teacher revision books |
| **FH-075** | **Answer-Key-Free Client Sanitization Invariant** (`correctOptionId` & `markingPoints` stripped) | Platform Security | Zero client-side answer exposure prior to authorized scheme release |
| **FH-076** | **Anti-Scrape Rate Limiting & Sequential Question Enumeration Throttling** | Platform Security | Prevents automated bots from harvesting paid question banks |
| **FH-077** | **Kenya DPA 2019 Minor Age-Gate & Verifiable Guardian Phone OTP Consent** | Enrolled Student / Parent | Legal compliance for learners under age 18 |
| **FH-078** | **Tamper-Evident Audit Log** for embargo overrides, grade edits, and membership revocations | Institution / Platform Admin | Enterprise auditability for school boards & regulatory inquiries |
| **FH-079** | **Single-Active-Session Device Lock per Collective Exam** (revokes prior token on re-login) | Enrolled Student | Prevents two people from sitting the same exam simultaneously on one account |
| **FH-080** | **Server-Signed Cryptographic Result Verification Code** on Result Slips & Merit PDFs | Verified Lecturer / Admin | Prevents Photoshop forgery of Mtihani Clean-Run slips |
| **FH-081** | **Scheduled Embargo Countdown Banner** ("Marking scheme unlocks at 10:00 AM EAT") | Enrolled Student | Reduces student anxiety & teacher support pings during embargo |
| **FH-082** | **Fail-Closed Stale SPA Asset Version Guard** (client checks `X-App-Version` / chunk error) | Platform Security | Prevents cached old JS bundles from breaking KaTeX or integrity hooks mid-exam |

---

## Domain E: Commercialization, M-Pesa Marketplace, CBC & Institutional Scale
*Focus: Revenue engine, creator payouts, CBC expansion, and multi-branch school/tuition-chain infrastructure.*

| ID | Feature Concept | Target User | Strategic Value |
| :--- | :--- | :--- | :--- |
| **FH-083** | **Safaricom Daraja M-Pesa STK Push Checkout** for books, term passes & B2B plans | Student / Parent / Admin | Seamless mobile money conversion in Kenya |
| **FH-084** | **Idempotent M-Pesa Callback Processor & Immutable Transaction Ledger** | M-Pesa Gateway | Eliminates double-crediting or lost subscriptions on callback retries |
| **FH-085** | **Teacher-Author Public Storefront (`/t/:teacherSlug`)** with bio & published books | Verified Lecturer | Empowers star tutors to monetize their own audience |
| **FH-086** | **Dual-Tier Revenue Split Engine (80% Author-Referred / 75% Marketplace Discovery)** | Verified Lecturer | Rewards teachers for bringing their own students |
| **FH-087** | **Automated Weekly M-Pesa B2C Teacher Payout Batching** (KES 500 min threshold) | Verified Lecturer / Admin | Frictionless creator settlement drives supply retention |
| **FH-088** | **Digital Revision Book Packaging** (10–25 topical papers + worked schemes + sample sprint) | Verified Lecturer | Direct digital replacement for Jesma / KCSE Made Familiar |
| **FH-089** | **Weekly Friday Test Subscription Pass** (KES 150/mo or KES 300/term per series) | Enrolled Student / Parent | Recurring predictable B2C cash flow |
| **FH-090** | **All-Access Mtihani Term Pass** (KES 499/term for Mtihani-owned official catalog) | Enrolled Student / Parent | High-margin bundle with zero author rev-share |
| **FH-091** | **B2B Tuition Center Seat Blocks** (`Starter 60 @ KES 3,000/term`, `Academy 300 @ KES 12,000/term`) | Institution Admin | Captures 75% photocopy savings for tuition centers with >90% SaaS margin |
| **FH-092** | **Multi-Branch Institution Admin Console** (branch rollups, teacher seats, license billing) | Institution Admin | Essential for national tuition chains & school groups |
| **FH-093** | **Bulk Student Roster CSV Onboarding** under institutional seat licenses | Institution Admin | Enables 300-student schools to onboard in minutes |
| **FH-094** | **CBC KPSEA (Grade 6) & KJSEA (Grade 9) Curriculum Metadata** (`gradeBand`, `strand`) | Verified Lecturer / Student | Captures Kenya's high-growth CBC Junior School market |
| **FH-095** | **CBC Competency Rubric Descriptor Mapping** (`Exceeding / Meeting / Approaching / Below`) | Verified Lecturer / Student | Aligns score slips with official CBC grading terminology |
| **FH-096** | **8:00 a.m. Thundering-Herd Connection Pooling & Read-Replica Routing** (PgBouncer + Redis) | Platform Ops | Survives thousands of students clicking "Start Exam" at 08:00:00 EAT |
| **FH-097** | **Async AI Grading Queue with Cost-Cap Circuit Breaker** | Platform Ops / AI Engine | Caps Gemini API spend per KES 200 pass while falling back to deterministic rubric |
| **FH-098** | **Automated Parent Term Progress Digest** sent via WhatsApp Cloud API | Parent / Institution | Drives term-over-term renewal rates |
| **FH-099** | **Book Preview / Free First-Paper Funnel** inside paid Digital Revision Books | Guest / Student | Lets buyers sample UX quality before M-Pesa checkout |
| **FH-100** | **Promo / Voucher Code Engine** for tuition-center bursaries & launch campaigns | Institution / Platform Admin | Supports B2B sales promotions and scholarship seats |
| **FH-101** | **M-Pesa STK Pending-Status Polling & Manual Receipt Reconciliation** | Student / Platform Admin | Resolves delayed Safaricom callbacks without support tickets |
| **FH-102** | **Creator Earnings & Tax Withholding Statement Export** | Verified Lecturer | Accounting-ready statements for professional authors |
| **FH-103** | **Multi-Tenant Custom Subdomain / White-Label Portal** (`center.mtihani.ke`) | Institution Admin | Enterprise tier differentiator for premier school networks |
| **FH-104** | **Offline-First PWA Asset Caching with Strict Exam-Integrity Bypass Check** | Platform Ops | Reduces rural mobile data consumption across repeat sittings |
| **FH-105** | **Content Moderation & Copyright Takedown Workflow** for marketplace books | Platform Admin | Protects platform against pirated KNEC/publisher scans |
| **FH-106** | **Student Seat Transfer / Archive Lifecycle** at end of academic term | Institution Admin | Frees seat capacity for incoming cohorts while preserving historical transcripts |
| **FH-107** | **Automated Daraja B2C Payout Failure Retry & Escrow Hold State** | Platform Ops | Prevents lost teacher payouts during Safaricom maintenance windows |
| **FH-108** | **Institution-Wide Cross-Branch Benchmark Dashboard** (anonymized percentile ranks) | Institution Admin | Gives multi-branch directors macro academic visibility |
| **FH-109** | **Data Export & Account Erasure Self-Service (Kenya DPA 2019 Art. 40)** | Enrolled Student / Parent | Satisfies statutory data subject rights |
| **FH-110** | **AI Question-Tagging & Rubric Suggestion Assistant** (drafts `keywordGroups` for teachers) | Verified Lecturer | Cuts teacher paper-authoring time by 60% |

---

## 3. Harvesting Summary

| Domain | Feature Range | Count | Primary Strategic Role |
| :--- | :--- | :---: | :--- |
| **A. Viral Nostalgia & Acquisition** | `FH-001` – `FH-020` | 20 | Zero-CAC top-of-funnel & educator conversion |
| **B. Separated Teacher Module & "Simama"** | `FH-021` – `FH-042` | 22 | Pedagogical moat, distractor analytics & live invigilation |
| **C. Separated Student Module & Library** | `FH-043` – `FH-060` | 18 | Distraction-free exam sitting & personal mastery loop |
| **D. Trust, Embargo & Isolation** | `FH-061` – `FH-082` | 22 | Anti-harvesting IP protection, RBAC & Kenya DPA 2019 |
| **E. Commercialization, M-Pesa & Scale** | `FH-083` – `FH-110` | 28 | Unit economics, CBC growth & enterprise readiness |
| **Total Harvested Concepts** | **`FH-001` – `FH-110`** | **110** | **Complete Mtihani v2+ Platform Scope** |
