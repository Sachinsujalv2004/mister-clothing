# G2W production portal · DynamoDB and private S3 design

Date: 6 November 2026. Status: proposed for approval before implementation.

## Intent

Replace the static browser-only G2W prototype with a customer-facing stock and catalogue portal for one seller workspace named **Mister Clothing**. All users, stock, images, catalogues and audit history must be stored durably in AWS and accessible only through authenticated server endpoints. The first release must remain inexpensive under light usage without trading away authorization, recoverability or predictable performance. Workspace-scoped keys remain mandatory as defense in depth and to preserve a clean future migration path, but v1 exposes no second-workspace creation path.

## Goals

- One-time Mister Clothing owner bootstrap and subsequent login with owner, manager and salesperson roles.
- Owners and managers can create manager and salesperson accounts. Only an owner can change owner-controlled workspace settings; no manager or salesperson can edit, demote, disable or delete the owner.
- Owners and managers can maintain stock. Salespeople can browse stock, create catalogues and prepare customer-facing shares but cannot modify stock or users.
- Store stock, variants, quantities, brands, tags, catalogues, sessions and audits in DynamoDB using UUIDv7 identifiers.
- Store original and derived product images in a private S3 bucket and present ordered image carousels through short-lived signed reads.
- Remove all sample products, fixed seller identities and localStorage persistence.
- Preserve a fast responsive stock workflow and the existing warm-paper/deep-green visual direction.
- Remain deployable to Vercel, with AWS infrastructure reproducible from code.

## Non-goals for this release

- Automatic WhatsApp sending, recipient tracking or WhatsApp Business integration.
- Billing, subscriptions, invoices, ordering and payment collection.
- Public permanent image URLs or public catalogue links.
- Cross-region active-active operation.
- Fuzzy full-text search across arbitrary prose. Search is deterministic over normalized SKU, name, brand, category and tags.
- A mobile application or required PWA installation.

## Chosen approach and alternatives

### Chosen: DynamoDB plus private S3

Use DynamoDB Standard for operational data, S3 Standard for private images and generated files, and Next.js server routes on Vercel. This maximizes the durable AWS free allowance, eliminates an always-running database, and provides predictable indexed access at customer scale. The application will be designed around explicit access patterns rather than table scans.

### Considered: Neon PostgreSQL plus S3

This is simpler for relational queries and more portable, but its free compute, storage and recovery limits create a greater risk of customer interruption. It remains a future migration option only through a deliberate data and repository rewrite.

### Considered: Aurora Serverless v2 plus S3

This provides relational semantics and strong managed infrastructure, but a continuously available configuration would consume the available credits too quickly. Scaling to zero introduces unacceptable customer login latency.

## Application architecture

- Next.js App Router with strict TypeScript.
- Server Components for authenticated reads and Route Handlers/Server Actions for mutations.
- AWS SDK v3 clients instantiated server-side only.
- Zod validation at every server boundary.
- DynamoDB Toolbox or focused repository functions over the AWS SDK; application code never constructs ad-hoc table scans.
- Better Auth using Argon2id password hashes and opaque random sessions, after verifying its current production APIs against official documentation. Authorization remains G2W-owned and server-enforced; no custom authentication protocol will be invented.
- Tailwind CSS plus accessible component primitives, retaining the existing visual direction without copying the prototype's state model.
- Vitest for domain and repository tests, Testing Library for components, and Playwright for critical browser journeys.
- AWS CDK in TypeScript for tables, indexes, S3, lifecycle rules, IAM policies, alarms and budgets.

## Tenant and identity model

Every seller-owned record carries `workspaceId`. Every request derives its workspace and role from the authenticated session; client-supplied workspace IDs are ignored for authorization. Repository functions require an authorization context containing `userId`, `workspaceId`, `role` and session revision.

Identifiers are UUIDv7 values created server-side. Public identifiers reveal no table key structure or sequential business information. Usernames are stored normalized for uniqueness but display casing is retained separately.

Password requirements: minimum 12 characters, maximum 128 characters, checked against a small common-password blocklist, hashed with Argon2id using library-recommended contemporary parameters. Passwords are never logged. Login responses do not reveal whether a username exists.

