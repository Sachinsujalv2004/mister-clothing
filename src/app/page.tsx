import { fixedIdentity } from "@/domain/security";

export default function Home() {
  return <main className="landing">
    <section className="brand-card">
      <p className="eyebrow">Private stock room</p>
      <div className="identity"><h1>{fixedIdentity.workspace}</h1><span>{fixedIdentity.product}</span></div>
      <p className="lede">Every hoodie, tee and lower in stock — ready to pick and send to buyers.</p>
      <a className="button" href="/login">Sign in</a>
    </section>
  </main>;
}
