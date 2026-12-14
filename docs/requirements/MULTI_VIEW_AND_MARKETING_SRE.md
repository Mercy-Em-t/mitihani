# Mtihani Platform — Multi-View Portals & Marketing Pages SRE Specification

> **Protocol Scope:** Software Requirements Engineering (`ISO/IEC/IEEE 29148:2018` + `Jackson-Zave` + `Kano`) defining Mtihani's **4 Separated Operational Views** (**Teacher View**, **Institution Admin View**, **Platform Admin View**, **Analytics View**) and the **3 Public Marketing Pages** derived directly from them.

---

## 1. Role & Access Control Boundary Matrix

| Role / Caller | Accessible Views | Tenant & Data Scope | Strictly Forbidden |
| :--- | :--- | :--- | :--- |
| **`VERIFIED_LECTURER`** | **Teacher View** (`/teacher`) | Own classrooms, own bound invites/PINs, own exams/windows, own class scripts, own Simama analytics & payouts | Other teachers' rosters (`403`), other institutions, global KYC queue, M-Pesa B2C batch trigger |
| **`INSTITUTION_ADMIN`** | **Institution Admin View** (`/institution`) | All lecturers, streams, seat quotas, billing invoices, school-wide Simama rollups & DPA minor consents within own `institutionId` | Rival schools/tuition centers (`403`), Platform KYC/copyright controls, cross-tenant exports |
| **`PLATFORM_ADMIN`** | **Platform Admin View** (`/admin`) | Global lecturer KYC queue, institution tenant provisioning, IP copyright takedowns, B2C M-Pesa creator payout batches, immutable security audit log | Reading raw student practice PII without audit justification |
| **`ANALYTICS_REPORTER`** | **Analytics View** (`/analytics`) | Read-only `mtihani_analytics_ro` aggregates: funnel conversion, dwell/option-flip hesitation, `ANOM-*` alerts, ADR briefings | **Zero raw PII** (`students`, `lecturers`, `phone_e164`, `email`, `mpesa_transactions` denied at DB role level) |
| **Public / Prospective Buyer** | `/for-teachers`, `/for-institutions`, `/trust` | Marketing pages only *(no operational data)* | Any authenticated view (`/teacher`, `/institution`, `/admin`, `/analytics`) |

---

## 2. Functional & Non-Functional Requirements (`MV-FR` / `MV-NFR`)

### Teacher View (`modules/teacher-module`)
- **`MV-FR-01` Classroom & Bound Invite Provisioning:** Verified lecturers create isolated classrooms, generate single-use invites bound to `(studentName, admissionNo/phone)`, rotate the 6-digit Classroom PIN, and revoke student memberships live.
- **`MV-FR-02` Collective Window & Marking Scheme Embargo:** Lecturers monitor live 8:00 a.m. collective windows (`EMBARGOED` vs `UNLOCKED`), view submission progress, and manually execute **"Release Marking Scheme Now"** (emitting an audit trail entry).
- **`MV-FR-03` `"Kama umefail Number 2, simama!"` Distractor Magnet Heatmap:** Ranks every question by fail rate across all submitted primary scripts, clusters canonical wrong-option percentages invariant to display-letter shuffles (`A–D`), and surfaces the authored misconception rationale per bar.
- **`MV-FR-04` 1-Click Remedial Micro-Quiz Generator:** Automatically packages topics scoring `< 60%` into an immediately assignable remedial drill targeted at struggling learners.
- **`MV-FR-05` Creator Earnings Visibility:** Displays textbook sales and pending 80/20 M-Pesa split balance in KES.

### Institution Admin View (`modules/institution-admin`)
- **`MV-FR-06` Staff Verification Code Issuance:** School directors generate staff verification codes and approve `PENDING_VERIFICATION` school teachers into `VERIFIED` (or suspend departed teachers).
- **`MV-FR-07` Cross-Stream Academic Oversight:** Compares Simama weak topics across all parallel streams (e.g., Form 4 East / West / North) inside `institutionId`.
- **`MV-FR-08` Seat Quotas & M-Pesa Billing Ledger:** Displays active seat utilization against plan cap (e.g., `Academy 300`), renewal window, and verifiable M-Pesa receipts.
- **`MV-FR-09` Kenya DPA 2019 Minor Consent Tracker:** Lists under-18 students awaiting verifiable guardian phone OTP consent (`PENDING_GUARDIAN_OTP` vs `VERIFIED`) with 1-click SMS reminder dispatch.

### Platform Admin View (`modules/platform-admin`)
- **`MV-FR-10` Independent Lecturer KYC Queue:** Approves or rejects solo teachers/tutors applying with TSC numbers or appointment proofs.
- **`MV-FR-11` Institution Tenant Provisioning:** Manages multi-branch school/tuition tenants, subscription tiers, and active seat quotas.
- **`MV-FR-12` IP & Copyright Moderation Queue:** Reviews flagged Digital Jesma/KNEC book uploads and executes `TAKEDOWN` (freezing payouts) or `CLEAR_FLAG`.
- **`MV-FR-13` M-Pesa B2C Creator Payout Batch Settlement:** Previews net creator disbursements (`75%`/`80%` splits in KES) and triggers idempotent B2C settlement batches.
- **`MV-FR-14` Immutable Security Audit Log:** Filters embargo releases, cross-tenant `403` IDOR blocks, `429` submit rate-limit spikes, and admin actions.

