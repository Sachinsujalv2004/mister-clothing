import {redirect} from "next/navigation";
import {requireSession} from "@/auth/session";
import {SystemGuide} from "@/components/system-guide";
export default async function SystemGuidePage(){const session=await requireSession();if(!session)redirect("/login");if(session.role!=="owner")redirect("/settings/guide");return <SystemGuide/>;}
