import {beforeEach,describe,expect,it,vi} from "vitest";
const {requireSession,getStock,readPrivateImage,deleteStockImage}=vi.hoisted(()=>({requireSession:vi.fn(),getStock:vi.fn(),readPrivateImage:vi.fn(),deleteStockImage:vi.fn()}));
vi.mock("@/auth/session",()=>({requireSession}));
vi.mock("@/repositories/inventory",()=>({getStock,deleteStockImage}));
vi.mock("@/aws/s3/uploads",()=>({readPrivateImage}));
import {DELETE,GET} from "./[itemId]/images/[imageId]/route";
const request=new Request("https://example.com/api/stock/item/images/photo"),context={params:Promise.resolve({itemId:"item",imageId:"photo"})};
describe("private stock image downloads",()=>{
  beforeEach(()=>{vi.resetAllMocks();requireSession.mockResolvedValue({workspaceId:"workspace-a"});});
  it("requires a session",async()=>{
    requireSession.mockResolvedValue(null);
    expect((await GET(request,context)).status).toBe(401);
    expect(getStock).not.toHaveBeenCalled();
  });
  it("does not expose a photo absent from the session workspace",async()=>{
    getStock.mockResolvedValue([{entity:"item",sku:"SKU"}]);
    expect((await GET(request,context)).status).toBe(404);
    expect(getStock).toHaveBeenCalledWith("workspace-a","item");
    expect(readPrivateImage).not.toHaveBeenCalled();
  });
  it("does not expose unfinished photos or archived stock",async()=>{
    getStock.mockResolvedValue([{entity:"item",sku:"SKU"},{entity:"image",imageId:"photo",status:"processing",displayKey:"private/image.jpg"}]);
    expect((await GET(request,context)).status).toBe(404);
    getStock.mockResolvedValue([{entity:"item",archived:true},{entity:"image",imageId:"photo",status:"ready",displayKey:"private/image.jpg"}]);
    expect((await GET(request,context)).status).toBe(404);
    expect(readPrivateImage).not.toHaveBeenCalled();
  });
  it("streams only the authorized image with a safe filename and no shared caching",async()=>{
    getStock.mockResolvedValue([{entity:"item",sku:'SKU "bad"'},{entity:"image",imageId:"photo",status:"ready",displayKey:"private/image.jpg"}]);
    readPrivateImage.mockResolvedValue({body:new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode("image bytes"));controller.close();}}),contentType:"image/jpeg"});
    const response=await GET(request,context);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("image bytes");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="SKU__bad_-photo.jpg"');
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(readPrivateImage).toHaveBeenCalledWith("private/image.jpg");
  });
});

describe("stock photo deletion", () => {
  beforeEach(() => vi.resetAllMocks());

  it("rejects unauthorized, read-only, and cross-origin requests before deletion", async () => {
    requireSession.mockResolvedValueOnce(null).mockResolvedValueOnce({role:"salesperson"}).mockResolvedValueOnce({role:"manager"});
    expect((await DELETE(request, context)).status).toBe(401);
    expect((await DELETE(request, context)).status).toBe(403);
    const crossOrigin = new Request(request.url, {method:"DELETE", headers:{origin:"https://other.example"}});
    expect((await DELETE(crossOrigin, context)).status).toBe(403);
    expect(deleteStockImage).not.toHaveBeenCalled();
  });

  it("deletes the requested photo in the authenticated manager's workspace", async () => {
    requireSession.mockResolvedValue({workspaceId:"workspace-a", role:"manager"});
    deleteStockImage.mockResolvedValue(true);
    const response = await DELETE(new Request(request.url, {method:"DELETE"}), context);
    expect(response.status).toBe(204);
    expect(deleteStockImage).toHaveBeenCalledWith("workspace-a", "item", "photo");
  });
});
