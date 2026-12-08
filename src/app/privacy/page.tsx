import type { Metadata } from "next";
import { BUSINESS_ADDRESS, CONTACT_EMAIL } from "./contact";

// Public page: Google Play links to it as the app's privacy policy.
const EFFECTIVE_DATE = "4 December 2026";

export const metadata: Metadata = {
  title: "Mister Clothing Privacy Policy · Mister Clothing",
  description: "How the Mister Clothing app and catalogue portal handle your information.",
  robots: { index: true, follow: false }
};

export default function PrivacyPage() {
  return <main className="policy">
    <article className="policy-card">
      <p className="eyebrow">MISTER CLOTHING</p>
      <h1>Privacy Policy</h1>
      <p className="policy-meta">Effective {EFFECTIVE_DATE}</p>
      <p>This policy explains how Mister Clothing (&ldquo;we&rdquo;, &ldquo;us&rdquo;) handles information in the Mister Clothing Android app and the catalogue portal at https://mister-clothing.vercel.app.</p>

      <h2>Who can use the app</h2>
      <p>The app is for Mister Clothing team members. Accounts are created by the business owner; the public cannot sign up.</p>

      <h2>Information we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your username, display name and team role.</li>
        <li><strong>Your password,</strong> stored only as a secure hash. We never store it in plain text.</li>
        <li><strong>Stock information you add:</strong> product photos, descriptions, prices, quantities, tags and catalogues.</li>
        <li><strong>Technical information:</strong> your IP address is used briefly to limit repeated sign-in attempts and protect accounts.</li>
      </ul>

      <h2>Information that stays on your phone</h2>
      <ul>
        <li><strong>Contacts:</strong> if you choose &ldquo;Phone contacts&rdquo; when sharing, the app reads names and phone numbers on your phone so you can pick recipients. Contacts are never uploaded or stored by us.</li>
        <li><strong>Accessibility:</strong> if you turn on &ldquo;Mister stock sharing&rdquo; in Android Accessibility settings, the app works only inside WhatsApp, during a stock share you start. It reads the visible recipient and caption fields, fills in the stock caption, and, with the phone contacts option, taps Send after checking the recipient&rsquo;s number. It does not read other apps, and nothing it reads leaves your phone. You can turn it off at any time in Android settings.</li>
        <li><strong>Shared photos</strong> are prepared in the app&rsquo;s private storage on your phone and deleted automatically afterwards.</li>
      </ul>

      <h2>How we use information</h2>
      <p>Only to run the catalogue: signing you in, showing and organising stock, and preparing photos and descriptions for you to share. We do not use your information for advertising, and the app contains no ads or analytics.</p>

      <h2>Sharing</h2>
      <p>We do not sell or share your information with third parties. Our data is hosted with Amazon Web Services (Mumbai region, India) and Vercel, which process it only to provide our service. When you share stock to WhatsApp, you choose the recipient and the content is handled by WhatsApp under its own terms.</p>

      <h2>Security</h2>
      <p>All connections use HTTPS. Sign-in sessions expire after 12 hours or when you sign out. App data is not included in device backups.</p>

      <h2 id="delete">Keeping and deleting data</h2>
      <p>Account and stock data are kept while your account is active. The business owner can remove team accounts at any time. To ask for your account and associated data to be deleted, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with your username. We will complete the request within 30 days. See <a href="/delete-account">how to delete your account</a> for what is deleted and what is kept.</p>

      <h2>Changes</h2>
      <p>We will update this page if this policy changes and change the effective date above.</p>

      <h2>Contact</h2>
      <p>Mister Clothing, {BUSINESS_ADDRESS}<br />Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </article>
  </main>;
}