Sessions use at least 256 bits of cryptographic randomness. Only a SHA-256 digest is stored. Cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, path `/`, with a 30-minute idle lifetime and 12-hour absolute lifetime. Password changes, disabling a user and role changes increment a session revision and invalidate existing sessions immediately. State-changing requests require same-origin checks and CSRF protection appropriate to Better Auth.

The first owner and the fixed Mister Clothing workspace are created together through a one-time bootstrap flow protected by a 32-character, 192-bit base64url `OWNER_RECOVERY_KEY`. The owner identity is fixed to display name **Milan Singal** and normalized login username **milan**. The key is supplied only through encrypted deployment environment variables and is never committed, returned by an API, logged or stored in DynamoDB. There is no public registration, second-workspace creation or workspace rename in v1.

The same key authorizes a dedicated owner-recovery flow after bootstrap. Recovery never reveals account existence, targets only the fixed owner, requires the key plus a new compliant password, compares secrets in constant time, allows at most 3 attempts per IP per hour and 10 attempts globally per day, and invalidates every existing owner session after success. Recovery actions create a redacted security audit event and alert through the configured operational notification channel. The key is reusable until deliberately rotated in Vercel; rotating it requires no database change. Because possession grants owner recovery, it must be held in a password manager and rotated immediately if exposure is suspected.

## Role rules

| Capability | Owner | Manager | Salesperson |
| --- | --- | --- | --- |
| View stock, prices and quantities | Yes | Yes | Yes |
| Create/edit/archive stock, variants, brands, tags and images | Yes | Yes | No |
| Create and prepare catalogues | Yes | Yes | Yes |
| Create manager or salesperson | Yes | Yes | No |
| Edit/disable manager or salesperson | Yes | Yes | No |
| View or edit owner identity | Own profile only | No | No |
| Change workspace security/settings | Yes | No | No |
| Export audit history | Yes | No | No |

Managers cannot target the owner in any user mutation. This is enforced in the domain policy and repeated as a DynamoDB conditional expression, not merely hidden in the interface. A manager also cannot promote any user to owner. The workspace must always retain exactly one protected owner in v1.

Managers may create, edit, disable and reset passwords for salespeople and peer managers, but cannot disable or change their own role through team administration. They change their own password through profile security. Disabling any user increments that user's session revision and revokes all sessions immediately. Only the owner can re-enable a disabled manager; managers may re-enable salespeople.

## DynamoDB data design

Use separate tables where different retention, throughput and security boundaries justify them. All tables use DynamoDB Standard, server-side encryption with AWS-owned keys initially, point-in-time recovery and deletion protection.

### `mister-clothing-identities-{environment}`

- Primary key `pk`, sort key `sk`.
- Username reservation: `pk=USERNAME#<normalized>`, `sk=IDENTITY`, containing `userId` and `workspaceId`.
- User: `pk=USER#<userId>`, `sk=PROFILE`.
- Session: `pk=SESSION#<digest>`, `sk=SESSION`, TTL attribute `expiresAt`.
- Password-reset records, if enabled, use digests and TTL.
- Creating a user transactionally reserves the normalized username and creates the profile. Conditional `attribute_not_exists` prevents duplicates.

### `mister-clothing-workspaces-{environment}`

- Workspace: `pk=WORKSPACE#<workspaceId>`, `sk=PROFILE`.
- Membership: `pk=WORKSPACE#<workspaceId>`, `sk=MEMBER#<userId>`.
- Reverse membership index: GSI with `gsi1pk=USER#<userId>`, `gsi1sk=WORKSPACE#<workspaceId>`.
- Owner protection fields include immutable `ownerUserId` and monotonic `authRevision`.

### `mister-clothing-inventory-{environment}`

