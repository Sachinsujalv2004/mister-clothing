import {redirect} from "next/navigation";
import {requireSession} from "@/auth/session";
import {UserGuide} from "@/components/user-guide";
export default async function GuidePage(){const session=await requireSession();if(!session)redirect("/login");return <UserGuide role={session.role}/>;}
