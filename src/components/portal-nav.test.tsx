// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,render,screen} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
const state=vi.hoisted(()=>({path:"/stock"}));
vi.mock("next/navigation",()=>({usePathname:()=>state.path}));
import {PortalNav} from "./portal-nav";
afterEach(()=>{cleanup();state.path="/stock";});
describe("PortalNav",()=>{
  it.each(["owner","manager","salesperson"] as const)("gives %s the shared guide and correct management links",role=>{
    render(<PortalNav role={role}/>);
    expect(screen.getByRole("link",{name:"Stock selection"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"How to use G2W"})).toHaveAttribute("href","/settings/guide");
    expect(Boolean(screen.queryByRole("link",{name:"Team"}))).toBe(role!=="salesperson");
    expect(Boolean(screen.queryByRole("link",{name:"How the system works"}))).toBe(role==="owner");
    expect(Boolean(screen.queryByRole("link",{name:"Infrastructure & budget"}))).toBe(role==="owner");
  });
  it("marks only the current settings page as active",()=>{
    state.path="/settings/guide";render(<PortalNav role="owner"/>);
    expect(screen.getByRole("link",{name:"How to use G2W"})).toHaveAttribute("aria-current","page");
    expect(screen.getByRole("link",{name:"Infrastructure & budget"})).not.toHaveClass("active");
  });
});
