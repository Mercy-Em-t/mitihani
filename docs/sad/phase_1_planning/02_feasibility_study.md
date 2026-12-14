# Phase 1: Feasibility Study (`02_feasibility_study.md`)

> **Methodology:** Dennis, Wixom, & Roth — *Systems Analysis and Design (5th Edition)*, Chapter 1: Feasibility Analysis & Appendix 1A (pp. 16–30)  
> **Document ID:** `MTI-SAD-P1-FEAS-002`  
> **Gate 1 Status:** **PASS** (NPV = `KES 4,678,111.33 > 0`, ROI = `143.89%`, Payback = `1.46 years / ~17 months`, Technical & Organizational risks mitigated).

---

## 1. Executive Feasibility Verdict

| Feasibility Dimension | Rating | Gate 1 Summary |
| :--- | :---: | :--- |
| **Technical Feasibility** | **High (Feasible)** | Core assessment, KNEC grading, `RubricGrader`, KaTeX/SVG math rendering, and Soft Honor Guard telemetry are already proven in `../mtihani`. Remaining enterprise extensions (PgBouncer pooling, RBAC/IDOR guards, SSE, Daraja STK/B2C, Simama aggregation) rely on mature, battle-tested primitives with explicit Phase 3 architectural gates. |
| **Economic Feasibility** | **Viable (ACCEPT)** | At a `12%` Kenyan cost-of-capital discount rate over a 3-year horizon (`KES 1,800,000` Year-0 dev; `KES 450k/620k/780k` opex; `KES 1,400k/3,200k/5,800k` benefits), **Cumulative NPV = `KES 4,678,111.33`**, **ROI = `143.89%`**, and **Break-Even = Year 2 (`1.46 years / ~17 months`)**. |
| **Organizational Feasibility** | **High (Feasible)** | Strong alignment with Kenyan tuition-center economics (replacing photocopying + manual marking) and teacher autonomy ("Digital Jesma" revenue share + `"Simama"` diagnostic pedagogy), supported by a low-friction Parallel Pilot Cutover and Lewin change playbook. |

---

## 2. Technical Feasibility Assessment

Following Dennis, Wixom & Roth (Ch. 1, pp. 18–20), technical feasibility evaluates **familiarity with application**, **familiarity with technology**, **project size**, and **compatibility**.

### 2.1 Capability & Risk Matrix

| Technical Risk Factor | Current Baseline (`../mtihani`) | Target v2 Complexity & Risk | Explicit Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Assessment Core & Math Rendering** | Proven in `../mtihani` (`Examination.ts`, `GradingEngine.ts`, `MathContent.tsx`, `MathDiagram.tsx`). | Low risk to extract; medium risk of KaTeX/chunk regressions during SPA split. | Extract pure domain services into `modules/core-engine`; enforce fail-closed ErrorBoundary + `localStorage` draft buffer + local KaTeX font/CSS bundling (`QA-COMP-07`, `NFR-10`). |
| **Multi-Tenant Isolation & Anti-Harvesting** | Flat schema without `classrooms`, `invites`, or embargo controls. | High risk if any IDOR or pre-release answer-key byte leaks (`S0` blocker). | Enforce allowlist DTO projections (`ResultSanitizer`), PostgreSQL RLS / mandatory `teacherId`/`classroomId` predicates, and automated `QA-SEC-01..07` CI hard-gates. |
| **8:00 a.m. Thundering-Herd & `00:00` Submit Storm** | Single SQLite/Postgres pool (`max: 8–20`) with JSON blobs. | Medium-High concurrency risk at `500–5,000` simultaneous exam starts/submits. | Normalize hot sitting/response tables to 3NF (`06_data_models_erd_3nf.md`), place PgBouncer transaction pooling in front of PostgreSQL 16, cache sanitized paper payloads in Redis, and enforce idempotent submit transactions (`QA-PERF-01..06`). |
| **M-Pesa Daraja & AI API Volatility** | Gemini 8s timeout fallback exists; Daraja absent. | Medium integration risk (duplicate callbacks, STK drops, LLM latency). | Enforce `UNIQUE(checkout_request_id)` + `SELECT ... FOR UPDATE` payout locking + Daraja STK Query reconciliation (`QA-INT-12`), plus 8s `AbortController` circuit breaker to `RubricGrader` (`QA-UNIT-05`). |
| **Dual-Stack Decision (TS/Node vs. Java 21)** | Prototype is TS/Express/React. | Moderate risk of mid-project stack churn if undecided. | Resolve via formal **Gate 3 Tech Stack Decision Matrix** (`07_architecture_and_structure_charts.md`) before Phase 4 coding begins; keep `QA-*` contracts stack-neutral. |

