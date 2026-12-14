# Phase 2: Process Models — Data Flow Diagrams (`05_process_models_dfd.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 5: Process Modeling (pp. 180–218, Gane & Sarson / DeMarco rules)  
> **Document ID:** `MTI-SAD-P2-DFD-005`  
> **Machine-Validated Models:** [`dfd_model.json`](./dfd_model.json) (Level 0) & [`dfd_l1_p1.json`](./dfd_l1_p1.json) – [`dfd_l1_p5.json`](./dfd_l1_p5.json) (Level 1 Child DFDs)

---

## 1. Context Diagram (Level -1)

The Context Diagram establishes the **Mtihani v2+ Platform (`0`)** system boundary and all data flows exchanged with the six external entities (`E1`–`E6`).

```mermaid
flowchart LR
    E1["E1: Lecturer / Teacher"]
    E2["E2: Student / Guest Candidate"]
    E3["E3: Guardian (Minor Consent)"]
    E4["E4: Institution / Platform Admin"]
    E5["E5: M-Pesa Daraja Gateway"]
    E6["E6: Gemini AI Examiner"]

    SYS(("0: Mtihani v2+ Assessment & Analytics Platform"))

    E1 -->|"KYC Dossier, Classroom Config, Bound Invite, Paper, Live Grid Sub, Analytics/CSV Req, Payout Req"| SYS
    SYS -->|"Verified JWT, Classroom PIN, Invite Link, Live SSE Stream, Simama Heatmap/CSV/Remedial, Payout Statement"| E1

    E2 -->|"Profile & DOB, Bound Invite + PIN, Session Start/Answers/Telemetry, Book Checkout"| SYS
    SYS -->|"Student Token, Enrollment Conf, Sanitized Paper/Embargoed Slip/Study Notes, STK Prompt & Book Entitlement"| E2

    SYS -->|"Guardian Minor Consent OTP"| E3
    E3 -->|"Verified Guardian OTP Confirmation"| SYS

    E4 -->|"KYC Approval, Erasure Directive, Seat Cap & Bulk Roster, Branch Rollup Req, B2B Seat PO"| SYS
    SYS -->|"Verification Queue, DPA Audit Report, Branch Utilization, Cross-Branch Mastery, Seat Receipt"| E4

    SYS -->|"Daraja STK Push, Query & B2C Disbursement"| E5
    E5 -->|"Signed Daraja STK & B2C Callback"| SYS

    SYS -->|"Structured Answer & Rubric Prompt"| E6
    E6 -->|"AI Rubric Mark Allocation"| SYS
```

---

## 2. Level 0 Data Flow Diagram (`dfd_model.json`)

All five top-level processes use **Verb-Noun** naming, communicate across **7 balanced Data Stores (`D1`–`D7`)** (zero illegal `Entity↔Entity`, `Store↔Store`, or `Entity↔Store` flows), and maintain strict boundary parity with their Level 1 child diagrams.

