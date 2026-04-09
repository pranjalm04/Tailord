---
name: resume-tailor-architecture
description: >-
  Defines architecture for the Resume Tailor Chrome extension: LLM calls with
  JSON schemas and validation, pipeline-oriented features with typed steps,
  Manifest V3 separation (content script, background, popup), and typed
  chrome.storage.local access. Use when implementing or reviewing extension
  features, prompts, storage, messaging, or the
  parse→detect→score→tailor→latex→pdf workflow.
---

# Resume Tailor — architecture skill

Apply this skill when changing or reviewing code for the extension’s data flow, LLM usage, Chrome layers, or persistence.

## LLM integration

- Use **structured JSON outputs only**; define the expected shape (TypeScript types + runtime validation) **before** calling the model.
- **Validate every response**; treat model output as untrusted. Never render or persist raw strings without parsing and checks.
- **Separate prompts from code**: keep templates in `prompts/` (or equivalent), one module per task. Do not embed long prompts in UI components.
- **One prompt domain per task** — distinct modules/templates for:
  - job detection
  - scoring
  - tailoring
  - LaTeX generation
- For each LLM call define explicitly: inputs, prompt template, expected output schema, parser/validator, and failure behavior (retry, user message, fallback).
- **Handle invalid, empty, or partial JSON**: narrow types after validation; surface recoverable errors in UI; log without leaking resume or PII.

## Pipeline design

- Build features as **pipelines**, not ad hoc call chains. Canonical flow:

  `parse → detect → score → tailor → latex → pdf`

- Each step must have **clear input and output types** exported from `types/` or domain modules.
- **Do not mix responsibilities** across steps (e.g. no scoring inside tailoring; no DOM work in domain transforms).
- **Steps should be testable in isolation** with pure inputs/outputs where possible.
- Prefer **pure functions** for transformations between typed values; isolate side effects (network, storage, `chrome.*`) at edges.

## Chrome extension (MV3)

- **Separation of roles**:
  - **Content script**: page extraction and cheap heuristics only; minimal logic.
  - **Background / service worker**: orchestration, messaging, coordination with APIs; no heavy UI.
  - **Popup (and other UI entrypoints)**: presentation and user actions; keep business logic in hooks/domain/services.
- Use **typed message contracts** (discriminated unions or namespaced payloads); centralize send/receive helpers.
- **Do not scatter** `chrome.*` calls — wrap in small modules under `storage/`, messaging, tabs, etc.
- **Handle failures**: missing tab, restricted URLs, permission denials, navigation — fail gracefully with user-visible messaging.
- Prefer **robust extraction** (normalize text, avoid single-site magic) over brittle DOM selectors; document assumptions when selectors are unavoidable.
- **Minimize permissions** in the manifest; justify each permission.

## Storage

- Persist via **`chrome.storage.local` only through a typed wrapper** (single module or small set of functions).
- Define a **versioned schema** and **centralized keys** (no string literals scattered in components).
- **Validate on read** (e.g. schema decode / guards); **provide safe defaults** when data is missing or migrates.
- Treat stored profile, resume, rules, and job text as **sensitive**: no logging of full content; no sending to analytics.

## Definition of done (cross-cutting)

- Types and validators at boundaries (LLM, API, storage, messages).
- Errors handled for async flows: idle, loading, success, recoverable failure.
- New non-trivial logic has or updates **unit tests** for happy path, invalid input, and failure path where practical.
