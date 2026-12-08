# G2W React modal parity and CarnotCRM visual integration

## Intent

Rebuild the Mister Clothing G2W portal so the complete stock and sharing experience behaves like `g2w-portal-demo.vercel.app`, implemented as maintainable React/Next.js components and visually aligned with `SABITKADLI/carnotcrm` for eventual product integration.

## Users and outcome

Owner Milan Singal, managers and sales users should move from stock discovery to a customer-ready share without navigating through disconnected editor pages. The result must feel like one product with CarnotCRM: the same shell, typography, density, palette, buttons, fields, panels and modal treatment.

## Goals

- Match the demo’s stock-library layout and interaction states on desktop and mobile.
- Use centered modal pop-ups for both Add Stock and View/Edit Stock. No right-side record drawer.
- Reproduce all relevant demo workflows in React: stock filtering and selection, add/edit modal, in-modal photo management, image carousel, catalogue save modal, share-preparation modal, copy/download/PDF/native-share actions, toast feedback and responsive behavior.
- Preserve production authentication, role restrictions, DynamoDB persistence, private S3 storage, signed reads, audit and rate limits.
- Show only real persisted data. No static/sample inventory or fake product images.
- Use `₹` for customer-facing prices and do not mention GST or tax.

## Non-goals

- Do not copy the demo’s localStorage persistence or monolithic vanilla-JavaScript architecture.
- Do not merge this repository into CarnotCRM in this release.
- Do not add WhatsApp API delivery or claim that opening a device share sheet confirms delivery.
- Do not change AWS region, tenancy model, owner identity or the existing role policy.

## Anti-goals

- No separate `/stock/new` or `/stock/[itemId]` page as the primary interaction.
- No placeholder category blocks once a real image exists.
- No unbounded S3/DynamoDB requests, hotlinked assets or public bucket access.
- No visually approximate generic dashboard styling; components should use CarnotCRM’s measured tokens and patterns.

## Source authority

- Interaction authority: `SABITKADLI/G2W` commit `5f655b6c571000862b595136f1606703c3467972`, especially `dist/index.html`, `dist/app.js`, `dist/style.css`, plus captured states from the deployed demo.
- Visual-system authority: `SABITKADLI/carnotcrm` commit `52a11bcd9dcf079f3e4915e7d6bddbf8d489edf9`, especially `apps/web/src/app/globals.css`, `components/ui.tsx`, `components/workspace.tsx`, and its modal/form patterns.
- When sources differ, preserve G2W interaction behavior inside CarnotCRM visual primitives.

## Approaches considered

### Selected: React workflow reconstruction on the production backend

Translate each demo state into focused React components and connect them to the existing APIs. Share tokens and component conventions with CarnotCRM. This is the most maintainable option and best supports a future merge.

### Rejected: embed or port the demo script largely unchanged

Fastest visual match, but it would duplicate local state, bypass production permissions and persistence, and create a second UI architecture that would be expensive to merge into CarnotCRM.

### Rejected: incremental restyling of current pages

Lowest code churn, but it cannot reproduce the modal-first workflow, multi-state photo management, share preparation and seamless selection behavior the user requires.

## Application shell

- Fixed 244px desktop sidebar, 76px top bar and mobile collapsible/horizontal treatment based on CarnotCRM.
- Mister Clothing and G2W naming remain; no Carnot production terminology is imported.
- Active navigation state, user identity, role and logout remain visible and accessible.
- Stock, Saved Catalogues, Tags & Collections, Team and Settings retain role-aware visibility.

## Login and recovery experience

- Reproduce the CarnotCRM login design from the pinned source commit: full-height two-column composition, dark editorial story panel, light form panel, display/body typography, measured spacing, eyebrow treatment, field styling, primary full-width action and responsive single-column behavior.
- Use CarnotCRM’s exact color tokens throughout the login, recovery and bootstrap screens; do not retain the current rounded-card visual language.
- Replace Carnot-specific copy only: the left story becomes Mister Clothing · G2W and describes the private stock-to-share workspace; the form says “Welcome to the studio” and continues using username/password authentication.
- Preserve the secure existing endpoints, `milan` username behavior, reset-key recovery, server-side errors, autocomplete attributes and no production demo entry.
- Recovery and first-owner/bootstrap screens reuse the same login composition and form primitives so authentication feels like one system.

## Stock library

- Header follows the demo: eyebrow, title, supporting copy and primary “Add stock” action.
- Four-part summary row: stock styles, available pieces, saved catalogues and the stock-to-share prompt.
- Search covers name, SKU, brand, fabric and tags.
- Category chips, tag filter and “select visible” reproduce demo behavior.
- Cards show the signed private cover image when available, status, brand/SKU, name, description, tags, price, MOQ/quantity and selection control.
- Card click opens the stock modal in view mode. Owners/managers can switch to edit; sales users remain read-only but can select/share.
- The floating selection bar supports clear, save catalogue (owner/manager only) and prepare share.

