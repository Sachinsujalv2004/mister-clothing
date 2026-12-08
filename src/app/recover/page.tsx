import { AuthShell, Field } from "@/components/auth-shell";

export default function RecoverPage() {
  return <AuthShell title="Recover owner access" subtitle="This resets Milan Singal's password and closes all existing owner sessions.">
    <form className="auth-form" method="post" action="/api/auth/recover">
      <Field label="Recovery key" name="recoveryKey" type="password" autoComplete="off" />
      <Field label="New password" name="password" type="password" autoComplete="new-password" />
      <button className="button primary full" type="submit">Reset owner password →</button>
    </form>
  </AuthShell>;
}
