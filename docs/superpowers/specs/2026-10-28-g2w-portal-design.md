# G2W portal · proposed project design

Date: 28 October 2026. Status: discovery draft for review, not approved for production implementation.

## Intent

Give independent garment sellers a private web workspace to store stock photos and product details, organize them with manual tags, curate catalogues, and prepare files and descriptions for manual sharing through their existing WhatsApp. Reduce repeated searches for photos and repeated typing of product details.

G2W is an independent product with its own stock records, seller accounts and integrations.

## Confirmed requirements

- Name: **G2W portal**. Project location: `D:\Codes\Garment`.
- Multiple independent sellers, each with private stock and its own team.
- Roles: owner, stock manager, salesperson, with different permissions.
- Stock managers can change selling prices and maintain other stock details. This is interpreted to include costs/internal notes and archiving stock, while account/team administration stays owner-only.
- Owners create seller accounts. Users sign in with username and password.
- Free at launch. Subscription billing is deferred to a later release.
- Browser access on Apple devices, Android phones and Windows computers using WhatsApp Web.
- **Web only. No app installation.** No dedicated apps or required PWA installation.
- Store product descriptions and other details in a portal/database; allow manual tags.
- Share one item, multiple grouped items or saved catalogues.
- Support both individual photo attachments and a PDF catalogue.
- Prepare the description and attachments, then let the seller choose WhatsApp recipients manually. No automated sending or connected WhatsApp Business account is requested.
- Users choose separate descriptions, details printed onto pictures, or both.
- Track and display both style totals and colour/size quantities.
- Variants can have different selling prices and their own photo galleries. Provide explicit actions to copy prices and gallery pictures when required.
- Stock can be entered manually or imported through Excel/CSV in the first release.
- Use warm paper backgrounds, deep green text, restrained rust accents and a clean studio layout.

## Goals, exclusions and constraints

Goals: rapid photo-led stock discovery, accurate quantities, reusable catalogues, reviewable customer-facing descriptions, seller privacy and practical cross-device sharing.

Proposed first-release exclusions: manufacturing, fabric purchasing, invoices, payments, Shopify, order processing, automatic WhatsApp campaigns, recipient import, delivery/read tracking and CRM synchronization. These are scope proposals, not user decisions.

Never imply a message was sent merely because a share sheet opened. Never include cost or internal notes in customer exports by default. Never treat a catalogue as a separate stock allocation or decrement stock when sharing.

Deployment requires HTTPS. Native file sharing is browser- and device-dependent. An ordinary browser cannot promise pre-attached files inside WhatsApp Web across all target devices; the release needs an explicit tested fallback.

## Approaches considered

1. Responsive web portal with optional phone installation: one web codebase; native sharing where available and manual attachment fallback. Installation was explicitly declined.
2. Web portal plus dedicated mobile apps: greater mobile integration control, but extra app maintenance and distribution. Declined in favour of web only.
3. **Chosen: responsive browser-only portal, no installation requirement.** Use supported native device sharing as an enhancement and provide downloadable files, PDF and copyable descriptions everywhere. The exact degree of one-step WhatsApp attachment support is subject to target-device validation.

## User experience

### Seller access and onboarding

Confirmed: owners create seller accounts; users log in with username and password. Proposed: registration creates a seller workspace and its owner membership together, then the owner invites or creates colleague accounts and assigns roles. Business display name, optional logo, support contact and default currency belong to the workspace. A platform administrator manages seller access without an unrestricted everyday stock-browsing interface.

Proposed security decisions: globally unique normalized usernames for a simple login form, modern password hashing through a vetted auth library/provider, secure session cookies, login throttling, and revocation on membership removal. Never store plaintext passwords. Recovery identity and verification policy remain open; a verified owner email is recommended for password recovery and teammate invitations. Owner self-registration is the working interpretation of “owners create accounts”; platform approval, if wanted, remains an open policy.

