import {beforeEach,describe,expect,it,vi} from "vitest";
const {requireSession}=vi.hoisted(()=>({requireSession:vi.fn()}));
vi.mock("@/auth/session",()=>({requireSession}));
vi.mock("next/navigation",()=>({redirect:(path:string)=>{throw new Error(`redirect:${path}`);}}));
import GuidePage from "./guide/page";
import SystemGuidePage from "./system/page";
import {UserGuide} from "@/components/user-guide";
import {SystemGuide} from "@/components/system-guide";
beforeEach(()=>vi.resetAllMocks());
describe("settings guide access",()=>{
  it.each(["owner","manager","salesperson"] as const)("allows %s to read the everyday guide",async role=>{
    requireSession.mockResolvedValue({role});const page=await GuidePage();
    expect(page.type).toBe(UserGuide);expect(page.props.role).toBe(role);
  });
  it.each(["manager","salesperson"])("blocks %s from the owner guide even through its direct URL",async role=>{
    requireSession.mockResolvedValue({role});await expect(SystemGuidePage()).rejects.toThrow("redirect:/settings/guide");
  });
  it("allows the owner to view the system guide",async()=>{
    requireSession.mockResolvedValue({role:"owner"});expect((await SystemGuidePage()).type).toBe(SystemGuide);
  });
  it("requires sign-in for both guides",async()=>{
    requireSession.mockResolvedValue(null);
    await expect(GuidePage()).rejects.toThrow("redirect:/login");
    await expect(SystemGuidePage()).rejects.toThrow("redirect:/login");
  });
});