```mermaid
flowchart TB
    %% External Entities
    E1["E1: Lecturer / Teacher"]
    E2["E2: Student / Guest Candidate"]
    E3["E3: Guardian (Minor Consent)"]
    E4["E4: Institution / Platform Admin"]
    E5["E5: M-Pesa Daraja Gateway"]
    E6["E6: Gemini AI Examiner"]

    %% Processes
    P1(("1.0 Verify Lecturer & Govern Identity"))
    P2(("2.0 Provision Classrooms & Exam Windows"))
    P3(("3.0 Deliver Exam Session & Enforce Embargo"))
    P4(("4.0 Compute Simama Analytics & Remediation"))
    P5(("5.0 Process M-Pesa Commerce & Payouts"))

    %% Data Stores
    D1[("D1: Users & Lecturer KYC Store")]
    D2[("D2: Classrooms & Invites Store")]
    D3[("D3: Examinations & Topics Store")]
    D4[("D4: Exam Windows & Embargo Store")]
    D5[("D5: Exam Sessions & Responses Store")]
    D6[("D6: Subscriptions & Books Store")]
    D7[("D7: M-Pesa Ledger Store")]

    %% Process 1.0 Flows
    E1 -->|"Lecturer KYC Dossier & Credentials"| P1
    P1 -->|"Verified Lecturer JWT & KYC Status"| E1
    E4 -->|"KYC Approval & Erasure Directive"| P1
    P1 -->|"Verification Queue & DPA Audit Report"| E4
    E2 -->|"Student Profile & DOB Registration"| P1
    P1 -->|"Authenticated Student Token"| E2
    P1 -->|"Guardian Minor Consent OTP"| E3
    E3 -->|"Verified Guardian OTP Confirmation"| P1
    P1 <-->|"Identity, KYC & Audit Records"| D1

    %% Process 2.0 Flows
    E1 -->|"Classroom Config, Bound Invite & Exam Paper"| P2
    P2 -->|"Classroom PIN, Invite Link & Dry-Run Result"| E1
    E2 -->|"Bound Invite Token & Classroom PIN"| P2
    P2 -->|"Enrollment Confirmation & Window Schedule"| E2
    E4 -->|"Institutional Seat Cap & Bulk Roster"| P2
    P2 -->|"Branch Utilization & Roster Status"| E4
    D1 <-->|"KYC/Consent & Audit Log"| P2
    P2 <-->|"Classroom, Invite & Enrollment"| D2
    P2 <-->|"Validated Paper & Version"| D3
    P2 <-->|"Window Lock & Scheme Release"| D4
    D6 -->|"Institutional Seat Quota Record"| P2

    %% Process 3.0 Flows
    E2 -->|"Session Start, Answers & Integrity Telemetry"| P3
    P3 -->|"Sanitized Shuffled Paper, Embargoed Slip & Study Notes"| E2
    E1 -->|"Live Grid Subscription Request"| P3
    P3 -->|"Live Phones-Out SSE Integrity Stream"| E1
    P3 -->|"Structured Answer & Rubric Prompt"| E6
    E6 -->|"AI Rubric Mark Allocation"| P3
    D2 -->|"Active Classroom Membership Check"| P3
    D3 -->|"Paper Questions, Marking Points & Study Topics"| P3
    D4 -->|"Window Bounds & Scheme Release Timestamp"| P3
    D6 -->|"Active Subscription Entitlement"| P3
    P3 <-->|"Session, Shuffle, Responses & Telemetry"| D5

    %% Process 4.0 Flows
    E1 -->|"Simama Analytics, Remedial & CSV Export Request"| P4
    P4 -->|"Simama Distractor Heatmap, Merit CSV & Remedial Quiz"| E1
    E4 -->|"Branch Benchmark Rollup Request"| P4
    P4 -->|"Cross-Branch Mastery Report"| E4
    D2 -->|"Classroom Cohort Roster"| P4
    D3 -->|"Canonical Questions & Distractor Rationales"| P4
    D5 -->|"Primary Cohort Graded Responses & Flags"| P4
    P4 -->|"Generated Remedial Micro-Quiz Paper"| D3
    P4 -->|"Assigned Remedial Window"| D4

    %% Process 5.0 Flows
    E2 -->|"Book Checkout Request & M-Pesa Phone"| P5
    P5 -->|"STK Prompt & Unlocked Book Entitlement"| E2
    E1 -->|"Teacher Payout & Earnings Ledger Request"| P5
    P5 -->|"Author Revenue Statement & Payout Confirmation"| E1
    E4 -->|"B2B Seat License Purchase Order"| P5
    P5 -->|"Institutional Seat Allocation Receipt"| E4
    P5 -->|"Daraja STK Push, Query & B2C Disbursement"| E5
    E5 -->|"Signed Daraja STK & B2C Callback"| P5
    D1 <-->|"Payout Destination & Audit"| P5
    P5 <-->|"Subscriptions & Split Config"| D6
    P5 <-->|"Idempotent Ledger & Payout Lock"| D7
```

---

## 3. Level 1 Child DFDs (Balanced Decompositions)

### 3.1 Level 1 — Process `1.0`: Verify Lecturer & Govern Identity ([`dfd_l1_p1.json`](./dfd_l1_p1.json))
- `1.1 Register & Hash User Credentials` → `1.2 Review Lecturer KYC Dossier` → `1.3 Verify Minor Guardian OTP` → `1.4 Execute DPA Erasure & Audit Log`.

### 3.2 Level 1 — Process `2.0`: Provision Classrooms & Exam Windows ([`dfd_l1_p2.json`](./dfd_l1_p2.json))