**Technical Verdict:** **Feasible.** Zero unproven frontier R&D is required; all high-impact risks have deterministic engineering mitigations and automated test contracts.

---

## 3. Economic Feasibility Analysis (Kenyan KES Model)

### 3.1 Cost & Benefit Assumptions (3-Year Projection, Kenyan Shillings — KES)

All monetary figures below are denominated in **Kenyan Shillings (KES)** using a conservative **12% annual discount rate** reflecting Kenyan commercial cost of capital / inflation-adjusted hurdle rate.

#### Development & Operational Costs (KES)
- **Year 0 Development Cost (`KES 1,800,000`):**
  - Core Engine, Separated Teacher/Student Modules & 3NF Postgres Migration (`KES 1,050,000`)
  - Safaricom Daraja STK/B2C & OTP Gateway Integration (`KES 300,000`)
  - Independent QA Automation (64-contract suite, Playwright, k6 load harness) & DPA 2019 Legal/Security Audit (`KES 450,000`)
- **Annual Operational Costs (`KES 450,000` Y1 / `KES 620,000` Y2 / `KES 780,000` Y3):**
  - Managed PostgreSQL 16 + PgBouncer + Redis + App Compute & CDN (`KES 210k` → `300k` → `390k`)
  - WhatsApp Cloud API / Africa's Talking Guardian & Login OTPs (`KES 100k` → `140k` → `180k`)
  - Bounded Gemini AI Examiner API budget + Support & Maintenance (`KES 140k` → `180k` → `210k`)

#### Tangible Benefits / Net Platform Gross Margin & Cost Savings (KES)
- **Year 1 (`KES 1,400,000`):** 8 pilot tuition centers/schools (`Academy 300` @ `KES 60,000/yr` = `480k`) + 2,500 paid B2C term passes/digital books (net platform 22% fee + direct Mtihani packs ≈ `KES 620k`) + avoided manual printing/marking cost across owned pilot cohorts (`KES 300k`).
- **Year 2 (`KES 3,200,000`):** 25 institutional campuses (`Starter`/`Academy`/`Enterprise` ≈ `KES 1,550k`) + 7,500 B2C term passes/books net margin (`KES 1,650k`).
- **Year 3 (`KES 5,800,000`):** 50+ schools & national tuition chains (`KES 2,900k`) + 14,000 B2C passes/Digital Jesma marketplace net margin (`KES 2,900k`).

### 3.2 Automated `feasibility_calc.py` Execution Output (Gate 1 Check)

Executed directly via:
```bash
python "C:\Users\user\.gemini\config\skills\systems-analysis-and-design-protocol\scripts\feasibility_calc.py" \
  --rate 0.12 \
  --dev 1800000 \
  --ops 450000 620000 780000 \
  --benefits 1400000 3200000 5800000 \
  --years 3
```

**Exact Verbatim CLI Output** *(Note: `feasibility_calc.py` renders currency symbols with `$` by script convention; all input magnitudes represent **KES**)*:

