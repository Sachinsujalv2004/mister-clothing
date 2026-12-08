// Keep diagnostic records serializable and exclude product names, text and URLs.
export function shareFileSummary(files:File[]){
  const totalBytes=files.reduce((sum,file)=>sum+file.size,0);
  return {fileCount:files.length,totalBytes,totalMiB:Number((totalBytes/1024/1024).toFixed(3)),files:files.map((file,index)=>({index:index+1,type:file.type,bytes:file.size,extension:file.name.split(".").pop()?.toLowerCase()}))};
}

export function shareErrorSummary(error:unknown){
  return error instanceof Error||error instanceof DOMException
    ?{name:error.name,message:error.message,stack:error.stack}
    :{name:"UnknownError",message:String(error)};
}

export function logShareEvent(event:string,details:Record<string,unknown>,level:"info"|"warn"|"error"="info"){
  console[level](`[G2W share] ${event}`,{timestamp:new Date().toISOString(),...details});
}