```mermaid
flowchart TB
    E1["E1: Lecturer / Teacher"]
    E2["E2: Student / Guest Candidate"]
    E4["E4: Institution / Platform Admin"]

    P21(("2.1 Create Classroom & Issue Bound Invite"))
    P22(("2.2 Claim Bound Invite & Revoke Membership"))
    P23(("2.3 Author Paper & Snapshot Version"))
    P24(("2.4 Schedule Exam Window & Release Scheme"))

    D1[("D1: Users & KYC")]
    D2[("D2: Classrooms & Invites")]
    D3[("D3: Exams & Topics")]
    D4[("D4: Exam Windows")]
    D6[("D6: Subscriptions")]

    E1 -->|"Classroom Config, Bound Invite & Exam Paper"| P21
    E4 -->|"Institutional Seat Cap & Bulk Roster"| P21
    D1 -->|"Verified Lecturer Status"| P21
    D6 -->|"Institutional Seat Quota"| P21
    P21 -->|"Isolated Classroom & Bound Single-Use Invite"| D2
    P21 -->|"Classroom PIN, Invite Link & Dry-Run Result"| E1
    P21 -->|"Branch Utilization & Roster Status"| E4
    P21 -->|"Teacher Exam Paper Draft"| P23

    E2 -->|"Bound Invite Token & Classroom PIN"| P22
    D2 -->|"Pending Bound Invite Record"| P22
    D1 -->|"Student Age & Guardian Consent Status"| P22
    P22 -->|"Active or Revoked Enrollment Row"| D2
    P22 -->|"Enrollment Mutation Audit Log"| D1
    P22 -->|"Enrollment Confirmation & Window Schedule"| E2

    P23 <-->|"Validated Paper Version & Schema"| D3
    P23 -->|"Published Paper Version ID"| P24
    P24 <-->|"8AM Window Lock & Embargo Status"| D4
    P24 -->|"Scheme Release Audit Event"| D1
```

### 3.3 Level 1 — Process `3.0`: Deliver Exam Session & Enforce Embargo ([`dfd_l1_p3.json`](./dfd_l1_p3.json))

```mermaid
flowchart TB
    E1["E1: Lecturer / Teacher"]
    E2["E2: Student / Guest Candidate"]
    E6["E6: Gemini AI Examiner"]

    P31(("3.1 Start Session & Shuffle Options"))
    P32(("3.2 Capture Telemetry & Stream SSE"))
    P33(("3.3 Grade Script & Fallback AI"))
    P34(("3.4 Project Embargoed Result & Study Bridge"))

    D2[("D2: Classrooms")]
    D3[("D3: Exams & Topics")]
    D4[("D4: Exam Windows")]
    D5[("D5: Sessions & Responses")]
    D6[("D6: Subscriptions")]

    E2 -->|"Session Start, Answers & Integrity Telemetry"| P31
    D2 -->|"Active Membership Verification"| P31
    D4 -->|"Window Schedule & Attempt Check"| P31
    D6 -->|"Book Subscription Entitlement"| P31
    D3 -->|"Canonical Paper & Question Set"| P31
    P31 -->|"New Exam Session & Shuffled Option Order"| D5
    P31 -->|"Client Integrity Events & Progress"| P32
    P31 -->|"Submitted Answers & Timeout Flag"| P33

    E1 -->|"Live Grid Subscription Request"| P32
    P32 -->|"Persisted PREVENTED & BREACHED Events"| D5
    P32 -->|"Live Phones-Out SSE Integrity Stream"| E1

    D3 -->|"Canonical Option IDs & Marking Points"| P33
    D5 -->|"Session Telemetry & Existing Result"| P33
    P33 -->|"Structured Answer & Rubric Prompt"| E6
    E6 -->|"AI Rubric Mark Allocation"| P33
    P33 -->|"Graded Responses & KNEC Result"| D5
    P33 -->|"Full Graded Result Record"| P34

    D4 -->|"Window End & Manual Release Timestamp"| P34
    D3 -->|"Revision StudyTopic Content"| P34
    P34 -->|"Sanitized Shuffled Paper, Embargoed Slip & Study Notes"| E2
```

### 3.4 Level 1 — Process `4.0`: Compute Simama Analytics & Remediation ([`dfd_l1_p4.json`](./dfd_l1_p4.json))

