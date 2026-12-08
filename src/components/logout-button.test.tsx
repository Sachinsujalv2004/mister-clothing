// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {LogoutButton} from "./logout-button";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("disables repeated requests and allows retry after a failed logout",async()=>{
  let finish!:(value:Response)=>void;
  const fetch=vi.fn(()=>new Promise<Response>(resolve=>{finish=resolve;}));vi.stubGlobal("fetch",fetch);
  render(<LogoutButton/>);fireEvent.click(screen.getByRole("button",{name:"Log out"}));
  const pending=screen.getByRole("button",{name:/Logging out/});expect(pending).toBeDisabled();fireEvent.click(pending);
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/auth/logout",{method:"POST",credentials:"same-origin"});
  finish(new Response(null,{status:503}));
  await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("Please try again"));
  expect(screen.getByRole("button",{name:"Log out"})).toBeEnabled();
  fireEvent.click(screen.getByRole("button",{name:"Log out"}));expect(fetch).toHaveBeenCalledTimes(2);
  finish(new Response(null,{status:503}));await waitFor(()=>expect(screen.getByRole("button",{name:"Log out"})).toBeEnabled());
});
