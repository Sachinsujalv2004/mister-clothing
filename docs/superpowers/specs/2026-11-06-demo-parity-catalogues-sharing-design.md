# Mister Clothing Demo-Parity Catalogue and Sharing Design

## Intent

Restore the visual language and core stock-to-share workflow of the owned G2W portal demo inside the authenticated Mister Clothing production application. The production experience must feel like the demo while replacing sample data and browser-only persistence with workspace-scoped DynamoDB records and private S3 images.

## Goals

- Match the demo's warm paper, deep green, muted terracotta, compact sidebar, top bar, typography, stock statistics, filter strip, photo-led cards, dialogs and responsive behavior.
- Keep the existing Mister Clothing identity, authentication, owner protection, roles, AWS health and editable budget controls.
- Add real stock selection, tag filtering and tag management, distinct reusable collections, saved catalogues, ordered catalogue membership and share preparation.
- Store all durable state in DynamoDB using UUID identifiers and authenticated workspace-derived keys.
- Keep images private in S3 and use short-lived signed reads.
- Ensure customer outputs never contain costs, internal notes, private identifiers or unselected fields.

## Non-goals

- Sending a WhatsApp message or claiming delivery.
- Public permanent catalogue links.
- Customer ordering, payments or stock reservation.
- Reintroducing sample inventory, static catalogues or browser-local durable data.
- Supporting multiple seller workspaces in the UI.

## Anti-goals

- Controls that look functional but only manipulate mock data.
- Public S3 objects or image proxying through Vercel.
- DynamoDB scans in customer-facing requests.
- Trusting workspace IDs, roles or object ownership supplied by the browser.
- Allowing share outputs to reveal restricted stock fields.

## Chosen approach

### Faithful production port

Rebuild the demo shell and interactions as typed Next.js components, while implementing catalogues, tags and share preparation through authenticated server routes and workspace-scoped repositories. This keeps one coherent release and avoids shipping a visually restored shell with dead controls.

### Alternatives considered

- **Visual restoration first:** faster initial appearance, but leaves catalogues and sharing non-functional and requires duplicate work. Rejected.
- **Embed the original static demo:** closest superficial parity, but conflicts with authentication, server authorization, DynamoDB persistence, private S3 and maintainability. Rejected.

## Experience and visual system

The authenticated shell follows the demo:

- Fixed pale sage sidebar on desktop with the `G2W portal` wordmark, `Mister Clothing` workspace identity, navigation groups and signed-in user footer.
- Compact top bar with workspace breadcrumb and a production/private-workspace status badge.
- Paper background (`#f7f5f0`), off-white surfaces, deep green ink (`#273a36`), muted green dividers and terracotta accent (`#a3543b`).
- Trebuchet-style display headings and Segoe-style UI copy, compact square controls, restrained five-pixel radii and minimal shadow.
- Stock page heading `Good stock deserves to be seen.`, summary cards, search, category pills, tag filter and a responsive three-column photo grid.
- Mobile replaces the fixed sidebar with a compact header/navigation strip and keeps the selection actions reachable without covering content.

The original repository is the visual authority. Reference captures use 1440×1000 desktop and 390×844 mobile viewports. Production retains the same tokens, spacing, radii, typography, card proportions and responsive breakpoints; only identity, role-aware navigation, real images/data and production wording change.

Prototype-only labels, sample-workspace notices, illustrated sample assets and `Project direction` are removed. The production shell retains Team and Settings based on role.

## Stock library and selection

The stock library returns newest-first, cursor-paginated pages of 24 cards. Each card shows its signed display image when available, SKU, category, brand, name, fabric, tags, price in Indian rupees per piece, total quantity, MOQ and stock state. No GST or tax wording appears in the interface or customer output. Search/filter access patterns use workspace lookup items for SKU, name, brand, category, tag, availability and update time.

