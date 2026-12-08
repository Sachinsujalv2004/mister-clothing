export function requireSameOrigin(request:Request):void {
  const origin=request.headers.get("origin");
  if(!origin) return;
  if(origin!==new URL(request.url).origin) throw new Error("Invalid request origin");
}
