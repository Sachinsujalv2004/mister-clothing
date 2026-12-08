import type { Metadata } from "next";
import { CONTACT_EMAIL } from "../privacy/contact";

// Public page: the "Delete account URL" in Google Play's Data safety form.
export const metadata: Metadata = {
  title: "Delete your Mister Clothing account · Mister Clothing",
  description: "How to request deletion of your Mister Clothing app account and data.",
  robots: { index: true, follow: false }
};

export default function DeleteAccountPage() {
  const subject = encodeURIComponent("Delete my Mister Clothing account");
  return <main className="policy">
    <article className="policy-card">
      <p className="eyebrow">MISTER CLOTHING APP</p>
      <h1>Delete your account</h1>
      <p>This page explains how to delete your account for the <strong>Mister Clothing</strong> Android app by Mister Clothing and the catalogue portal at https://mister-clothing.vercel.app.</p>

      <h2>How to request deletion</h2>
      <ol>
        <li>Email <a href={`mailto:${CONTACT_EMAIL}?subject=${subject}`}>{CONTACT_EMAIL}</a> with the subject &ldquo;Delete my Mister Clothing account&rdquo;.</li>
        <li>Include your <strong>username</strong>. Send it from an email address the business knows is yours, so we can confirm the request.</li>
        <li>We confirm by email when your account has been deleted, within 30 days.</li>
      </ol>
      <p>Team members can also ask the business owner, who can remove an account straight away from the portal&rsquo;s Team page.</p>

      <h2>What is deleted</h2>
      <ul>
        <li>Your sign-in access, straight away. All your active sessions end.</li>
        <li>Your account details: username, display name, team role and password hash.</li>
      </ul>

      <h2>What is kept, and for how long</h2>
      <ul>
        <li><strong>Security and audit records</strong> of account actions are kept for up to 400 days, then deleted automatically.</li>
        <li><strong>Encrypted database backups</strong> are kept for up to 35 days, then deleted automatically.</li>
        <li><strong>Stock photos, descriptions and catalogues</strong> you added belong to the Mister Clothing business and stay in its catalogue. They are not personal data about you.</li>
      </ul>

      <h2>Data on your phone</h2>
      <p>Uninstalling the app removes everything it stored on your phone. Contacts and Accessibility data are never uploaded, so there is nothing to delete on our side.</p>

      <p className="policy-meta">See the full <a href="/privacy">Privacy Policy</a>.</p>
    </article>
  </main>;
}
