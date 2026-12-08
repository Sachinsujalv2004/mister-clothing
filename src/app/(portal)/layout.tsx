import { redirect } from "next/navigation";
import { requireSession } from "@/auth/session";
import { PortalShell } from "@/components/portal-shell";

export default async function Layout({children}:{children:React.ReactNode}){const session=await requireSession();if(!session)redirect("/login");return <PortalShell role={session.role} name={session.displayName}>{children}</PortalShell>;}
