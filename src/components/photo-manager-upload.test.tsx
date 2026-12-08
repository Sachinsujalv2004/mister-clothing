// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {PhotoManager,uploadStockPhoto} from "./photo-manager";
describe("photo upload retries",()=>{
  afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
  it("allows retrying after all selected files fail",async()=>{
    const consoleError = vi.spyOn(console,"error").mockImplementation(()=>{});
    vi.stubGlobal("fetch",vi.fn().mockImplementation(async () => Response.json({error:"Upload unavailable"}, {
      status:400, headers:{"x-vercel-id":"vercel-123"},
    })));
    render(<PhotoManager itemId="i"/>);
    const input=screen.getByLabelText("Upload photos");
    fireEvent.change(input,{target:{files:Array.from({length:8},(_,i)=>new File(["image"],`${i}.jpg`,{type:"image/jpeg"}))}});
    await waitFor(()=>expect(screen.getAllByText(/Upload unavailable/)).toHaveLength(8));
    expect(input).not.toBeDisabled();
    expect(screen.getByText(/0 photos/)).toBeInTheDocument();
    expect(consoleError.mock.calls[0][0]).toContain('"step":"upload-intent"');
    expect(consoleError.mock.calls[0][0]).toContain('"status":400');
    expect(consoleError.mock.calls[0][0]).toContain('"requestId":"vercel-123"');
  });
  it("logs the failed S3 step and request IDs without dumping the signed target or error body", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({imageId:"photo",upload:{url:"https://upload.example/?signature=private",fields:{secret:"private"}}}))
      .mockResolvedValueOnce(new Response("<Error><Code>AccessDenied</Code><RequestId>s3-123</RequestId><Message>private</Message></Error>",{status:403})));

    await expect(uploadStockPhoto("i", new File(["image"], "private.jpg", {type:"image/jpeg"}))).rejects.toThrow("S3 did not accept the upload");
    const [line] = consoleError.mock.calls[0];
    expect(line).toContain('"step":"upload-to-s3"');
    expect(line).toContain('"status":403');
    expect(line).toContain('"storageCode":"AccessDenied"');
    expect(line).toContain('"storageRequestId":"s3-123"');
    expect(line).not.toContain("private");
  });
  it("does not count a processed upload twice when refreshed",async()=>{
    const uploaded=vi.fn();
    vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce({ok:true,json:async()=>({upload:{url:"https://upload.example",fields:{}}})}).mockResolvedValueOnce({ok:true}));
    const {rerender}=render(<PhotoManager itemId="i" existingCount={0} onUploaded={uploaded}/>);
    fireEvent.change(screen.getByLabelText("Upload photos"),{target:{files:[new File(["image"],"photo.jpg",{type:"image/jpeg"})]}});
    await waitFor(()=>expect(uploaded).toHaveBeenCalled());
    rerender(<PhotoManager itemId="i" existingCount={1} onUploaded={uploaded}/>);
    expect(screen.getByText(/1 photo ·/)).toBeInTheDocument();
  });
});
