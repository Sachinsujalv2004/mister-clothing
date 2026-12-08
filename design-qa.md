# Stock selection and customer share verification

Source visual truth: the user's conversation attachments, the full-width bottom
selection ribbon and the 896 × 657 pixel “Prepare your share” popup.

Implementation: stock selection at `/stock`, its selection ribbon, and the
customer sharing dialog. Responsive styles retain the actions on narrow screens.

## Findings and evidence

- Visual capture is blocked: the connected in-app browser returned “The browser
  access host is unavailable” on the requested retry. No implementation screenshot
  or normalized source/implementation comparison is available. Exact visual
  fidelity, target-device print output, generated JPEG quality and native device
  sharing remain unverified in a real browser.
- Typography uses the existing app fonts. The popup follows the reference's
  22px heading, 12px control labels, compact helper text and muted cream/green
  palette. These are implementation measurements, not visual QA findings.
- Layout follows the supplied two-column popup, 90 × 100 photo thumbnails,
  full-width bottom action ribbon and separate modal footer. Mobile reflows the
  popup into one column and retains all four actions.
- Photo previews come from actual selected stock records. File downloads use a
  session-protected endpoint scoped to the current workspace. No placeholder
  product imagery was introduced.
- Copy follows the reference; seller identity uses Mister Clothing. All selected
  images are loaded. Output modes produce separate originals, photos with stored
  details, or combined sheets. Manual customer text stays separate from printed
  stock details, as in the reference.

## Automated verification

Tests exercise photo loading, actual native-share payloads, cancellation,
unsupported file sharing, copy/edit behavior, output toggles, print DOM and
cleanup, image format preservation, failed downloads, and authenticated download
isolation. Build, lint and type checking are also run before release.

## Remaining verification

Capture and compare the actual dialog and ribbon against the source at matching
viewports; inspect detailed-photo and combined-sheet JPEG outputs; exercise
device sharing and print/save PDF on a target device.

Implementation screenshot: unavailable.
Viewport/density normalization: not performed; browser capture unavailable.
Comparison history: no visual comparison could be performed.

final result: blocked

## Tag chips and CRUD controls

The stock form now uses a controlled tag-chip field with existing-tag suggestions,
keyboard selection, duplicate prevention and a new-tag action. Collection rules
reuse the same field. The direct new-stock route opens this same form.

Owners and managers receive stock deletion, catalogue editing/deletion and team
account editing/deletion controls. The server protects the owner by role,
reserved username and workspace owner ID. Account changes invalidate old sessions;
account deletion disables the profile and removes its roster and username entries.
Salespeople retain read-only access to stock and catalogues and no team management.

Automated tests cover tag selection/removal and committing typed tags on save;
catalogue entry and image-selection preservation; owner protection and workspace
isolation; session invalidation; and role checks for mutation endpoints. Actual
destructive operations are not run against production user data during testing.

## Catalogue and organisation update (2026-11-10)

Additional source truth: the supplied saved catalogue card with a two-photo
cover, collection/style label, title, introduction, Select stock action and
Prepare to share action; and the multi-stock customer share dialog reference.

The implementation uses actual catalogue stock photos, reuses the same customer
share dialog for cards and catalogue details, and opens catalogue/tag/collection
stock through workspace-scoped URL filters. Catalogue selections preserve saved
order. Photo count limits are removed while the 8 MB file check and workspace
storage quota remain. Brand is visible first in the stock fields.

Browser capture was retried for this update and again returned "The browser
access host is unavailable". No visual fidelity pass is claimed. Automated
regressions additionally cover unrestricted photo counts, tag and collection
navigation, catalogue sharing, initial catalogue selection, and paginated stock,
image and tag reads.

## Logout and settings guides (2026-11-10)

The shared top bar now contains Log out, including on mobile. Logout revokes the
current server session and expires its cookie before returning to sign-in. A
failed revocation leaves the button available for retry.

All roles receive How to use G2W under Settings. The owner additionally receives
How the system works, with responsive code, data, upload and export diagrams and
an explanation of the installed tools. Server checks protect the owner guide
even when someone enters its URL directly. Guide content comes from source code,
not the repository docs folder or an audit of the deployed AWS account.

Automated verification covers navigation for every role, direct-page access,
session deletion, cookie clearing, cross-origin rejection and failed-logout retry.
The connected browser was retried and returned "The browser access host is
unavailable". Visual layout and an authenticated browser logout remain unverified.