- Item: `pk=WORKSPACE#<workspaceId>`, `sk=ITEM#<itemId>`.
- Variant: `pk=WORKSPACE#<workspaceId>#ITEM#<itemId>`, `sk=VARIANT#<variantId>`.
- Image metadata: `pk=WORKSPACE#<workspaceId>#ITEM#<itemId>`, `sk=IMAGE#<zero-padded-order>#<imageId>`.
- Unique SKU reservation: `pk=WORKSPACE#<workspaceId>`, `sk=SKU#<normalizedSku>`.
- Normalized indexed attributes support category, brand, tag, availability and update-time queries. Sparse GSIs are used only for access patterns present in the UI.
- Item writes maintain a `version` number. Updates use conditional version checks to prevent silent lost updates.
- Variant quantity changes and style totals are updated transactionally. The style total is derived, never independently editable for variant-tracked items.

### `mister-clothing-catalogues-{environment}`

- Catalogue header: `pk=WORKSPACE#<workspaceId>`, `sk=CATALOGUE#<catalogueId>`.
- Ordered entries: `pk=WORKSPACE#<workspaceId>#CATALOGUE#<catalogueId>`, `sk=ENTRY#<zero-padded-order>#<entryId>`.
- Export snapshot records contain only customer-approved fields and S3 object keys. Private notes and password/auth fields never share an export serializer.

### `mister-clothing-audit-{environment}`

- `pk=WORKSPACE#<workspaceId>`, `sk=EVENT#<timestamp>#<eventId>`.
- Records actor, action, target type/ID, safe before/after summaries and request correlation ID.
- Never stores passwords, session tokens, signed URLs or image bytes.
- TTL defaults to 400 days and can be reduced if costs require it. Monthly export to compressed S3 is optional only after measured need.

No customer-facing request may use DynamoDB `Scan`. Queries are bounded by workspace and index key, use projection expressions, paginate with opaque cursors, and default to 24 stock cards with a maximum of 100.

## Search and filtering

Exact SKU lookup uses the unique reservation key. Inventory writes also maintain compact lookup items in the same transaction: `LOOKUP#SKU#<normalized>#<itemId>`, `LOOKUP#NAME#<normalized>#<itemId>`, `LOOKUP#BRAND#<normalized>#<itemId>`, `LOOKUP#CATEGORY#<normalized>#<itemId>`, `LOOKUP#TAG#<normalized>#<itemId>`, and `LOOKUP#AVAILABILITY#<state>#<updatedAt>#<itemId>`, all under `pk=WORKSPACE#<workspaceId>`. Prefix search uses bounded sort-key `begins_with` queries; a tag creates one lookup item per tag. Listing by recency uses `LOOKUP#UPDATED#<reverseTimestamp>#<itemId>`. The UI supports one primary indexed query plus bounded secondary filtering over the fetched page. Multiple arbitrary tag intersections and fuzzy description search are excluded until measured demand justifies a dedicated search service.

| Screen/access pattern | Key operation | Ordered by |
| --- | --- | --- |
| Item detail with variants/images | Query `WORKSPACE#ws#ITEM#item` | Entity/order sort key |
| Exact SKU | Get workspace SKU reservation | Exact key |
| Name/brand/category/tag prefix | Query workspace lookup prefix | Normalized value then item ID |
| Available/out-of-stock | Query availability lookup prefix | Updated time |
| Recently changed stock | Query updated lookup prefix | Reverse timestamp |
| Catalogue entries | Query `WORKSPACE#ws#CATALOGUE#catalogue` | Explicit zero-padded order |

Lookup items project only IDs and card fields. Every inventory mutation transactionally updates the affected lookup items. No customer-facing path uses a GSI or key that omits the workspace.

Index keys never include private descriptions, password material or raw user-supplied text without normalization. Queries return only fields required by the view.

## Image storage and carousel

The S3 bucket has Block Public Access enabled at the account and bucket levels, Object Ownership set to bucket-owner-enforced, TLS-only bucket policy, default SSE-S3 encryption, versioning, and no public ACLs. Production and preview use separate buckets or strictly separated IAM roles and prefixes.

Upload flow:

