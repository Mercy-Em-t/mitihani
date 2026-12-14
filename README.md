# Mtihani Platform (`mtihani-platform`)

> **Digital Jesma / KCSE Made Familiar** powered by **"Kama umefail Number 2, simama!"** item-level misconception analytics, anti-harvesting exam controls, and teacher-initiated classroom isolation.

This standalone production repository separates Mtihani's working prototype (preserved untouched in `../mtihani`) into modular engineering blueprints and decoupled runtime modules:

## Repository Structure

```text
mtihani-platform/
├── docs/
│   ├── requirements/         # ISO/IEC/IEEE 29148 10-Phase Requirements Engineering & SRS
│   ├── qa/                   # IEEE 829 Master QA Plan, Test Pyramid Contracts & Quality Gates
│   └── sad/                  # Dennis, Wixom & Roth 4-Phase Systems Analysis & Design
└── modules/
    ├── core-engine/          # Canonical domain, grading engine, KaTeX validator, DB pooling & IAM
    ├── teacher-module/       # Teacher Portal, Simama analytics, classroom & invite provisioning
    └── student-module/       # Student Exam Hall, Soft Honor Guard, Result Slip & Revision Library
```

## Connecting to GitHub

This repository is initialized locally on `main`. Note that `gh` CLI is not installed on this workstation; after creating a repository on GitHub, push cleanly with:

```bash
git remote add origin <GITHUB_REPO_URL>
git push -u origin main
```

## Prototype Baseline

The working full-stack v1 prototype remains preserved untouched at `../mtihani` (running the exam hall, Soft Honor Guard, KaTeX math renderer, SVG geometry diagrams, per-option distractor rationales, and in-app study library).
