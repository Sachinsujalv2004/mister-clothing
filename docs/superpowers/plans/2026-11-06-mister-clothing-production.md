# MisterClothing Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the static prototype with a production-ready Mister Clothing G2W portal backed by DynamoDB and private S3, then publish it as a new GitHub repository and Vercel project named `MisterClothing`.

**Architecture:** A strict TypeScript Next.js application uses server-only AWS SDK repositories, workspace-derived keys, role policies, Better Auth-compatible password/session primitives, signed S3 quarantine uploads, and CDK-managed AWS resources. Domain logic is isolated from AWS adapters so it can be tested without production credentials. Vercel hosts the web application in Mumbai; AWS infrastructure remains unapplied until credentials are supplied.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Zod, AWS SDK v3, AWS CDK, Vitest, Testing Library, Playwright, Argon2, UUIDv7.

**Spec:** `docs/superpowers/specs/2026-11-06-g2w-production-dynamodb-design.md`

## Global Constraints

- One fixed workspace: Mister Clothing; product identity: G2W.
- Fixed protected owner: Milan Singal, username `milan`.
- Roles: owner, manager, salesperson; managers can never target the owner.
- All identifiers are server-generated UUIDv7 values and every seller-owned key includes the workspace.
- No static inventory or localStorage persistence.
- AWS region `ap-south-1`; Vercel region `bom1`.
- Private S3 only; quarantined uploads; no public URLs or browser AWS credentials.
- Owner-selected monthly budget defaults to USD 20 with 90% and 100% protective states.
- No customer path uses DynamoDB Scan.

## Review Focus

- Cross-workspace IDs must never bypass workspace-derived keys; test swapped workspace/item IDs.
- Owner mutations by managers must fail even with forged request bodies; test all owner-target actions.
- Upload declarations must reserve quota atomically and reject size/type/count overflow before signing.
- Expired, disabled and revision-mismatched sessions must fail closed.
- Missing/malformed AWS configuration must show safe health states without leaking identifiers or raw SDK errors.

---

### Task 1: Application foundation and domain contracts

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `src/app/**`, `src/domain/**`, `src/config/**`
- Test: `src/domain/**/*.test.ts`

**Interfaces:**
- Produces: role policies, UUID helpers, environment parser, stock/user schemas, cost-control calculations.

- [ ] Write failing tests for owner protection, manager/sales permissions, fixed workspace identity, UUID generation and 90%/100% budget states.
- [ ] Run focused tests and verify expected missing-module failures.
- [ ] Implement the minimal domain/config modules and application shell.
- [ ] Run the complete suite and TypeScript check.

### Task 2: Authentication and protected routing

**Files:**
- Create: `src/auth/**`, `src/app/login/**`, `src/app/bootstrap/**`, `src/middleware.ts`
- Test: `src/auth/**/*.test.ts`

**Interfaces:**
- Consumes: environment parser and role policy.
- Produces: `requireSession()`, password hashing, opaque session cookies, bootstrap/recovery validation.

- [ ] Write failing tests for fixed owner bootstrap, generic login errors, session digest/revision checks and recovery invalidation.
- [ ] Verify red tests.
- [ ] Implement authentication services and branded login/bootstrap/recovery pages.
- [ ] Verify tests and type check.

### Task 3: DynamoDB repositories and access patterns

**Files:**
- Create: `src/aws/dynamo/**`, `src/repositories/**`, `src/app/api/{auth,users,stock,catalogues}/**`
- Test: `src/repositories/**/*.test.ts`

**Interfaces:**
- Produces: identity, workspace, inventory, catalogue, audit and rate-limit repositories using Query/Get/transactions only.

- [ ] Write failing repository tests for unique usernames/SKUs, workspace-scoped keys, optimistic versions, pagination and role enforcement.
- [ ] Verify red tests.
- [ ] Implement repositories and authenticated API routes with Zod boundaries.
- [ ] Verify no source customer path contains a DynamoDB Scan command.

### Task 4: Private S3 image pipeline and carousel

**Files:**
- Create: `src/aws/s3/**`, `src/app/api/uploads/**`, `src/components/image-carousel.tsx`, `infra/lambda/image-processor.ts`
- Test: `src/aws/s3/**/*.test.ts`, `src/components/image-carousel.test.tsx`

**Interfaces:**
- Produces: quota reservation, presigned POST intent, signed reads, ordered carousel and Lambda processor contract.

- [ ] Write failing tests for exact-key policies, content-length/type limits, quota races, signed-read expiry and carousel keyboard behavior.
- [ ] Verify red tests.
- [ ] Implement S3 adapters, endpoints, UI and quarantined processor contract.
- [ ] Verify tests, accessibility assertions and type check.

### Task 5: Stock, team, catalogue and settings experiences

**Files:**
- Create: `src/app/(portal)/**`, `src/components/**`, `src/services/**`
- Test: `src/services/**/*.test.ts`, component tests

**Interfaces:**
- Consumes: authenticated repositories and image pipeline.
- Produces: empty stock library, CRUD forms, team administration, catalogues, health and editable budget settings.

- [ ] Write failing tests for no seeded stock, brand field, variants, protected owner UI, catalogue limits, health redaction and budget edits.
- [ ] Verify red tests.
- [ ] Implement responsive portal screens and server mutations.
- [ ] Verify tests and production build.

### Task 6: AWS infrastructure and operations

**Files:**
- Create: `infra/**`, `.env.example`, `docs/deployment.md`
- Test: `infra/**/*.test.ts`

**Interfaces:**
- Produces: CDK stacks for DynamoDB, S3, Lambda, IAM, PITR, alarms, budget integration and isolated environments.

- [ ] Write failing CDK assertions for public-access blocks, TLS-only policy, deletion protection, PITR, capacity ceilings and least privilege.
- [ ] Verify red tests.
- [ ] Implement stacks, environment contract and runbook.
- [ ] Synthesize CDK and verify no wildcard runtime resource actions.

### Task 7: End-to-end verification and legacy removal

**Files:**
- Create: `e2e/**`, `playwright.config.ts`
- Remove: obsolete static prototype runtime files after equivalent UI is present.

**Interfaces:**
- Produces: reproducible quality gate.

- [ ] Add journeys for bootstrap/login, owner protection, empty stock, stock brand/images and settings health.
- [ ] Run unit, integration, type, lint, build and browser checks.
- [ ] Run dependency audit and secret scan; document AWS-dependent checks not runnable without credentials.

### Task 8: GitHub and Vercel publication

**Files:**
- Modify: `README.md`, `vercel.json`

**Interfaces:**
- Produces: new GitHub repository and Vercel project named `MisterClothing`.

- [ ] Confirm the worktree contains no secrets or production `.env` values.
- [ ] Create a clean production commit.
- [ ] Create the new GitHub repository and push the branch.
- [ ] Create/link the Vercel project in `bom1`, configure non-secret defaults, and deploy.
- [ ] Report the URLs and exact missing AWS environment variables; do not claim AWS health until credentials are supplied.