```markdown
### Economic Feasibility Analysis Summary (Dennis, Wixom & Roth)
| Financial Metric | Year 0 (Dev) | Year 1 | Year 2 | Year 3 | Total (PV) |
|---| ---: | ---: | ---: | ---: | ---: |
| **Total Benefits (Nominal)** | $0.00 | $1,400,000.00 | $3,200,000.00 | $5,800,000.00 | - |
| **PV of Benefits (12%)** | $0.00 | $1,250,000.00 | $2,551,020.41 | $4,128,325.44 | **$7,929,345.85** |
| **Total Costs (Nominal)** | $1,800,000.00 | $450,000.00 | $620,000.00 | $780,000.00 | - |
| **PV of Costs (12%)** | $1,800,000.00 | $401,785.71 | $494,260.20 | $555,188.59 | **$3,251,234.51** |
| **Net Present Value (Annual)** | $-1,800,000.00 | $848,214.29 | $2,056,760.20 | $3,573,136.84 | **$4,678,111.33** |
| **Cumulative Net Cash Flow (NPV)** | $-1,800,000.00 | $-951,785.71 | $1,104,974.49 | $4,678,111.33 | - |

- **Required Rate of Return (Discount Rate)**: 12%
- **Cumulative Net Present Value (NPV)**: **$4,678,111.33**
- **Return on Investment (ROI)**: **143.89%**
- **Break-Even Point (Payback Period)**: **Year 2 (1.46 years / ~17 months)**
- **Financial Recommendation**: **Viable (ACCEPT)**
```

### 3.3 Sensitivity Stress Test (Downside Scenario)
Even if Year 1–3 benefits underperform by `25%` (`KES 1.05M`, `2.40M`, `4.35M`) while costs remain unchanged:
- Discounted PV Benefits = `0.75 × KES 7,929,345.85 = KES 5,947,009.39`
- Downside NPV = `KES 5,947,009.39 - KES 3,251,234.51 = KES +2,695,774.88` (**still strongly positive**, ROI `82.92%`).

---

## 4. Organizational Feasibility Assessment

Evaluating strategic alignment and stakeholder adoption (Dennis, Wixom & Roth Ch. 1, pp. 26–29):

| Stakeholder Group | Organizational Alignment & Adoption Drivers | Friction Risks | Organizational Mitigation |
| :--- | :--- | :--- | :--- |
| **Tuition-Center Directors & Principals (`ACT-04`)** | Eliminates mock photocopying waste, prevents rival-tutor roster poaching via hard IDOR isolation, and provides branch-level mastery dashboards. | Fear of losing control over proprietary question banks or exposing student lists. | Teacher-initiated bound invites, tenant-scoped RLS, and Parallel Pilot onboarding (`09_implementation_and_cutover_plan.md`). |
| **Teachers / Lecturers (`ACT-03`)** | `"Kama umefail Number 2, simama!"` turns grading drudgery into immediate classroom remediation; `75%–80%` M-Pesa book rev-share creates new personal income. | Skepticism toward KYC verification delay or complex LaTeX authoring. | Fast 24h TSC/school-letter KYC review, visual KaTeX live preview + dry-run grader, and "Champion" peer workshops. |
| **Students & Parents (`ACT-02`)** | Mobile-first 1-question-per-screen UX, viral `CLEAN_RUN` Result Slips, instant study topic remediation, and M-Pesa affordability (`KES 150–499`). | Guardian OTP friction for `< 18` minors; anxiety over strict `00:00` timers or network drops. | Seamless WhatsApp/SMS guardian OTP flow, `localStorage` draft recovery, and clear `CLEAN_RUN` vs. `FLAGGED` audit transparency. |

---

## 5. Gate 1 Sign-Off Checklist

- [x] Business need and measurable KPIs defined (`BR-01` – `BR-10` in `01_system_request.md`).
- [x] Economic Feasibility confirms `NPV = KES 4,678,111.33 > 0`, `ROI = 143.89%`, Payback `1.46 years (~17 months)` via `feasibility_calc.py`.
- [x] Technical feasibility risks mapped to concrete architectural controls and `QA-*` contracts.
- [x] Organizational alignment and stakeholder friction mitigations established.
- **Gate 1 Decision:** **APPROVED — Proceed to Phase 2: Systems Analysis.**
