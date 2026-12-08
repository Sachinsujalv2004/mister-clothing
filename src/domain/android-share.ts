export type AndroidShareGroup={files:File[];text:string;title?:string};
type AndroidShareBridge={version:string;share:(data:{files:File[];text:string;title?:string;groups?:AndroidShareGroup[]})=>Promise<string>};
declare global { interface Window { G2WAndroidShare?:AndroidShareBridge; } }
export function androidShareBridge(){return typeof window!=="undefined"?window.G2WAndroidShare:undefined;}