### Analytics View (`modules/analytics-module`)
- **`MV-FR-15` Zero-PII Behavioral Funnel:** Renders stage-by-stage conversion from `hall_viewed` to `challenge_link_clicked` strictly over pseudonymized `actor_hash` counts.
- **`MV-FR-16` Cognitive Friction & Option-Flip Hesitation:** Ranks questions by `median_dwell_ms`, `option_change_rate`, and `was_correct_to_wrong` flip percentage.
- **`MV-FR-17` Automated Anomaly Detection (`ANOM-*`):** Surfaces active triggers (`ANOM-SIMAMA-TRAP`, `ANOM-Q-AMBIG`, `ANOM-SUBMIT-FRICTION`, `ANOM-HARVEST-PROBE`).
- **`MV-FR-18` Autonomous Analytics Agent Briefing (ADR):** Displays weekly **Additive**, **Deductive**, and **Reinforcement** recommendations with tracking states (`Open` / `Scheduled` / `Shipped`).

### Public Marketing Pages (`modules/marketing-module`)
- **`MV-FR-19` `/for-teachers` Page:** Converts Kenyan tutors/teachers using the *"Kama umefail Number 2, simama!"* live heatmap demo, zero-marking-weekend pitch, and 80% Digital Jesma M-Pesa payout model.
- **`MV-FR-20` `/for-institutions` & `/trust` Pages:** Converts principals and tuition directors on zero student poaching, 8:00 a.m. embargoes, KES pricing tiers, and transparent public trust/security architecture.

### Non-Functional Requirements (`MV-NFR-01` .. `MV-NFR-06`)
- **`MV-NFR-01` Physical Module Decoupling:** Portal UIs import **only** from `modules/core-engine`; zero direct cross-imports between `teacher-module`, `institution-admin`, `platform-admin`, and `analytics-module`.
- **`MV-NFR-02` No-Cache HTML Headers:** Express server sends `Cache-Control: no-store, no-cache, must-revalidate` on `.html` responses so stale SPA bundles never persist.
- **`MV-NFR-03` Zero-PII Analytics Guardrail:** Automated unit test assertion (`isAnalyticsPayloadPiiFree`) enforces zero raw emails, phone numbers, or names inside analytics DTOs.
- **`MV-NFR-04` Archival High-Contrast Mobile Responsiveness:** Full usability from `360px` mobile width up to `1440px` desktop monitors (`#F7F4EC` / `#FFFDF8` / `#0B6E4F` / `#14181F`).

---

## 3. Marketing Page Decision Matrix (SRE Conclusion)

Which views should have dedicated public marketing pages, and why?

| Operational View | Public Marketing Page? | Decision & Strategic Justification |
| :--- | :---: | :--- |
| **Teacher View** | **YES → `/for-teachers`** | **Direct self-serve & creator acquisition.** Hook Kenyan teachers with *"Kama umefail Number 2, simama! Know exactly why before class starts"* + earning **80% via M-Pesa** selling Digital Jesma revision books. |
| **Institution Admin View** | **YES → `/for-institutions`** | **B2B school & tuition-chain conversion.** Principals and tuition directors don't buy "fancy charts"—they buy **zero student poaching** (teacher-initiated classrooms), **8:00 a.m. leak-proof mocks**, staff verification codes, and predictable **KES 4,500–15,000/mo** pricing. |
| **Platform Admin View** | **NO** *(Protected Internal + `/trust` summary)* | Platform Admins are Mtihani internal operators—not customers. Instead, expose key trust guarantees (**Verified TSC KYC**, **Copyright Takedown SLA**, **Kenya DPA 2019**, **80/20 Honor Guard**) on **`/trust`** for enterprise/parent due diligence. |
| **Analytics View** | **NO** *(Protected Internal + teaser proof points)* | Raw telemetry belongs behind `mtihani_analytics_ro`. Instead, use sanitized headline outcomes (*"Spot ambiguous questions & option-flip hesitation automatically"*) as conversion proof inside `/for-teachers` and `/for-institutions`. |

---

## 4. Automated SRE Verification Results

### 4.1 Kano Evaluation (`multi_view_kano.json` via `kano_evaluator.py`)
| ID | Capability | Category | `CS` (Better) | `DS` (Worse) |
| :-: | :--- | :--- | :---: | :---: |
| **MV-02** | **Teacher View: Simama Distractor Analytics & 1-Click Remedial** | **Attractive (`A`)** | **1.00** | `0.00` |
| **MV-07** | **Analytics View: Zero-PII Funnel, Hesitation & Anomaly Agent** | **Attractive (`A`)** | **0.88** | `0.00` |
| **MV-05** | **Institution Admin: Cross-Stream Simama, Quotas & DPA Consent** | **One-Dimensional (`O`)** | **0.88** | **-0.75** |
| **MV-08** | **Public Marketing Pages (`/for-teachers`, `/for-institutions`, `/trust`)** | **One-Dimensional (`O`)** | **0.88** | **-0.62** |
| **MV-01** | **Teacher View: Classrooms, Bound Invites & Rotating PINs** | **One-Dimensional (`O`)** | **0.62** | **-1.00** |
| **MV-03** | **Teacher View: Manual / Windowed Collective Scheme Embargoes** | **Must-Be (`M`)** | `0.25` | **-1.00** |
| **MV-04** | **Institution Admin: Staff Verification Codes & Tenant Isolation** | **Must-Be (`M`)** | `0.12` | **-1.00** |
| **MV-06** | **Platform Admin: Lecturer KYC, IP Moderation & B2C Payouts** | **Must-Be (`M`)** | `0.12` | **-1.00** |

### 4.2 Jackson-Zave Verification (`multi_view_jz.json` via `jackson_zave_analyzer.py`)
- **`status`:** **`PASS`** (`4` specifications validated, **`0` errors**, **`0` warnings**).
- Verified triads ($E \land S \implies R$): `MV-UC-01` (Teacher Roster Isolation), `MV-UC-02` (Institution Tenant Scope), `MV-UC-03` (Platform Admin Governance), `MV-UC-04` (Analytics Zero-PII Boundary).
