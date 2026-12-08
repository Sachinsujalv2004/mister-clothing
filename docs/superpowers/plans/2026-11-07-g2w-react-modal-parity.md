# G2W React Modal Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a locally testable Mister Clothing G2W portal with CarnotCRM’s complete visual system and the original G2W demo’s modal-first stock, carousel, catalogue and prepare-to-share workflows.

**Architecture:** Keep the existing Next.js 16 server routes, workspace-scoped DynamoDB repositories, private S3 bucket and role model. Add focused React client components for modal workflows, bounded repository projections for covers/photos and share preparation, and reuse pinned CarnotCRM tokens/layout patterns across every screen. Existing stock URLs become compatibility entry points while `/stock` owns the primary modal experience.

**Tech Stack:** Next.js 16.4, React 19, TypeScript 6, Zod, AWS SDK v3, DynamoDB, private S3, SQS/Lambda PDF exports, Vitest, Testing Library, CSS, Lucide React icons.

**Spec:** `docs/superpowers/specs/2026-11-07-g2w-react-modal-parity-design.md`

## Global Constraints

- Interaction baseline: `SABITKADLI/G2W@5f655b6c571000862b595136f1606703c3467972`.
- Visual baseline: `SABITKADLI/carnotcrm@52a11bcd9dcf079f3e4915e7d6bddbf8d489edf9`.
- Centered modal pop-ups for add, view and edit stock; no right-side stock drawer.
- Use `₹`; never mention GST or tax.
- No sample/static inventory, public S3 objects, unbounded per-card reads or hotlinked assets.
- Owner/manager mutate stock/catalogues/collections; sales view/select/share only; no one edits the owner through team management.
- Local implementation and verification only. Do not push GitHub, deploy AWS or release Vercel.

## Review Focus

- Legacy items missing brand/tags/cover fields render and search without crashing; Task 3 pins normalization.
- Uploads that are valid but still processing show progress and eventually hydrate without full-page reload; Task 4 pins polling states.
- Eight-image and 8 MB boundaries reject only the violating file while preserving valid selections; Task 4 pins mixed-file behavior.
- Sales users cannot reveal mutation controls through modal state or direct API calls; Tasks 3, 5 and 7 pin role behavior.
- Native sharing unavailable or unable to share multiple files falls back to copy/download without losing edited text; Task 6 pins fallback behavior.

---

### Task 1: CarnotCRM design foundation and authentication

**Files:**
- Create: `src/components/icons.tsx`
- Create: `src/components/modal.tsx`
- Create: `src/components/modal.test.tsx`
- Modify: `src/app/styles.css`
- Modify: `src/app/layout.tsx`
- Modify: `src/components/auth-shell.tsx`
- Modify: `src/app/login/page.tsx`
- Modify: `src/app/recover/page.tsx`
- Modify: `src/app/bootstrap/page.tsx`
- Modify: `package.json`

**Interfaces:**
- Produces: `Modal({open,title,eyebrow,onClose,children,footer,wide,dirty})` and shared icon exports used by Tasks 2–7.

- [ ] **Step 1: Write failing modal tests** for focus on open, Escape/backdrop close when clean, blocked close confirmation when dirty, focus restoration and `aria-modal`/label wiring.
- [ ] **Step 2: Run `npx vitest run src/components/modal.test.tsx`** and verify failures because `Modal` does not exist.
- [ ] **Step 3: Install `lucide-react` and implement the modal primitive** using a portal/native dialog-compatible focus lifecycle and CarnotCRM form-modal structure.
- [ ] **Step 4: Replace global tokens and auth composition** with pinned CarnotCRM colors, typography, two-column login layout and responsive behavior while preserving G2W copy/endpoints.
- [ ] **Step 5: Run focused tests, `npm run typecheck`, and `npm run lint`**; expect all pass.
- [ ] **Step 6: Commit** `feat: align authentication and modal primitives with CarnotCRM`.

### Task 2: Shared authenticated shell and complete page styling

**Files:**
- Create: `src/components/portal-nav.tsx`
- Create: `src/components/portal-nav.test.tsx`
- Modify: `src/components/portal-shell.tsx`
- Modify: `src/app/(portal)/layout.tsx`
- Modify: `src/app/(portal)/catalogues/page.tsx`
- Modify: `src/app/(portal)/organize/page.tsx`
- Modify: `src/app/(portal)/team/page.tsx`
- Modify: `src/app/(portal)/settings/page.tsx`
- Modify: `src/app/styles.css`

**Interfaces:**
- Consumes: Task 1 icon exports.
- Produces: `PortalNav({role,name,currentPath})` and CarnotCRM-aligned shell classes consumed by Tasks 3–7.

- [ ] **Step 1: Write failing role/navigation tests** asserting active state, owner/manager/sales visibility and mobile menu dismissal.
- [ ] **Step 2: Run `npx vitest run src/components/portal-nav.test.tsx`** and verify RED.
- [ ] **Step 3: Implement the shell** with 244px sidebar, 76px topbar, active navigation, profile block and mobile overlay/navigation.
- [ ] **Step 4: Restyle all authenticated pages** to CarnotCRM panels, tables, forms, headings, empty states and breakpoints without changing data behavior.
- [ ] **Step 5: Run focused tests, typecheck and lint**; expect all pass.
- [ ] **Step 6: Commit** `feat: align the authenticated portal with CarnotCRM`.