Each `LOOKUP#UPDATED`, category, brand, tag and availability record carries a compact denormalized card projection plus a revision. A bounded page therefore needs no N+1 item hydration. The canonical item remains authoritative; stock mutations update the canonical record, SKU reservation and lookup projections using idempotent staged transactions. Stock edit/archive and optimistic revision checks are prerequisites for tag and catalogue work. The API rejects invalid/tampered cursors and returns a next cursor only when more results exist.

Selection is temporary UI state, encoded only as item UUIDs. It may survive navigation within the authenticated session through session storage, but is never treated as durable business data. `Select visible`, individual card selection and clear selection behave as in the demo. The fixed selection bar exposes Save catalogue and Prepare to share.

Managers and owners may create/edit/archive stock and manage tags. Salespeople may browse and select stock but cannot mutate it.

## Tags

Tags remain normalized values on each stock item and have one workspace lookup item per tag. The dedicated Tags & collections screen queries a bounded tag directory made of workspace tag summary records:

- `pk=WORKSPACE#<workspaceId>`, `sk=TAG#<normalizedTag>`
- fields: displayName, normalizedName, itemCount, createdAt, updatedAt

Stock transactions update tag summary counts and lookup items through idempotent batches. Owners and managers may rename or merge tags. Up to 20 affected items are processed synchronously; larger changes create a durable background job with cursor, idempotency key, progress and failure state. Deleting an unused tag removes its summary. A tag with stock cannot be deleted until removed or merged. Opening a tag routes back to the filtered stock library.

## Reusable collections

Collections are distinct from catalogues. They are internal reusable groupings that can contain explicit stock items and/or tag rules. They drive browsing and selection but have no customer-facing message, ordering, image selection or export settings.

- header: `pk=WORKSPACE#<workspaceId>`, `sk=COLLECTION#<collectionId>`
- entries/rules: `pk=WORKSPACE#<workspaceId>#COLLECTION#<collectionId>`, `sk=ENTRY#<entryId>`

Headers contain UUID, name, optional internal description, creator, revision, timestamps and archived state. Entries are either an item UUID or normalized tag rule. Opening a collection resolves the union of current matching items, removes duplicates and returns bounded paginated results. Owners and managers create/edit/archive collections; salespeople may view and use them for selection. Collection writes use optimistic revision checks and idempotent staged batches where more than 90 entries are involved.

## Saved catalogues

Catalogue headers use the existing catalogue table:

- header: `pk=WORKSPACE#<workspaceId>`, `sk=CATALOGUE#<catalogueId>`
- entries: `pk=WORKSPACE#<workspaceId>#CATALOGUE#<catalogueId>`, `sk=ENTRY#<zero-padded-order>#<entryId>`

Headers contain UUID catalogue ID, title, optional introduction, created/updated metadata, creator ID, item count and revision. Entries store stock item UUID, selected image UUIDs, explicit order and per-entry share overrides. No stock details are duplicated until an export snapshot is prepared.

Only owners and managers can create, rename, reorder and archive catalogues. Salespeople may view catalogues, select their stock and prepare/download shares, but cannot mutate catalogue records. Only the protected owner may permanently delete an archived catalogue. A catalogue is limited to 90 stock items so its staged writes stay safely below DynamoDB transaction limits. Every referenced stock item and image is revalidated against the authenticated workspace when saved or opened. Archived stock remains visible with a warning so an existing catalogue never breaks silently.

Catalogue headers carry a monotonically increasing revision. Mutations require the expected revision and reject stale edits. Duplicate item IDs are rejected. Entry order and selected-image order are explicit. Removed images remain identified as stale references until the editor replaces them; archived catalogues remain editable by owner/manager and cannot be shared until restored.

The catalogue page matches the demo's cover cards using up to two signed images, item counts, updated time, Select stock and Prepare to share actions. Empty state contains no static examples.

## Share preparation

Share preparation opens a responsive dialog for the current selection or saved catalogue. The user can:

