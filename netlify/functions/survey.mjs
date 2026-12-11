import {getStore} from "@netlify/blobs";
import {createHash} from "node:crypto";
import {createApiHandler} from "../lib/handler.mjs";
import publicKey from "../lib/admin-public-key.mjs";

export default async function(request,context){
  // A promoted preview must use production storage when served on the primary URL.
  // Netlify supplies site/deploy identity; callers cannot choose it via query strings.
  const production=new URL(request.url).hostname===new URL(context.site.url).hostname;
  const isolated=createHash("sha256").update(context.deploy.id).digest("hex").slice(0,16);
  const name=production?"bili-survey-responses-v2":"bili-survey-preview-"+isolated;
  return createApiHandler({publicKey,getStore:()=>getStore({name,consistency:"strong"})})(request);
}
export const config={path:"/api/*"};