### Task 3: Stock library state and bounded card projection

**Files:**
- Create: `src/domain/stock-library.ts`
- Create: `src/domain/stock-library.test.ts`
- Create: `src/components/stock-library-client.tsx`
- Create: `src/components/stock-library-client.test.tsx`
- Modify: `src/repositories/inventory.ts`
- Modify: `src/domain/stock-view.ts`
- Modify: `src/app/(portal)/stock/page.tsx`
- Modify: `src/app/styles.css`

**Interfaces:**
- Produces: `StockCardView`, `filterStock(items,query,category,tag)`, `selectionReducer(state,event)`, and `StockLibraryClient({items,catalogueCount,role})`.
- Card projection includes `coverImageId`, `coverImageKey`, `coverUrl?`, tags and safe defaults without per-card queries.

- [ ] **Step 1: Write failing domain tests** for legacy normalization, multi-field search, category/tag filters, select-visible/clear and stable selection.
- [ ] **Step 2: Write failing component tests** for summary values, role-gated Add/Save actions, card click callback and floating selection bar.
- [ ] **Step 3: Run the focused tests** and verify RED for missing library interfaces.
- [ ] **Step 4: Implement bounded repository/view projection and client state**; sign only the maximum page of available cover keys server-side.
- [ ] **Step 5: Match the demo stock summary, toolbar, filters, three/two-column cards and selection bar** using Task 2 shell tokens.
- [ ] **Step 6: Run focused tests, typecheck and lint**; expect all pass.
- [ ] **Step 7: Commit** `feat: rebuild the interactive stock library`.

### Task 4: Add/View/Edit stock modal, upload lifecycle and carousel

**Files:**
- Create: `src/components/stock-modal.tsx`
- Create: `src/components/stock-modal.test.tsx`
- Create: `src/components/photo-manager.tsx`
- Create: `src/components/photo-manager.test.tsx`
- Modify: `src/components/image-carousel.tsx`
- Create: `src/components/image-carousel.test.tsx`
- Create: `src/app/api/stock/[itemId]/images/route.ts`
- Create: `src/app/api/stock/[itemId]/images/[imageId]/route.ts`
- Modify: `src/app/api/stock/[itemId]/route.ts`
- Modify: `src/app/api/uploads/intent/route.ts`
- Modify: `src/repositories/inventory.ts`
- Modify: `infra/lambda/image-processor.cjs`
- Modify: `src/components/stock-library-client.tsx`
- Modify: `src/app/styles.css`

**Interfaces:**
- Consumes: Task 1 `Modal`, Task 3 `StockCardView`.
- Produces: `StockModal({mode,item,role,onSaved,onClose})`, `PhotoManager({itemId,images,canManage,onChange})`, carousel keyboard API and bounded image status/order/delete routes.

- [ ] **Step 1: Write failing form tests** for add/view/edit modes, variant totals, field errors, dirty dismissal, role gating and successful in-place card refresh.
- [ ] **Step 2: Write failing photo tests** for mixed file validation, 8 MB/eight-image limits, progress, polling ready/rejected states, retry, delete/reorder and first-ready cover.
- [ ] **Step 3: Write failing carousel tests** for zero/one/many images, arrows, keyboard, counter and thumbnails.
- [ ] **Step 4: Run focused tests** and verify RED for missing modal/photo APIs.
- [ ] **Step 5: Implement image metadata routes and repository operations** with workspace validation, same-origin, mutation rate limits, audit and deterministic cover updates.
- [ ] **Step 6: Update the processor locally** to persist safe display metadata and cover projection; keep S3 private and bound all operations.
- [ ] **Step 7: Implement StockModal, PhotoManager and carousel** with the exact demo field flow and CarnotCRM modal styling.
- [ ] **Step 8: Wire Add and card-click actions into the stock library**; keep `/stock/new` and `/stock/[itemId]` as redirects/compatibility routes.
- [ ] **Step 9: Run focused tests, full tests, typecheck and lint**; expect all pass.
- [ ] **Step 10: Commit** `feat: add modal stock editing and private photo carousel`.

### Task 5: Catalogue and collection modal workflows

**Files:**
- Create: `src/components/catalogue-modal.tsx`
- Create: `src/components/catalogue-modal.test.tsx`
- Create: `src/components/collection-modal.tsx`
- Create: `src/components/collection-modal.test.tsx`
- Modify: `src/components/stock-library-client.tsx`
- Modify: `src/components/organize-manager.tsx`
- Modify: `src/repositories/catalogues.ts`
- Modify: `src/repositories/collections.ts`
- Modify: `src/app/(portal)/catalogues/page.tsx`
- Modify: `src/app/(portal)/catalogues/[catalogueId]/page.tsx`

