# Google Play release pack: Mister Clothing 1.0

Everything needed to fill in Play Console for the first release. Copy the text in the code blocks as written.
Replace every **[FILL IN]** before submitting. Those details are not in the repository.

| | |
|---|---|
| File to upload | `artifacts/android/mister-clothing-1.0-production.aab` |
| Package name | `com.misterclothing.app` |
| Version | 1.0 (version code 1) |
| Target API | 36 |
| Upload key SHA-256 | `4D:34:F6:38:E7:C4:06:25:6D:A0:1B:FC:13:22:AA:AD:70:3B:D0:40:56:3C:75:50:DB:39:D3:31:9E:B3:EB:6F` |

Check that the upload key fingerprint matches **Setup → App integrity** in Play Console.

---

## 1. Release notes ("What's new")

```
<en-US>
Welcome to Mister Clothing on Google Play.
• Browse the stock catalogue and share selected stock straight to WhatsApp
• Each stock is sent as its own message, with its photos and description together
• Assisted sharing fills in the stock caption in WhatsApp for you (optional; turn it on in Accessibility settings)
• Send to several customers from your phone contacts
• Stay signed in between visits
• Requires Android 8.0 or newer
</en-US>
```

---

## 2. Privacy policy

Privacy policy URL: **`https://mister-clothing.vercel.app/privacy`**. Enter it in **App content → Privacy policy**.
The page is in `src/app/privacy/page.tsx`; the text below is the same. Set `CONTACT_EMAIL` and `BUSINESS_ADDRESS` in `src/app/privacy/contact.ts` before deploying (used by both `/privacy` and `/delete-account`).

```
Privacy Policy — Mister Clothing app

Effective date: 4 December 2026

This policy explains how Mister Clothing ("we", "us") handles information in the Mister Clothing Android app and the catalogue portal at https://mister-clothing.vercel.app.

Who can use the app
The app is for Mister Clothing team members. Accounts are created by the business owner; the public cannot sign up.

Information we collect
• Account details: your username, display name and team role.
• Your password, stored only as a secure hash. We never store it in plain text.
• Stock information you add: product photos, descriptions, prices, quantities, tags and catalogues.
• Technical information: your IP address is used briefly to limit repeated sign-in attempts and protect accounts.

Information that stays on your phone
• Contacts: if you choose "Phone contacts" when sharing, the app reads names and phone numbers on your phone so you can pick recipients. Contacts are never uploaded or stored by us.
• Accessibility: if you turn on "Mister stock sharing" in Android Accessibility settings, the app works only inside WhatsApp, during a stock share you start. It reads the visible recipient and caption fields, fills in the stock caption, and, with the phone contacts option, taps Send after checking the recipient's number. It does not read other apps, and nothing it reads leaves your phone. You can turn it off at any time in Android settings.
• Shared photos are prepared in the app's private storage on your phone and deleted automatically afterwards.

How we use information
Only to run the catalogue: signing you in, showing and organising stock, and preparing photos and descriptions for you to share. We do not use your information for advertising, and the app contains no ads or analytics.

Sharing
We do not sell or share your information with third parties. Our data is hosted with Amazon Web Services (Mumbai region, India) and Vercel, which process it only to provide our service. When you share stock to WhatsApp, you choose the recipient and the content is handled by WhatsApp under its own terms.

Security
All connections use HTTPS. Sign-in sessions expire after 12 hours or when you sign out. App data is not included in device backups.

Keeping and deleting data
Account and stock data are kept while your account is active. The business owner can remove team accounts at any time. To ask for your account and associated data to be deleted, email Misterclothing@trillobytes.com with your username. We will complete the request within 30 days.

Changes
We will update this page if this policy changes and change the effective date above.

Contact
Mister Clothing, [FILL IN: business address]
Email: Misterclothing@trillobytes.com
```

---

## 3. App access (sign-in details)

- Choose **All or some functionality is restricted**.
- Create a reviewer account with the **salesperson** role on the portal's Team page. Do not use the owner account.

```
Username: [FILL IN]
Password: [FILL IN]

Instructions:
1. Open the app and sign in with the username and password above.
2. Open Stock and select one or more stock items.
3. Tap Prepare share, then Open WhatsApp. WhatsApp must be installed.
4. Optional: assisted sharing asks for consent, then for "Mister stock sharing" to be turned on in Android Accessibility settings.
The Phone contacts option asks for Contacts permission. Contacts stay on the device.
```

---

## 4. Ads

**No, my app does not contain ads.**

---

## 5. Content rating

