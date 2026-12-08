// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh})}));
import {OrganizeManager} from "./organize-manager";
const summer = {collectionId:"summer",name:"Summer selection",description:"Summer stock",itemCount:2,revision:4};
const winter = {collectionId:"winter",name:"Winter selection",description:"Winter stock",itemCount:3,revision:2};
afterEach(() => {cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();refresh.mockClear();});
it("opens the matching stock from tags and collections",()=>{
 render(<OrganizeManager role="owner" tags={[{displayName:"Summer edit",normalizedName:"summer edit",itemCount:30}]} collections={[summer]}/>);
 expect(screen.getByRole("link",{name:/Summer edit/})).toHaveAttribute("href","/stock?tag=summer%20edit");
 expect(screen.getByRole("link",{name:/Summer selection/})).toHaveAttribute("href","/stock?collection=summer");
});
it("asks for confirmation and deletes only the chosen collection at its current revision", async () => {
  const confirm = vi.spyOn(window,"confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const fetch = vi.fn().mockResolvedValue(Response.json({ok:true}));
  vi.stubGlobal("fetch",fetch);
  render(<OrganizeManager role="manager" tags={[]} collections={[summer,winter]}/>);
  const button = screen.getByRole("button",{name:"Delete collection Summer selection"});
  fireEvent.click(button);
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("Summer selection"));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(button);
  await waitFor(() => expect(screen.queryByRole("link",{name:/Summer selection/})).not.toBeInTheDocument());
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/collections/summer", {
    method:"DELETE", headers:{"content-type":"application/json"}, body:JSON.stringify({expectedRevision:4}),
  });
  expect(refresh).toHaveBeenCalledOnce();
  expect(screen.getByRole("link",{name:/Winter selection/})).toBeInTheDocument();
  expect(screen.getByRole("heading",{name:"Reusable groupings"})).toHaveFocus();
});
it("keeps collections visible when deletion fails and hides delete controls from salespeople", async () => {
  vi.spyOn(window,"confirm").mockReturnValue(true);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(null,{status:409})));
  const {rerender} = render(<OrganizeManager role="owner" tags={[]} collections={[summer]}/>);
  fireEvent.click(screen.getByRole("button",{name:"Delete collection Summer selection"}));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Could not delete the collection"));
  rerender(<OrganizeManager role="salesperson" tags={[]} collections={[summer]}/>);
  expect(screen.getByRole("link",{name:/Summer selection/})).toBeInTheDocument();
  expect(screen.queryByRole("button",{name:/Delete collection/})).not.toBeInTheDocument();
});
