// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
import {TeamManager} from "./team-manager";
const users=[{userId:"owner",username:"milan",displayName:"Milan Singal",role:"owner" as const},{userId:"peer",username:"peer",displayName:"Peer Manager",role:"manager" as const},{userId:"sales",username:"sales",displayName:"Sales Person",role:"salesperson" as const}];
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
it("keeps the owner protected while managers can edit and delete other users",()=>{
 render(<TeamManager users={users} role="manager" actorId="current"/>);
 expect(within(screen.getByText("Milan Singal").closest("section")!).queryByRole("button")).not.toBeInTheDocument();
 expect(screen.getAllByRole("button",{name:"Edit user"})).toHaveLength(2);expect(screen.getAllByRole("button",{name:"Delete user"})).toHaveLength(2);
 const salesCard = within(screen.getByText("Sales Person").closest("section")!);
 expect(salesCard.getByText("Salesperson")).toHaveClass("team-role");
 expect(salesCard.getByText("sales")).toHaveClass("team-username");
});
it("submits user edits without resetting a blank optional password",async()=>{
 const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({})});vi.stubGlobal("fetch",fetch);
 render(<TeamManager users={users} role="owner" actorId="owner"/>);
 fireEvent.click(within(screen.getByText("Sales Person").closest("section")!).getByRole("button",{name:"Edit user"}));
 fireEvent.change(screen.getByLabelText("Display name"),{target:{value:"Updated Sales"}});fireEvent.click(screen.getByRole("button",{name:"Save changes"}));
 await waitFor(()=>expect(fetch).toHaveBeenCalled());
 const body=JSON.parse(fetch.mock.calls[0][1].body);expect(body).toMatchObject({displayName:"Updated Sales",role:"salesperson"});expect(body).not.toHaveProperty("password");
});
