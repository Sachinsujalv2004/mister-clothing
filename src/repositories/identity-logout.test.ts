import {createHash} from "node:crypto";
import {expect,it,vi} from "vitest";
const {send}=vi.hoisted(()=>({send:vi.fn()}));
vi.mock("@/aws/dynamo/client",()=>({dynamo:()=>({send})}));
vi.mock("@/config/env",()=>({parseEnv:()=>({G2W_IDENTITIES_TABLE:"identities",G2W_WORKSPACES_TABLE:"workspaces"})}));
import {revokeSession} from "./identity";
it("deletes only the hashed current-session key",async()=>{
  await revokeSession("private-session-ticket");
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][0].input).toEqual({TableName:"identities",Key:{pk:`SESSION#${createHash("sha256").update("private-session-ticket").digest("hex")}`,sk:"SESSION"}});
  expect(JSON.stringify(send.mock.calls)).not.toContain("private-session-ticket");
});
