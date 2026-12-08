import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession } from "@/auth/session";
import { AuthShell, Field } from "@/components/auth-shell";

export default async function LoginPage({searchParams}:{searchParams:Promise<{error?:string;ready?:string;recovered?:string}>}) {
  const session = await requireSession();
  if (session) redirect("/stock");

  const query=await searchParams;
  return <AuthShell title="Sign in to the stock room" subtitle="Use the username and password your owner gave you.">
    {query.error&&<p className="form-alert" role="alert">{query.error==="invalid"?"The username or password was not accepted.":"Sign-in is temporarily unavailable. Please try again shortly."}</p>}
    {query.ready&&<p className="form-success">Owner account created. Sign in with your new password.</p>}
    {query.recovered&&<p className="form-success">Owner password updated.</p>}
    <form className="auth-form" method="post" action="/api/auth/login">
      <Field label="Username" name="username" autoComplete="username" defaultValue="milan" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <button className="button primary full" type="submit">Sign in</button>
    </form>
    <Link className="quiet-link" href="/recover">Recover owner access</Link>
  </AuthShell>;
}