1. Authorized owner/manager requests an upload intent for an existing workspace item.
2. Server validates role, MIME allowlist, requested byte size, current image count and workspace quota.
3. Server transactionally reserves the declared bytes and one image slot on the workspace quota record, creates an image UUID, and issues a presigned POST valid for at most five minutes. Its policy fixes the quarantine key, content type and `content-length-range`.
4. Browser uploads directly to the S3 quarantine prefix. Multipart upload is not permitted in v1.
5. An S3 event invokes a reserved-concurrency Lambda. It checks magic bytes, decodes the image within memory/pixel limits, rejects decompression bombs, strips metadata, produces bounded WebP display/thumbnail derivatives and copies the accepted original to its final immutable key.
6. Lambda transactionally marks the DynamoDB image available using actual bytes, adjusts the reservation, and removes the quarantine object. Rejected and abandoned reservations expire and are reconciled by a scheduled bounded job.

Allowed types are JPEG, PNG and WebP. Default limits: 8 images per item, 8 MB per original, 20 megapixels maximum after header inspection, and 5 GB total image storage per workspace. SVG, HTML and executable formats are rejected. User filenames are not used as keys or response headers.

Read URLs are signed server-side for five minutes and scoped to one exact object. The carousel uses responsive images, lazy loading beyond the first image, keyboard controls, visible position text, touch gestures and stable aspect-ratio placeholders. List pages request only the cover derivative; they never load every original.

Incomplete uploads under a quarantine prefix expire after one day. Noncurrent object versions expire after seven days. Archived item images remain recoverable for 30 days before permanent object deletion; deletion requires an explicit authenticated archive/purge workflow. Derivative object keys include the image content hash/version and use immutable private-cache headers. Image bytes are never proxied through Vercel.

## Cost and abuse controls

- Begin with provisioned DynamoDB capacity within the ongoing free allocation: 25 RCU and 25 WCU distributed according to measured table needs, not 25 on every table. Use autoscaling with conservative maximums and alarms; do not enable unrestricted on-demand mode by default.
- Set per-table maximum autoscaling capacity in infrastructure code. A cost increase requires an explicit infrastructure change.
- The owner controls the monthly AWS operating budget from Settings. It defaults to **USD 20** and accepts whole-dollar values from $5 to $500 after password re-authentication. AWS Budgets notifications use 25%, 50%, 75%, 90% and 100% forecast/actual thresholds derived from the current value. At 90%, the application cost-control flag disables new image upload intents and generated exports while preserving login, reads and essential stock/user security mutations. At 100%, nonessential background processing also stops. The owner sees a clear operational banner; existing images and data remain readable.
- An isolated `g2w-rate-limits-{environment}` table uses fixed provisioned capacity and TTL counters so abusive traffic cannot consume operational-table capacity. Vercel Firewall rules are added where the selected plan permits. Default limits are: login 10 attempts per IP and 5 per username per 15 minutes; bootstrap 5 per IP per hour; user creation 20 per workspace per day; upload intents 30 per user and 200 per workspace per hour; exports 20 per workspace per hour; ordinary mutations 120 per user per minute. Security-sensitive mutations fail closed if the limiter is unavailable.
- Paginate all lists. Cap batch operations, catalogue sizes, export sizes and import rows. Use idempotency keys for mutations that can be retried.
- Cache safe signed-in page reads briefly where correctness permits, but never cache one workspace's response under a key shared with another workspace.
- Do not log full DynamoDB items, request bodies, authorization headers, cookies, signed URLs or AWS responses containing credentials.
- S3 CORS permits only production and explicit preview origins, `POST` for signed uploads, and required headers. It never permits wildcard origins in production.
- Vercel server functions use an AWS IAM role through OIDC if supported by the selected Vercel plan; otherwise use a dedicated least-privilege IAM access key stored only in encrypted Vercel environment variables and rotate it. Permissions name exact tables, indexes, bucket and prefixes.
- A separate deployment principal owns CDK changes. Runtime credentials cannot create/delete tables, modify IAM, change bucket policy, list unrelated buckets, purge backups, perform cross-region operations, initiate multipart uploads, change lifecycle rules or alter capacity.
- AWS Budgets are alerts rather than hard caps. EventBridge/Budget actions set the cost-control flag at the current budget's 90% and 100% thresholds, but authentication and read access remain available. Table autoscaling ceilings, Lambda reserved concurrency, upload quotas and IAM denies are the enforceable spend controls.
- The Vercel runtime cannot modify AWS Budgets directly. It may invoke one dedicated, reserved-concurrency budget-control Lambda after owner re-authentication. That function validates the $5–$500 range, updates only the single pre-created G2W monthly AWS Budget and its fixed percentage notifications, then commits the new value/version to the workspace cost-control record. Its IAM role cannot create additional budgets, change billing contacts, modify infrastructure or access customer data. Every attempt and result is audit-logged. Failed AWS synchronization leaves the previous application budget active and returns a safe error.

