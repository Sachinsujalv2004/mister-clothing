import {redirect} from "next/navigation";
import {requireSession} from "@/auth/session";
import {listRoles} from "@/repositories/roles";
import {RoleManager} from "@/components/role-manager";
export default async function RolesPage(){const session=await requireSession();if(!session||session.role!=="owner")redirect("/settings/guide");const roles=await listRoles(session.workspaceId);return <><header className="page-header"><div><p className="eyebrow">SETTINGS · OWNER ONLY</p><h1>Roles & access.</h1><p className="page-intro">Set CRUD access for each working role, then assign it from Team.</p></div></header><RoleManager initialRoles={roles}/></>}
