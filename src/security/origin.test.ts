import { describe, expect, it } from "vitest";
import { requireSameOrigin } from "./origin";

describe("requireSameOrigin", () => {
  it("rejects a mutation from another origin", () => {
    const request=new Request("https://mister-clothing.vercel.app/api/stock",{method:"POST",headers:{origin:"https://evil.example"}});
    expect(()=>requireSameOrigin(request)).toThrow("Invalid request origin");
  });
  it("accepts the request URL origin",()=>expect(()=>requireSameOrigin(new Request("https://mister-clothing.vercel.app/api/stock",{method:"POST",headers:{origin:"https://mister-clothing.vercel.app"}}))).not.toThrow());
});