Free at launch; no payment collection, billing integration or subscription checkout in v1. Keep workspace status and configurable quotas separate from future plan entitlements so subscriptions can be added later without rebuilding tenant ownership. Quotas still need a decision for operating costs.

### Stock library

Photo-led cards with SKU, name, category, fabric, available style total, selling price, tags and status. Filter by category, tags, availability, colour and size; search by name/SKU/description. Allow single or multiple selection and selection of visible results with a clear count.

Core stock fields: name, SKU, category, sizes, stock, selling price and cost. Additional proposed details: multiple photos, public description, fabric composition, colour, size variants, MOQ, manual tags, internal notes, stock location and active/archived state. Cost is optional and permission-restricted; it never enters the public export schema.

Each style has a seller-unique SKU. Variant-tracked styles have rows for colour, size and quantity; style total is calculated from these rows. Style-only tracking is available for sellers without a breakdown. Do not maintain two independently editable totals for the same variant-tracked item. Conversion from style-only tracking needs a complete allocation of the old total or an explicit stock adjustment.

Each colour/size variant supports its own selling price and gallery. Provide “Copy price” and “Copy gallery” from a chosen source variant to selected destination variants, with a preview and explicit replacement/append behaviour. Copying is a one-time action, not a live link: later edits to the source must not silently alter destination prices or galleries. Price copying changes destination price values; gallery copying may reuse immutable photo assets through separate ordered references. Show the actual selected variant price and photos in the composer and exports; use a clearly labelled price range on style cards when prices differ.

The prototype displays total stock alongside expandable variant quantities. Its simple text-entry variant editor is exploratory; production should use a mobile-friendly quantity grid.

### Excel/CSV stock import

Confirmed: support both manual stock entry and Excel/CSV import in v1. Proposed implementation: downloadable templates with one row per colour/size variant, repeating the style SKU to group variants. Support style-only rows with an explicit tracking mode. Columns cover style SKU/name, category, description, fabric, colour, size, quantity, selling price, MOQ and tags; optional cost/internal-note columns are restricted to authorized stock editors. Identify styles by seller-scoped SKU and variants by colour/size; never match records across seller workspaces.

Provide upload, column mapping, validation preview and explicit commit. Flag missing required fields, duplicate style/variant rows, inconsistent repeated style details, invalid quantities/prices and incompatible tracking modes. Default to create-only import; updating existing records requires an explicit update mode and a preview of changes. Quantity updates replace the specified quantity rather than silently adding stock. Blank-cell behaviour must be explicit in update mode; recommended default is preserve existing values. Revalidate at commit and use an import identifier to prevent accidental duplicate submission. Limit file size/row count and report row-level errors without silently accepting partial data. Proposed default: commit only after all selected rows pass validation.

Photo import is a separate decision: Excel/CSV alone does not define how image files are associated. Until a batch-photo workflow is agreed, import structured stock details and add variant gallery photos through the portal. Do not fetch arbitrary remote image URLs by default.

### Photos

Proposed: multiple ordered photos per style, cover photo selection, mobile camera/file input, upload progress, thumbnails and an upload retry path. Store originals and share-optimized derivatives in private object storage. Do not publish permanent public photo URLs. Verify file content, cap file size/dimensions and isolate access by seller.

Open: photo count/size limits, video support, preserving original image quality and watermarking. Separate variant galleries and copying between them are confirmed.

### Tags and catalogues

Manual seller-scoped tags, editable by permitted staff. A saved catalogue contains a title, optional introduction, ordered stock styles, chosen photos and share settings. Renaming or archiving stock must not break an existing catalogue silently.

Proposed: catalogues remain private; selecting a catalogue prepares an export. Public catalogue links are outside the confirmed scope. Generate an immutable export snapshot when files are prepared, so the PDF and captions agree even if stock changes later. Show the preparation timestamp and a refresh action.

### Share composer

