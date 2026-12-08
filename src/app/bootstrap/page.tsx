import { AuthShell, Field } from "@/components/auth-shell";
import { fixedIdentity } from "@/domain/security";

export default function BootstrapPage() {
  return <AuthShell title="Secure first access" subtitle="Create the protected owner password once AWS is connected.">
    <form className="auth-form" method="post" action="/api/auth/bootstrap">
      <Field label="Owner" name="owner" defaultValue={fixedIdentity.owner} readOnly />
      <Field label="Username" name="username" defaultValue={fixedIdentity.username} readOnly />
      <Field label="32-character recovery key" name="recoveryKey" type="password" autoComplete="off" />
      <Field label="New password" name="password" type="password" autoComplete="new-password" />
      <button className="button primary full" type="submit">Create protected owner →</button>
    </form>
  </AuthShell>;
}