```mermaid
flowchart TB
    E1["E1: Lecturer / Teacher"]
    E4["E4: Institution / Platform Admin"]

    P41(("4.1 Aggregate Canonical Distractor Clusters"))
    P42(("4.2 Compute Topic Mastery Deltas"))
    P43(("4.3 Generate Remedial Micro-Quiz"))
    P44(("4.4 Export Merit CSV & WhatsApp Cards"))

    D2[("D2: Classrooms")]
    D3[("D3: Exams & Topics")]
    D4[("D4: Exam Windows")]
    D5[("D5: Sessions & Responses")]

    E1 -->|"Simama Analytics, Remedial & CSV Export Request"| P41
    D5 -->|"Primary Cohort Canonical Responses"| P41
    D3 -->|"Option Rationales & Topic Tags"| P41
    D2 -->|"Classroom Ownership & Roster"| P41
    P41 -->|"Per-Item Fail Rates & Simama List"| P42
    P41 -->|"Cohort Item & Integrity Summary"| P44

    E4 -->|"Branch Benchmark Rollup Request"| P42
    P42 -->|"Cross-Branch Mastery Report"| E4
    P42 -->|"Topics Below 60% Threshold"| P43

    P43 -->|"New Remedial Micro-Quiz Examination"| D3
    P43 -->|"Targeted Remedial Exam Window"| D4
    P43 -->|"Remedial Draft & Target Student List"| P44

    D5 -->|"Final Candidate Scores & Breaches"| P44
    P44 -->|"Simama Distractor Heatmap, Merit CSV & Remedial Quiz"| E1
```

### 3.5 Level 1 — Process `5.0`: Process M-Pesa Commerce & Payouts ([`dfd_l1_p5.json`](./dfd_l1_p5.json))
- `5.1 Initiate M-Pesa STK Push` → `5.2 Reconcile Idempotent Payment Callback` → `5.3 Provision Book & Seat Entitlements` → `5.4 Execute Locked B2C Author Payout`.

---

## 4. Automated `dfd_validator.py` Verification Audit (Gate 2 Check)

All six DFD JSON models (`dfd_model.json` and `dfd_l1_p1.json`–`dfd_l1_p5.json`) were validated directly with:
```powershell
python "C:\Users\user\.gemini\config\skills\systems-analysis-and-design-protocol\scripts\dfd_validator.py" --file <dfd_json>
```

**Exact Verbatim Validator Output:**

```json
=== dfd_model.json ===
{
  "status": "PASS",
  "error_count": 0,
  "warning_count": 0,
  "errors": [],
  "warnings": [],
  "passed_rules": [],
  "summary": "PASS: 0 error(s), 0 warning(s)."
}
=== dfd_l1_p1.json ===
{
  "status": "PASS",
  "error_count": 0,
  "warning_count": 0,
  "errors": [],
  "warnings": [],
  "passed_rules": [
    "Level Balancing verified: Parent boundary inputs/outputs match child boundary."
  ],
  "summary": "PASS: 0 error(s), 0 warning(s)."
}
=== dfd_l1_p2.json ===
{
  "status": "PASS",
  "error_count": 0,
  "warning_count": 0,
  "errors": [],
  "warnings": [],
  "passed_rules": [
    "Level Balancing verified: Parent boundary inputs/outputs match child boundary."
  ],
  "summary": "PASS: 0 error(s), 0 warning(s)."
}
=== dfd_l1_p3.json ===
{
  "status": "PASS",
  "error_count": 0,
  "warning_count": 0,
  "errors": [],
  "warnings": [],
  "passed_rules": [
    "Level Balancing verified: Parent boundary inputs/outputs match child boundary."
  ],
  "summary": "PASS: 0 error(s), 0 warning(s)."
}
=== dfd_l1_p4.json ===
{
  "status": "PASS",
  "error_count": 0,
  "warning_count": 0,
  "errors": [],
  "warnings": [],
  "passed_rules": [
    "Level Balancing verified: Parent boundary inputs/outputs match child boundary."
  ],
  "summary": "PASS: 0 error(s), 0 warning(s)."
}
=== dfd_l1_p5.json ===
{
  "status": "PASS",
  "error_count": 0,
  "warning_count": 0,
  "errors": [],
  "warnings": [],
  "passed_rules": [
    "Level Balancing verified: Parent boundary inputs/outputs match child boundary."
  ],
  "summary": "PASS: 0 error(s), 0 warning(s)."
}
```