- choose included images;
- include or omit selling price, availability, seller name and MOQ;
- choose photos plus separate description, pictures with printed details, or both;
- review and edit a customer-facing message;
- download prepared images;
- generate/download a real PDF catalogue;
- invoke the device share sheet when supported.

The application never claims WhatsApp delivery. Where multi-file native sharing is unavailable, it clearly offers downloads plus copied text.

Preparation creates an immutable export snapshot in the catalogue table: header `pk=WORKSPACE#<workspaceId>`, `sk=EXPORT#<exportId>` and entries under `pk=WORKSPACE#<workspaceId>#EXPORT#<exportId>`. It stores catalogue/selection source, selected public fields, item/image references, prepared message, creator, status, byte/image counts and TTL. Generated PDF/derived assets are private S3 objects under `exports/<workspaceId>/<exportId>/` and are retrieved using short-lived signed URLs. S3 expires generated exports after seven days; DynamoDB export metadata expires after 14 days. Limits are 90 stock entries, 100 images and 250 MB declared source bytes. Export creation is disabled when workspace cost state pauses uploads/exports.

PDF and printed-image generation happens in a bounded background Lambda triggered by an encrypted SQS queue with a dead-letter queue, not inside a long Vercel request. Jobs are idempotent by export UUID, claim work conditionally, retry at most three times and reconcile reserved bytes on terminal failure. Lambda uses timeout/memory limits without reserved concurrency so it remains compatible with the account's minimum concurrency quota. The first response creates a `preparing` export; the UI polls bounded status and exposes downloads only when ready. Failed jobs are retryable and leave no public objects.

The renderer uses a pinned server-side PDF/image library and bundled open-source fonts. It downloads only workspace-validated private S3 sources, fully decodes images, enforces the same MIME/byte/megapixel limits as ingestion, strips EXIF, creates bounded JPEG/WebP overlays and a real PDF, and never embeds original private object keys in output metadata.

## Authorization and security

- Every API derives user, role and workspace from the opaque server session.
- Catalogue, tag, stock and export keys embed the authenticated workspace ID.
- Salespeople can view catalogues/collections and create exports, but cannot create or mutate catalogues, collections, stock or tags.
- Mutation routes enforce same-origin checks and isolated DynamoDB rate limits.
- Catalogue/export reads use Query/Get only and paginate with opaque cursors.
- Signed S3 reads expire quickly; generated assets use immutable object keys.
- Export field allowlists are enforced server-side, independent of UI switches.
- Audit events cover tag changes, catalogue lifecycle, export preparation and download issuance.

Same-origin enforcement, isolated DynamoDB rate limiting, audit writes, cost-state enforcement and friendly configuration errors are prerequisite foundation tasks and must be implemented before these new mutation routes are enabled.

## Failure behavior

- Missing images show a neutral empty photo state without breaking cards/catalogues.
- Stale or archived items remain identified in saved catalogues and require user review before export.
- Partial catalogue transactions fail atomically.
- Export failures show a safe retry state and release any reserved bytes.
- AWS/service failures return a friendly unavailable state rather than a raw HTTP 500.

## Testing and acceptance

- Unit tests cover workspace key construction, tag normalization/count updates, catalogue limits/order, public-field allowlists and role decisions.
- Repository tests cover cross-workspace rejection, stale references and pagination.
- Route integration tests cover selection-to-catalogue, tag management and export creation.
- Browser tests cover desktop/mobile demo parity, search/filter/selection, saved catalogue creation, catalogue reopening and share preparation.
- Visual QA compares the production stock, tags, catalogues and share dialog against captured demo states at desktop and 390×844 mobile sizes.
- Acceptance requires no static examples, no public S3 access, no restricted fields in outputs, and no dead visible controls.

## Delivery constraints

The work extends the existing Next.js, DynamoDB, S3 and CDK stack. It must preserve current production data and use additive records/outputs. Infrastructure updates are deployed through CDK, application changes through the connected private GitHub/Vercel project, and production is verified after environment-compatible deployment.