**Interfaces:**
- Consumes: Task 1 `Modal`, Task 3 selection state.
- Produces: `CatalogueModal({selection,existing?,role,onSaved})`, `CollectionModal({existing?,tags,items,role,onSaved})`, catalogue/collection selection hydration.

- [ ] **Step 1: Write failing tests** for create/edit/archive, workspace item validation, ordered hydration, dynamic collection resolution and owner/manager versus sales controls.
- [ ] **Step 2: Run focused tests** and verify RED.
- [ ] **Step 3: Implement repository validation/hydration** with bounded reads and explicit-item-first stable ordering.
- [ ] **Step 4: Implement catalogue and collection modals** and replace inline forms with CarnotCRM modal primitives.
- [ ] **Step 5: Make catalogue/collection open actions restore the stock selection** and return to the library/share workflow.
- [ ] **Step 6: Run focused tests, full tests, typecheck and lint**; expect all pass.
- [ ] **Step 7: Commit** `feat: add reusable catalogue and collection modals`.

### Task 6: Complete prepare-to-share modal

**Files:**
- Create: `src/domain/share-preparation.ts`
- Create: `src/domain/share-preparation.test.ts`
- Create: `src/components/share-modal.tsx`
- Create: `src/components/share-modal.test.tsx`
- Create: `src/app/api/exports/[exportId]/images/route.ts`
- Modify: `src/domain/exports.ts`
- Modify: `src/repositories/exports.ts`
- Modify: `infra/lambda/export-processor.ts`
- Modify: `src/components/stock-library-client.tsx`
- Modify: `src/components/catalogue-detail.tsx`
- Modify: `src/app/styles.css`

**Interfaces:**
- Consumes: selected stock IDs and ready signed thumbnails from Tasks 3–5.
- Produces: `ShareModal({items,open,onClose})`, `buildCustomerDescription`, `prepareNativeShare`, and three image-output modes.

- [ ] **Step 1: Write failing domain tests** for editable description defaults, `₹`, seller/price/quantity toggles, customer-safe field exclusion and three output modes.
- [ ] **Step 2: Write failing component tests** for thumbnails, toggles, preserved edits, copy, PDF polling, image download, native share success/cancel/unsupported fallbacks.
- [ ] **Step 3: Run focused tests** and verify RED.
- [ ] **Step 4: Implement bounded image preparation/export payloads** and private signed output retrieval without exposing originals.
- [ ] **Step 5: Implement the two-column/one-column share modal** matching the demo and CarnotCRM form primitives.
- [ ] **Step 6: Wire the selection bar and catalogue detail to the same modal**; sales retains share access.
- [ ] **Step 7: Run focused tests, full tests, typecheck and lint**; expect all pass.
- [ ] **Step 8: Commit** `feat: complete customer share preparation`.

### Task 7: Team/settings parity and mutation hardening

**Files:**
- Create: `src/components/team-user-modal.tsx`
- Create: `src/components/team-user-modal.test.tsx`
- Modify: `src/components/team-manager.tsx`
- Modify: `src/app/(portal)/settings/page.tsx`
- Modify: `src/app/api/catalogues/[catalogueId]/route.ts`
- Modify: `src/app/api/collections/[collectionId]/route.ts`
- Modify: `src/app/api/exports/[exportId]/route.ts`
- Modify: `src/repositories/inventory.ts`

**Interfaces:**
- Consumes: Task 1 modal and Task 2 page primitives.
- Produces: consistent modal team creation and complete mutation security across updated workflows.

- [ ] **Step 1: Write failing tests** proving owner immutability, manager user creation, sales denial, same-origin/rate/audit enforcement on patch/delete/retry and tag/variant reconciliation.
- [ ] **Step 2: Run focused tests** and verify RED.
- [ ] **Step 3: Implement the team modal and missing mutation controls** without changing the recovery path.
- [ ] **Step 4: Reconcile stock variants/tag counts during updates** within DynamoDB transaction limits.
- [ ] **Step 5: Run focused tests, full tests, typecheck and lint**; expect all pass.
- [ ] **Step 6: Commit** `fix: harden portal mutations and team management`.

### Task 8: Automated verification and local handoff

**Files:**
- Modify: `docs/design-qa.md`
- Modify: `.superpowers/sdd/2026-11-06-demo-parity-catalogues-sharing/progress.md`

**Interfaces:**
- Consumes: all prior tasks.
- Produces: locally running app for user-led acceptance QA, with automated engineering checks complete.

- [ ] **Step 1: Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm audit --omit=dev`, and `npm run cdk:synth`**; require zero failures and zero production vulnerabilities.
- [ ] **Step 2: Start the local app** using existing `.env.local`; do not modify live AWS resources beyond ordinary test data created through the app.
- [ ] **Step 3: Smoke-check that login and authenticated routes respond locally** without performing visual or workflow acceptance on the user’s behalf.
- [ ] **Step 4: Leave the local development server running** and give the user a concise acceptance checklist covering owner, manager, sales, upload, carousel, catalogue, collection and share flows.
- [ ] **Step 5: Do not claim design QA or user acceptance**; the user owns all visual and workflow QA.
- [ ] **Step 6: Do not push or deploy**; preserve commits only in the local branch for user testing.
