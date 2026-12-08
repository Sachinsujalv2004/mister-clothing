import {z} from "zod";

export const accessSections=["stock","photos","tags","collections","catalogues","team"] as const;
export const crudActions=["create","read","update","delete"] as const;
export type AccessSection=typeof accessSections[number];
export type CrudAction=typeof crudActions[number];
export type RolePermissions=Record<AccessSection,Record<CrudAction,boolean>>;
export type RoleDefinition={roleId:string;name:string;description:string;permissions:RolePermissions;builtIn?:boolean};

const row=(create:boolean,read:boolean,update:boolean,remove:boolean)=>({create,read,update,delete:remove});
export const fullPermissions=():RolePermissions=>Object.fromEntries(accessSections.map(section=>[section,row(true,true,true,true)])) as RolePermissions;
export const defaultRoles:RoleDefinition[]=[
  {roleId:"manager",name:"Manager",description:"Maintains stock, photos, organisation, catalogues and non-owner team accounts.",builtIn:true,permissions:fullPermissions()},
  {roleId:"salesperson",name:"Salesperson",description:"Browses stock and catalogues and prepares customer selections without changing records.",builtIn:true,permissions:{stock:row(false,true,false,false),photos:row(false,true,false,false),tags:row(false,true,false,false),collections:row(false,true,false,false),catalogues:row(false,true,false,false),team:row(false,false,false,false)}},
];
const permissionRow=z.object({create:z.boolean(),read:z.boolean(),update:z.boolean(),delete:z.boolean()});
export const roleDefinitionInputSchema=z.object({
  name:z.string().trim().min(2).max(50),description:z.string().trim().max(180),
  permissions:z.object(Object.fromEntries(accessSections.map(section=>[section,permissionRow])) as Record<AccessSection,typeof permissionRow>),
});
export const roleIdSchema=z.string().regex(/^[a-z0-9-]{2,40}$/);
export function defaultPermissions(role:string):RolePermissions{return role==="owner"?fullPermissions():(defaultRoles.find(item=>item.roleId===role)?.permissions??defaultRoles[1].permissions);}
export function canAccess(session:{role:string;permissions?:RolePermissions},section:AccessSection,action:CrudAction){return session.role==="owner"||Boolean(session.permissions?.[section]?.[action]??defaultPermissions(session.role)[section][action]);}
