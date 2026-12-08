import { describe, expect, it } from "vitest";
import { auditRecord } from "./audit";

describe("auditRecord",()=>{
  it("redacts secrets while retaining safe actor and outcome fields",()=>{
    const record=auditRecord({workspaceId:"ws",actorUserId:"user",action:"auth.login",outcome:"denied",details:{username:"milan",password:"secret",token:"abc",recoveryKey:"key"}},new Date("2026-11-06T10:00:00.000Z"),"event-id");
    expect(record).toMatchObject({pk:"WORKSPACE#ws",sk:"EVENT#2026-11-06T10:00:00.000Z#event-id",action:"auth.login",outcome:"denied",details:{username:"milan"}});
    expect(JSON.stringify(record)).not.toContain("secret");
    expect(JSON.stringify(record)).not.toContain("recoveryKey");
  });
});