1. Select a style, group or saved catalogue.
   For styles with different variant prices/galleries, expand and choose variants, then review the exact photo list. Do not imply one style price applies to all variants. Deduplicate selected photo assets in a grouped export while keeping variant descriptions unambiguous.
2. Choose individual photos or a PDF catalogue.
3. Choose included fields: descriptions, SKU, fabric, colour, sizes, MOQ; selling price and quantities can be toggled.
4. Review order, images and exact customer-facing text; edit text without overwriting stored item details.
5. Prepare files before enabling the share button.
6. On supported browsers, offer device sharing; the user chooses WhatsApp and recipients. Otherwise provide file downloads and copied text, with clear manual attachment instructions for WhatsApp Web.

For individual photos, users confirmed a choice of separate descriptions, rendered pictures with approved product details printed onto them, or both. Render from an explicit public-field schema; preserve original photo export as the separate-description mode. Picture generation should leave the product unobscured and use a readable details area. Original source images remain unchanged in storage.

PDF: proposed seller logo/name, collection heading, photo, item description, SKU, variant availability, MOQ and optionally price. Omit costs, internal notes and private system identifiers. Generate and download a real PDF in production; the prototype only provides a browser print layout. Native PDF sharing is subject to capability checks.

Record an export/preparation event if needed; do not call it a successful send. G2W does not need to know recipients for the requested flow.

## Proposed permission matrix

| Capability | Owner | Stock manager | Salesperson |
| --- | --- | --- | --- |
| Browse available stock and selling prices | Yes | Yes | Yes |
| Add/edit styles, descriptions, photos and tags | Yes | Yes | No |
| Change stock quantities | Yes | Yes | No |
| Change selling prices | Yes | Yes, confirmed | No, proposed |
| Prepare shares and create catalogues | Yes | Yes | Yes |
| See/edit optional costs/internal notes | Yes | Yes, interpretation of stock management grant | No |
| Archive stock | Yes | Yes, interpretation of stock management grant | No |
| Manage seller profile, team and permissions | Yes | No | No |
| Manage subscription and workspace closure | Yes | No | No |

The roles and stock-manager price editing are confirmed. Broad stock maintenance is authorized; costs/internal notes and archiving are explicitly recorded interpretations of that grant. Owner-only administration and salesperson restrictions remain the proposed defaults. Backend authorization must enforce permissions independently of visible UI controls.

## Proposed technical architecture

Builder recommendation, not yet an agreed stack: a fresh TypeScript responsive web application, PostgreSQL for structured records, private S3-compatible object storage for photos and generated exports, and a vetted authentication library/provider that supports username/password login. Next.js is a proposed framework option for this independent implementation. Validate current framework/provider documentation before production implementation.

Use server-side endpoints for stock updates, uploads, memberships, catalogue preparation and export generation. Browser-local state is acceptable only for temporary selection and unsaved drafts. Database transactions protect quantity changes. Paginate the library and use thumbnails instead of downloading all originals.

### Proposed data model

- `sellers`: identity, display name, branding, currency, status, limits.
- `users` and `memberships`: authenticated identity, seller membership, role, invitation state.
- `items`: seller, unique SKU, name, category, description, fabric, MOQ, selling price, tracking mode, style-only quantity, archived timestamp, revision.
- `item_variants`: seller, item, colour, size, quantity, selling price; unique colour/size combination per item. Optional variant SKU remains a builder/user decision.
- `item_private_details`: optional cost and internal notes, exposed only through authorized endpoints.
- `photos`: seller, item, private object keys, media type, dimensions and processing status. `variant_photos` stores separately ordered variant references and cover selection, supporting one-time gallery copying without duplicating original file bytes.
- `tags`, `item_tags`: seller-scoped manual organization.
- `catalogues`, `catalogue_items`: seller, title, settings, ordered style/variant references and selected photos.
- `exports`: seller, requesting user, format, approved snapshot, status, expiry and private artifact keys.
- `stock_adjustments`: actor, before/after quantities, reason and timestamp.
- `audit_events`: actor, seller and action metadata, excluding unnecessary message/recipient data.

