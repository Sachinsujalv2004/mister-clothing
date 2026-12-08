import {beforeEach,describe,expect,it,vi} from "vitest";
const {getCookie,revokeSession}=vi.hoisted(()=>({getCookie:vi.fn(),revokeSession:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>({get:getCookie})}));
vi.mock("@/auth/session",()=>({SESSION_COOKIE:"g2w_session"}));
vi.mock("@/repositories/identity",()=>({revokeSession}));
import {POST} from "./route";
const request=(origin="https://app.example")=>new Request("https://app.example/api/auth/logout",{method:"POST",headers:{origin}});
beforeEach(()=>{vi.resetAllMocks();getCookie.mockReturnValue({value:"current-ticket"});});
describe("logout",()=>{
  it("revokes the current session and expires its HTTP-only cookie",async()=>{
    const response=await POST(request());
    expect(revokeSession).toHaveBeenCalledExactlyOnceWith("current-ticket");
    expect(getCookie).toHaveBeenCalledWith("g2w_session");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const cookie=response.headers.get("set-cookie");
    for(const part of ["g2w_session=;","Path=/","Max-Age=0","HttpOnly","SameSite=lax"])expect(cookie).toContain(part);
  });
  it("allows an already signed-out browser to finish logout",async()=>{
    getCookie.mockReturnValue(undefined);
    expect((await POST(request())).status).toBe(200);expect(revokeSession).not.toHaveBeenCalled();
  });
  it("keeps the cookie and reports a retryable error if revocation fails",async()=>{
    revokeSession.mockRejectedValue(new Error("database unavailable"));
    const response=await POST(request());
    expect(response.status).toBe(503);expect(response.headers.has("set-cookie")).toBe(false);
    expect(JSON.stringify(await response.json())).not.toContain("database unavailable");
  });
  it("refuses another website's logout request before touching a session",async()=>{
    expect((await POST(request("https://another.example"))).status).toBe(403);
    expect(getCookie).not.toHaveBeenCalled();expect(revokeSession).not.toHaveBeenCalled();
  });
});