## Data-leak prevention

- Authorization is checked before every repository call and repeated in key construction: workspace partition keys always come from the session context.
- Fetch-by-ID operations include the owning workspace in the key or perform a conditional ownership check; no globally addressable item endpoint trusts an item UUID alone.
- Response schemas explicitly select public/internal fields. Customer share exports use separate DTOs and serializers.
- Security tests attempt horizontal access with another workspace's UUID, vertical role escalation, owner mutation, signed-URL key substitution, expired sessions and forged workspace IDs.
- Error messages avoid resource-existence disclosure across tenants.
- Security headers include a restrictive Content Security Policy, frame denial, MIME sniffing denial, strict referrer policy and HSTS in production.
- Dependencies are pinned through the lockfile, automated update checks are enabled, and production source maps are not publicly exposed.

## Performance design

- Every core page maps to one or a small fixed number of DynamoDB `Query`/`GetItem` operations; no request scales with the entire customer base.
- Batch reads deduplicate keys and respect DynamoDB request limits.
- Stock pages return compact card projections; detail pages load variants and ordered image metadata in parallel.
- Optimistic UI is used only for reversible presentation. Stock and user changes wait for server confirmation.
- Conditional writes prevent double-submit and stale-write corruption.
- Vercel region should be chosen close to the DynamoDB/S3 AWS region. Initial production AWS region is Mumbai (`ap-south-1`) and must be identical for DynamoDB tables, Lambda and S3. The closest supported Vercel execution region is selected during deployment.
- Performance acceptance: warm authenticated list response p95 under 500 ms at the server boundary, excluding client network; no page loads more than one cover image per visible card; interaction remains responsive at 360 px width.

## UI and user flows

### Login/bootstrap

The first-run screen shows the locked identity **Mister Clothing · G2W**, owner **Milan Singal** and username **milan**, and accepts the recovery key plus a new owner password. Thereafter the root route shows a dedicated login page with **Mister Clothing** and **G2W** presented together as the primary identity. A separate recovery route accepts the recovery key and a new owner password without exposing stored account data. Authentication and recovery errors are generic. Successful login routes to the stock library.

### User management

Owner and manager see a team page. Create-user forms allow only manager or salesperson roles. Owner appears as protected and cannot be targeted by manager controls. Owner can edit their own display name/password but v1 does not transfer ownership.

### Stock

Empty workspaces show an onboarding empty state, never sample inventory. Owners/managers create a style with required SKU, name, brand, category, description, MOQ and either style-only quantity or colour/size variants. Image management appears before detailed fields and supports upload, reorder, cover selection, carousel preview and archive.

### Catalogues and sharing

Selections and saved catalogues are persisted. A catalogue is limited to 100 stock entries and an export to 100 images or 250 MB of declared source bytes, whichever comes first. The composer chooses approved public fields, ordered images and optional quantity/price display. Preparing an export never claims WhatsApp delivery. Downloads and native share remain capability-dependent.

### Settings and infrastructure health

The owner-only Settings area includes an **Infrastructure Health** panel for DynamoDB and private S3. Managers and salespeople cannot access this page or its endpoint. It reports only:

- Service name: DynamoDB or S3.
- State: `Connected`, `Degraded`, `Not connected`, or `Not configured`.
- Last successful check and last attempted check in India Standard Time.
- Coarse latency band: under 100 ms, 100–500 ms, or over 500 ms.
- A safe remediation message such as “Check production AWS permissions or table configuration.”