Every seller-owned record includes `seller_id`. Resolve seller access from the authenticated membership; never trust a supplied seller ID alone. Validate object ownership and catalogue membership on every API and file request. Consider database row-level isolation as defence in depth.

Use decimal/currency-safe money storage, non-negative integer piece quantities and optimistic concurrency or transaction checks to avoid lost updates. Archive rather than silently delete shared item references. Define photo retention and export expiry before release.

## Delivery phases and acceptance

### 0. Discovery and attachment feasibility

Review this draft, approve exact roles and fields, settle onboarding and sharing presentation. Test real images, PDFs and descriptions through Safari/iOS, Android Chrome, Windows Edge/Chrome and WhatsApp Web. Acceptance: a documented working route and honest fallback per target environment. If one-step Windows pre-attachment is mandatory, resolve feasibility before building the full portal.

### 1. Seller foundation

Authentication, seller workspace, owner invites and role enforcement; database migrations and private storage. Acceptance: users cannot read another seller's records/photos by guessing IDs; a salesperson cannot mutate stock through an API; revoked users lose access.

### 2. Stock operations

Create/edit/archive styles, per-colour/size quantities, totals, variant selling prices and galleries, price/gallery copy actions, photo upload/order, tags, search and Excel/CSV import. Acceptance: quantities reconcile, invalid values are rejected, simultaneous edits do not silently overwrite stock, mobile upload failures can be retried, and copying one variant never changes unrelated variants or creates an unintended live link. Import acceptance: templates support both tracking modes, invalid/duplicate rows are clearly identified, previews agree with committed results, updates require explicit selection, and re-submission cannot duplicate a committed batch.

### 3. Catalogues and sharing

Saved groups, selected images, public-field selection, description editing, image downloads, generated PDF, capability-aware device sharing and Windows fallback. Acceptance: no restricted field appears in any export; selected items/photos match the preview; switching price/stock visibility affects all outputs; app never claims unverified delivery.

### 4. Pilot and release

Real seller testing, accessibility, responsive visual review, upload limits, backups and restore rehearsal, monitoring and operator documentation. Acceptance: complete stock-to-share flows work on the agreed device/browser matrix and the owner can operate team access without developer intervention.

Detailed implementation tasks, dependencies and effort estimates follow design approval. No delivery date or cost estimate is committed by this draft.

## Open decisions for the user

1. Are fallback manual attachments acceptable on Windows? Presentation is decided: users choose separate descriptions, details printed onto pictures, or both. Test the actual attachment handoff.
2. Stock-manager price editing and broad stock maintenance are confirmed. Owner-only administration and salesperson read/catalogue/share access remain proposed defaults for final design review.
3. Username/password login and owner account creation are confirmed. Should owner signups require platform approval, and what recovery identity should be required?
4. Free launch and later subscriptions are confirmed. Set practical launch storage limits and decide whether teammates are invited or directly created by the owner.
5. Which item fields are mandatory? Variant-specific prices, galleries and copy actions are confirmed. Should gallery copying replace or append by default?
6. Manual entry and Excel/CSV import are confirmed for v1. Decide batch-photo association, whether spreadsheet export is also needed, low-stock thresholds and whether sales/orders stay outside v1.
7. Seller logo/watermark, currency, language and PDF layout needs?
8. Expected sellers, team size, style counts, photos per style and storage budget?
9. Hosting preference, domain, retention/backup targets and support ownership?

## Sources for browser sharing constraints

- MDN Web Share API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Share_API
- MDN Navigator.share: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share
- Microsoft sharing from web apps: https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/share

These explain browser capabilities, not a guarantee that WhatsApp retains every photo/caption combination. Target-device trials remain a release prerequisite.