## Add/View/Edit stock modal

- Centered, scrollable, accessible modal matching the demo/Carnot form modal; dismiss by close button, Cancel and backdrop where safe. Unsaved changes require confirmation before dismissal.
- Add and Edit use the same React form and server schema.
- Fields: item name, SKU/style code, brand, category, fabric, colour/size variants, selling price, available quantity, MOQ, tags and customer description.
- Variants use structured repeatable rows rather than an unvalidated textarea; total quantity is derived from variants when present.
- Save shows field-level validation and does not clear or close on failure.
- Successful create keeps the modal open in the photo step so images can be uploaded immediately; successful edit refreshes the library card without a full-page reload.

## Photo management and carousel

- Modal photo area accepts JPEG, PNG and WebP, maximum 8 MB each and 8 images per stock item.
- Users see client-side file validation, upload progress, processing state, success/failure per file and retry for failures.
- S3 remains private: browser requests an upload intent, uploads directly to the signed quarantine target, and polls item state until processing is ready.
- Ready images display in a proper carousel with main contained image, previous/next buttons, keyboard arrows, index counter and clickable thumbnails.
- Carousel handles one image, multiple images, loading, processing, rejected and empty states.
- The first ready image becomes the cover image; card and catalogue views use signed display/thumbnail keys. Original files are never public.
- Image deletion/reordering is limited to owner/manager and must update the cover deterministically.

## Catalogue modal

- Owner/manager can save the current selection through a compact centered modal with name and introduction.
- Sales can open existing catalogues and use their stock selection, but cannot create/edit/archive them.
- Opening a catalogue restores its ordered stock selection and permits share preparation.

## Share-preparation modal

- Match the demo’s two-column desktop/one-column mobile layout.
- Show selected thumbnails and toggles for seller name, price and available quantities.
- Show an editable customer-facing description using `₹`.
- Actions: copy description, prepare/download private PDF, download customer images and open native device share when supported.
- Preserve all three demo image-output modes: photos plus separate description, details rendered onto pictures, and rendered pictures plus separate description. Rendering must use bounded server/client work, customer-safe fields and the same visibility toggles.
- Explain the fallback when native multi-file sharing is unavailable. Never imply delivery tracking.
- Export work remains asynchronous and cost-gated through the private SQS/Lambda pipeline.

## Tags and collections

- Tags remain descriptive labels attached to stock.
- Collections remain distinct dynamic reusable rules/groups containing explicit item rules and tag rules. Resolution deduplicates items, preserves explicit-item order first and then stable tag-derived order, and may be opened to produce a stock selection.
- Owner/manager can create/edit/archive; sales can view and use them.
- Management uses the same modal components rather than inline bare forms.

## Permissions

- Owner: all actions; the owner record cannot be edited or removed through team management, including by the owner. Password recovery remains the separate reset-key-protected path.
- Manager: manage stock, photos, catalogues, collections and users except the owner.
- Sales: view stock/catalogues/collections, select stock and prepare/download shares; cannot mutate stock or create catalogues/collections/users.
- UI visibility and API authorization both enforce the rules.

## Data and API changes

- Add bounded APIs for photo status, order/delete and cover assignment.
- Stock list/card projection includes ready cover metadata and does not perform unbounded per-card queries.
- Add catalogue-to-selection hydration with workspace validation.
- All mutation routes use same-origin checks, rate limits and audit entries.
- Normalize legacy records at repository/view boundaries so missing optional fields cannot crash rendering.
- Runtime normalization is sufficient; no broad production backfill is required. Narrow, idempotent metadata repair is permitted only where a new cover-image projection requires it.

## Responsive and accessibility

- Desktop, tablet and 390px mobile layouts match the source behavior.
- Modal traps focus, restores focus on close, supports Escape when safe and exposes labels/descriptions.
- Carousel is keyboard-operable, controls have accessible names and statuses use live regions.
- Respect reduced motion and maintain CarnotCRM contrast/focus treatment.

## Verification

- TDD for domain normalization, permissions, upload lifecycle, catalogue hydration and share payloads.
- Component tests for modal open/close, validation, selection, role-gated actions and carousel controls.
- Production build, lint, typecheck, full unit/integration suite and dependency audit.
- Capture desktop/mobile source states and implementation states, compare them in design QA, and resolve all P0–P2 findings.
- CarnotCRM alignment covers the entire authenticated portal in this release: shell, Stock, Catalogues, Tags & Collections, Team and Settings. Detailed demo interaction parity remains concentrated in stock, catalogue and sharing flows.
- Test authenticated production flows: create stock, upload image, wait for ready processing, view carousel, select, save catalogue and prepare/download share.

## Builder decisions

- Choose a small accessible modal primitive compatible with React 19/Next 16, or implement a native-dialog wrapper if it meets focus and nested-state requirements.
- Choose the closest existing CarnotCRM icon set already used by that repository; do not invent text/emoji icons.
- Preserve current URLs as compatibility redirects after the modal workflow becomes primary.