The health endpoint performs server-side checks using the runtime IAM identity. DynamoDB uses a strongly consistent `GetItem` against a fixed health sentinel in the workspace table; it never scans, writes during a normal check or describes unrelated resources. S3 uses `HeadBucket` plus a `HeadObject` for a fixed deployment-created health object, proving both bucket reachability and object-read permission without listing the bucket.

Results are cached for 60 seconds per deployment and manual refresh is limited to 10 requests per owner per hour. Concurrent refreshes collapse into one in-flight check. The browser never receives AWS account IDs, ARNs, bucket names, table names, regions beyond the friendly “Mumbai” label, request signatures, SDK exception bodies or credentials. Detailed errors remain in redacted server logs with a correlation ID. Health failure does not reveal whether a guessed AWS resource exists.

The panel also displays the current cost-control state (`Normal`, `Uploads paused`, or `Nonessential processing paused`), current owner-selected monthly budget, actual month-to-date spend, forecast spend, percentage used and last synchronization time. It does not query billing APIs on each page load; AWS Budget state is synchronized into the cost-control record by EventBridge and a scheduled check no more than every six hours.

The owner can edit the budget from this panel after entering their current password. The form explains that AWS Budgets and application pauses reduce risk but cannot guarantee a hard billing cap. Successful changes display the new dollar amount and recalculated 90%/100% protection points. Managers and salespeople can neither view nor change billing information.

## Infrastructure and environments

CDK creates isolated `development`, `preview` and `production` resources using suffixes and tags. Each environment has a distinct S3 bucket and distinct IAM principal; prefixes are not the isolation boundary. Preview deployments must not access production tables or objects. Required application environment variables name region, table names, bucket, authentication secrets, bootstrap token and AWS identity configuration; `.env.example` contains names only.

Vercel deployment is not performed until local tests pass and the user supplies test AWS variables. GitHub repository creation and production deployment happen only after explicit approval following environment testing.

## Verification and release gates

- Unit tests for role policy, owner protection, validation, cursor encoding, storage quota and cost-limit calculations.
- Repository integration tests against DynamoDB Local or an isolated AWS development table, including conditional/transaction failures.
- S3 adapter tests using an emulator or isolated development bucket; production bucket is never used by automated tests.
- Browser tests for bootstrap, login/logout, team roles, empty stock, stock creation, image carousel, cross-role restrictions and catalogue creation.
- Tests for owner-only infrastructure health, redacted failure responses, cached checks, refresh throttling, DynamoDB sentinel reads, S3 health-object checks, cost-control state display, budget range validation, password re-authentication, AWS synchronization failure, and 90%/100% protection recalculation.
- Automated tenant-isolation suite using two workspaces and deliberately swapped UUIDs.
- Dependency audit, TypeScript check, lint, unit/integration/browser tests and production build must all pass.
- Manual responsive and accessibility checks plus an actual signed upload/read expiry test.
- Verify AWS Budget, throttling and S3-growth alerts before customer onboarding.
- Verify PITR enabled and perform a documented restore rehearsal before launch.

## Operational limitations and upgrade triggers

- If search requirements become fuzzy or cross-field at scale, add a dedicated search projection/service; never compensate with table scans.
- If throttling occurs during legitimate traffic, inspect access patterns before raising capacity.
- If a workspace approaches 80% of its image quota, notify the owner before blocking new uploads at 100%.
- If recovery-time objectives require another region, add DynamoDB Global Tables and S3 replication as a separately costed phase.
- Costs, latency and throttles are reviewed after the first week and monthly thereafter.

## Decisions made by the builder

- Use DynamoDB and private S3 as the final data architecture.
- Prefer predictable provisioned capacity and explicit ceilings over open-ended automatic spending.
- Use multiple focused tables instead of a highly compressed single-table design because authorization, retention and operational clarity matter more than minimizing every request.
- Retain an AWS-native design even though it increases vendor lock-in.
- Defer fuzzy full-text search rather than introduce an always-running search cluster.

