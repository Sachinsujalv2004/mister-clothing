import {z} from "zod";
import {canManageUser,fixedIdentity,type Role} from "./security";
export const teamUserInputSchema=z.object({username:z.string().trim().regex(/^[a-zA-Z0-9._-]{3,40}$/,"Use 3–40 letters, numbers, dots, underscores or hyphens"),displayName:z.string().trim().min(2).max(120),role:z.string().regex(/^[a-z0-9-]{2,40}$/).refine(role=>role!=="owner","The protected owner role cannot be assigned"),password:z.string().min(12).max(128).optional()});
export type TeamUserInput=z.infer<typeof teamUserInputSchema>;
export type TeamUser={userId:string;username:string;displayName:string;role:Role;disabled?:boolean};
export class TeamUserError extends Error{constructor(message:string,public status:number){super(message);this.name="TeamUserError";}}
export function assertTeamUserAccess(actor:{workspaceId:string;userId:string;role:Role},target:{workspaceId:string;userId:string;role:Role;username:string;deletedAt?:unknown},ownerUserId:string){
  if(target.workspaceId!==actor.workspaceId||target.deletedAt)throw new TeamUserError("User not found",404);
  if(target.userId===ownerUserId||target.role==="owner"||target.username===fixedIdentity.username)throw new TeamUserError("The owner account is protected and cannot be changed or deleted",403);
  if(!canManageUser(actor.role,target.role,target.userId,actor.userId))throw new TeamUserError("You cannot manage this account",403);
}
