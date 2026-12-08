# Demo-Parity Catalogues and Sharing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the owned G2W demo visual system with real workspace-scoped stock selection, tags, reusable collections, saved catalogues and customer-safe share exports for Mister Clothing.

**Architecture:** Extend the existing Next.js application with focused DynamoDB repositories and authenticated route handlers. Denormalized inventory card projections support bounded Query-based browsing; collections/catalogues use revisioned staged writes; export jobs use SQS and a private Lambda/S3 pipeline. React client components reproduce the original demo interactions while all durable state remains server-side.

**Tech Stack:** Next.js 16, React 19, TypeScript 6, AWS SDK v3, DynamoDB, private S3, SQS/Lambda, CDK v2, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-06-demo-parity-catalogues-sharing-design.md`

## Global Constraints

- Use `₹` per piece; never add GST/tax wording.
- Use UUIDv7 identifiers and derive workspace/role exclusively from the authenticated session.
- Query/Get only in customer-facing code; no DynamoDB Scan.
- Keep S3 private and return only short-lived signed URLs.
- Owners/managers mutate stock, tags, collections and catalogues; salespeople only view/select/share.
- Keep catalogue/export limits at 90 items, 100 images and 250 MB declared bytes.
- Preserve the original demo tokens/layout; remove sample/prototype content and dead controls.

## Review Focus

- Stale/tampered pagination cursors return 400 without reading another workspace.
- Concurrent stock/catalogue edits reject stale revisions rather than overwriting.
- Missing/archived stock or deleted images remain reviewable and cannot silently enter exports.
- Export allowlists make costs, internal notes and private IDs impossible to include.
- Failed/abandoned staged writes and export jobs release reservations and reconcile status.

---

### Task 1: Security and Operational Foundations

**Files:**
- Create: `src/security/origin.ts`, `src/security/rate-limit.ts`, `src/repositories/audit.ts`
- Modify: `src/auth/auth.ts`, `src/repositories/identity.ts`, `src/app/api/auth/{login,bootstrap,recover}/route.ts`
- Test: `src/security/origin.test.ts`, `src/security/rate-limit.test.ts`, `src/repositories/audit.test.ts`

**Interfaces:**
- Produces: `requireSameOrigin(request): void`, `consumeRateLimit(input): Promise<void>`, `writeAudit(event): Promise<void>`, friendly configuration responses.

- [ ] Write failing tests for rejected cross-origin mutations, isolated TTL counters, fail-closed sensitive routes, redacted audit records and friendly 503 configuration errors.
- [ ] Run `npm test -- src/security src/repositories/audit.test.ts` and confirm failures identify missing modules.
- [ ] Implement the interfaces and apply exact login/bootstrap/recovery limits from the production spec.
- [ ] Run focused tests, then `npm run typecheck`.
- [ ] Commit: `feat: add mutation security and audit foundations`.

### Task 2: Revisioned Inventory, Card Projections and Tags

**Files:**
- Modify: `src/domain/stock.ts`, `src/repositories/keys.ts`, `src/repositories/inventory.ts`, `src/app/api/stock/route.ts`
- Create: `src/repositories/tags.ts`, `src/app/api/stock/[itemId]/route.ts`, `src/app/api/tags/route.ts`, `src/app/api/tags/[tagId]/route.ts`
- Test: `src/repositories/inventory.test.ts`, `src/repositories/tags.test.ts`, route tests beside handlers.

**Interfaces:**
- Produces: `listStockPage(query): Promise<StockPage>`, `updateStock(input, expectedRevision)`, `archiveStock(itemId, expectedRevision)`, `listTags()`, `renameOrMergeTag()`.

- [ ] Write failing tests for newest-first cursor pages, denormalized card fields, normalized tag counts, stale revisions, workspace isolation and invalid cursors.
- [ ] Run the focused tests and confirm red state.
- [ ] Implement canonical items plus lookup/card projections using idempotent staged transactions capped below DynamoDB limits.
- [ ] Add owner/manager edit/archive routes with origin, rate-limit and audit enforcement.
- [ ] Run focused tests, full unit suite and typecheck.
- [ ] Commit: `feat: add revisioned stock browsing and tag management`.

### Task 3: Reusable Collections

**Files:**
- Create: `src/domain/collections.ts`, `src/repositories/collections.ts`, `src/app/api/collections/route.ts`, `src/app/api/collections/[collectionId]/route.ts`
- Test: matching `.test.ts` files.

**Interfaces:**
- Produces: `createCollection`, `updateCollection`, `archiveCollection`, `listCollections`, `resolveCollectionPage`.

- [ ] Write failing tests for item/tag-rule unions, duplicate removal, pagination, revision conflicts, 90-entry staging and sales read-only access.
- [ ] Run focused tests and confirm failures.
- [ ] Implement workspace-prefixed header/entry records and authenticated routes.
- [ ] Run focused tests and typecheck.
- [ ] Commit: `feat: add reusable stock collections`.

### Task 4: Saved Catalogues

**Files:**
- Create: `src/domain/catalogues.ts`, `src/repositories/catalogues.ts`, `src/app/api/catalogues/route.ts`, `src/app/api/catalogues/[catalogueId]/route.ts`
- Test: matching repository/route tests.

**Interfaces:**
- Produces: `createCatalogue`, `updateCatalogue`, `archiveCatalogue`, `deleteCatalogue`, `listCatalogues`, `getCatalogue`.

- [ ] Write failing tests for 90-item cap, explicit item/image order, duplicate rejection, stale/archived references, revision conflicts and owner/manager-only mutation.
- [ ] Run focused tests and confirm failures.
- [ ] Implement revisioned staged catalogue persistence and role-aware APIs.
- [ ] Run focused tests, full unit suite and typecheck.
- [ ] Commit: `feat: add production saved catalogues`.

### Task 5: Private Export Job Pipeline

**Files:**
- Create: `src/domain/exports.ts`, `src/repositories/exports.ts`, `src/app/api/exports/route.ts`, `src/app/api/exports/[exportId]/route.ts`, `infra/lambda/export-processor.*`
- Modify: `infra/stack.ts`, `infra/stack.test.ts`
- Test: domain/repository/route tests and Lambda fixture tests.

**Interfaces:**
- Produces: `prepareExport`, `getExportStatus`, `retryExport`, SQS worker with idempotent export UUID claim.

- [ ] Write failing tests for public-field allowlist, ₹ formatting, no tax/internal fields, limits, cost-state pause, retry/DLQ behavior and reservation release.
- [ ] Run focused tests and confirm failures.
- [ ] Implement export records, encrypted SQS/DLQ, private seven-day S3 prefix lifecycle and bounded Lambda renderer.
- [ ] Test EXIF stripping, MIME/magic/megapixel rejection and signed output downloads.
- [ ] Run tests, `npm run cdk:synth -- -c environment=production`, and typecheck.
- [ ] Commit: `feat: add private catalogue export pipeline`.

### Task 6: Demo-Parity Application Shell

**Files:**
- Modify: `src/app/styles.css`, `src/components/portal-shell.tsx`, portal layout and metadata.
- Create: `src/components/workspace-nav.tsx`, `src/components/workspace-topbar.tsx`
- Test: component tests and Playwright visual fixtures.

**Interfaces:**
- Produces: responsive role-aware shell used by all portal screens.

- [ ] Write failing component tests for Mister identity, role navigation and removal of prototype/sample copy.
- [ ] Port exact original CSS tokens, typography, widths, spacing, radii and desktop/mobile breakpoints.
- [ ] Capture 1440×1000 and 390×844 shell states and compare against the repository reference.
- [ ] Run component tests, lint and typecheck.
- [ ] Commit: `feat: restore the G2W demo visual system`.

### Task 7: Stock Library Selection Experience

**Files:**
- Modify: `src/app/(portal)/stock/page.tsx`, stock detail/new pages.
- Create: `src/components/stock-library.tsx`, `stock-card.tsx`, `stock-filters.tsx`, `selection-bar.tsx`, `stock-editor.tsx`.
- Test: component and route integration tests.

**Interfaces:**
- Consumes: `StockPage`, tag/collection filters and signed display image URLs.
- Produces: session-scoped selection IDs for catalogue/share actions.

- [ ] Write failing tests for search/category/tag filters, select visible, stale selection cleanup, ₹ cards, empty/loading/error states and role-aware editing.
- [ ] Implement demo-parity stats, filters, cards, selection bar and edit dialog without sample data.
- [ ] Run focused tests and mobile/desktop Playwright journeys.
- [ ] Commit: `feat: build the selectable stock studio`.

### Task 8: Tags, Collections and Catalogue Screens

**Files:**
- Modify: `src/app/(portal)/catalogues/page.tsx`
- Create: portal tags/collections pages and components for management, catalogue cards/editor and stale-item warnings.
- Test: component and Playwright journey tests.

**Interfaces:**
- Consumes: Tasks 3–4 APIs and selection state.

- [ ] Write failing tests for role permissions, collection item/tag rules, catalogue creation from selection, ordering, cover images and sales read-only behavior.
- [ ] Implement demo-parity screens with real empty/loading/failure states.
- [ ] Run focused tests and desktop/mobile journeys.
- [ ] Commit: `feat: add collection and catalogue workspaces`.

### Task 9: Share Preparation UI

**Files:**
- Create: `src/components/share-preparation-dialog.tsx`, `src/components/export-status.tsx`
- Modify: stock/catalogue pages.
- Test: component, route and Playwright tests.

**Interfaces:**
- Consumes: Task 5 export APIs.

- [ ] Write failing tests for safe defaults, message editing, image choice, PDF/image downloads, native-share fallback and sales access.
- [ ] Implement the responsive demo-parity dialog and bounded status polling.
- [ ] Verify no restricted fields appear in rendered/download fixtures.
- [ ] Commit: `feat: add customer-safe share preparation`.

### Task 10: Release Verification and Deployment

**Files:**
- Modify: `docs/deployment.md`, `.env.example`
- Create: `design-qa.md`, end-to-end release tests.

**Interfaces:**
- Produces: verified GitHub/Vercel/AWS release.

- [ ] Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm audit --omit=dev` and CDK synth.
- [ ] Run Playwright bootstrap/login, owner/manager/sales permissions, stock selection, collection, catalogue, share and download journeys at desktop/mobile.
- [ ] Compare reference and production captures; fix P0/P1/P2 issues until `design-qa.md` says `final result: passed`.
- [ ] Deploy CDK changes, verify stack outputs/health, push `main`, wait for Vercel production and scan production logs.
- [ ] Commit final QA/runbook updates: `docs: verify catalogue sharing release`.
