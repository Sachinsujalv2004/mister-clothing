import { cookies } from "next/headers";
import { loadSession } from "@/repositories/identity";
import {defaultPermissions} from "@/domain/roles";
import {getRole} from "@/repositories/roles";

export const SESSION_COOKIE="g2w_session";
export async function requireSession() {
  const token=(await cookies()).get(SESSION_COOKIE)?.value;
  if(!token) return null;
  const session=await loadSession(token);
  if(!session)return null;
  const definition=session.role==="owner"?null:await getRole(session.workspaceId,session.role).catch(()=>null);
  return {...session,permissions:definition?.permissions??defaultPermissions(session.role)};
}