- Email: Misterclothing@trillobytes.com
- Category: **All other app types**.
- Violence, sexuality, language, controlled substances, gambling, crude humour: **No** to all.
- Users interact or exchange content with other users in the app: **No**. Sharing happens in WhatsApp, outside the app.
- Shares the user's current location: **No**.
- Allows purchases of digital goods: **No**.
- Expected rating: **Everyone / PEGI 3 / IARC 3+**.

---

## 6. Target audience and content

- Target age groups: **18 and over** only.
- Could the app unintentionally appeal to children? **No.**

---

## 7. Data safety

**Overview**
- Does your app collect or share any of the required user data types? **Yes**
- Is all user data encrypted in transit? **Yes**
- Account creation method: **Other** (accounts are created by the business owner; there is no in-app sign-up).
- Delete account URL: **`https://mister-clothing.vercel.app/delete-account`**
- Can users request that data be deleted? **Yes**

**Data types**

| Data type | Collected | Shared | Processed ephemerally | Required or optional | Purposes |
|---|---|---|---|---|---|
| Personal info → Name | Yes | No | No | Required | App functionality, Account management |
| Personal info → User IDs | Yes | No | No | Required | App functionality, Account management |
| Photos and videos → Photos | Yes | No | No | Optional | App functionality |

**Do not declare (not collected):**
- **Contacts:** read only on the device, never sent to the server.
- **Accessibility data:** processed on the device only.

Play only asks about data that leaves the device, so neither belongs on the form.

---

## 8. Government apps

**No.**

## 9. Financial features

**My app doesn't provide any financial features.**

## 10. Health

**My app does not have any health features.**

---

## 11. Sensitive permissions and APIs

### Accessibility API declaration

Play asks for this because the app includes an Accessibility service.

- Is it an accessibility tool (`isAccessibilityTool`)? **No.**
- Description of use:

```
Mister Clothing uses an Accessibility service only inside WhatsApp (package com.whatsapp) and only during a stock-sharing run that the user starts in the app. While active, it reads the visible WhatsApp recipient and caption fields, fills in the stock's caption, and detects when the user taps Send so the next stock can be opened. When the user has chosen recipients from their phone contacts, it taps Send after checking that the WhatsApp recipient's number matches the contact the user selected. Before the service can be turned on, the app shows a disclosure that explains this and asks for consent; the user must then enable it in Android Accessibility settings. It does not read any other app, does not act outside a user-started share, and no Accessibility data leaves the device.
```

- **Video:** record one on a phone showing (1) the consent dialog, (2) turning on "Mister stock sharing" in Accessibility settings, and (3) one stock being shared to WhatsApp. Upload it to YouTube as unlisted and paste the link.

### Contacts permission

`READ_CONTACTS` is not a restricted permission, so there's no separate declaration. It's covered by the privacy policy and Data safety sections above.

---

## 12. Trader status

- **I'm a trader.** Mister Clothing is a business.
- Business name: Mister Clothing
- Address: [FILL IN]
- Phone: [FILL IN]
- Email: Misterclothing@trillobytes.com

These details are shown publicly on the store listing in the EU.

---

## 13. App category and contact details

- App or game: **App**
- Category: **Business**
- Email: Misterclothing@trillobytes.com (required, shown publicly)
- Website: `https://mister-clothing.vercel.app`
- Phone: optional

---

## 14. Store listing

The final text is in `artifacts/android/play-store/store-listing.txt` (name 10/30, short description 80/80, full description 1060/4000).

**Graphics**: `artifacts/android/play-store/app-icon-512.png` (512 × 512) and `feature-graphic-1024x500.png` (1024 × 500). Phone screenshots: [FILL IN], take at least 2 on a phone.

| Asset | Requirement |
|---|---|
| App icon | 512 × 512 PNG, 32-bit, up to 1 MB |
| Feature graphic | 1024 × 500 PNG or JPEG |
| Phone screenshots | At least 2; 16:9 or 9:16; each side 320–3840 px |

---

## 15. Release order

1. Fill in every **[FILL IN]**, including the two values in `src/app/privacy/contact.ts`, then deploy the website so `/privacy` and `/delete-account` are live.
2. Complete sections 2–14 in Play Console.
3. **Testing → Closed testing:** create a track, upload the AAB, and paste the release notes. Personal developer accounts created after 13 November 2023 need 12 opted-in testers for 14 days before production. Organisation accounts don't.
4. Send for review. If the Accessibility declaration is rejected, the email will quote the reason; fix that and upload a new AAB with a higher version code.
5. Promote to **Production**.

**Private alternative:** if only your team uses the app, **Advanced settings → Managed Google Play** publishes it privately to your organisation, with lighter review and no tester requirement.
