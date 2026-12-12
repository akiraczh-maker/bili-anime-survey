import {createPrivateKey,createPublicKey,randomBytes,sign,verify,timingSafeEqual} from "node:crypto";
import {SubmissionError,validateSubmission,responseRecord,exportCSV} from "./model.mjs";
import {buildDashboard} from "./stats.mjs";
import {loginPage} from "./admin-login.mjs";

const PRIVATE={"Cache-Control":"private, no-store","Vary":"Authorization, Cookie","X-Content-Type-Options":"nosniff"};
function privateKeyFor(username,credential,publicKey){
  if(username!=="admin"||!/^[A-Za-z0-9_-]{43}$/.test(credential))return null;
  const seed=Buffer.from(credential,"base64url");
  if(seed.length!==32||seed.toString("base64url")!==credential)return null;
  const key=createPrivateKey({key:Buffer.concat([Buffer.from("302e020100300506032b657004220420","hex"),seed]),format:"der",type:"pkcs8"});
  const derived=createPublicKey(key).export({format:"der",type:"spki"}),expected=Buffer.from(publicKey,"base64");
  return derived.length===expected.length&&timingSafeEqual(derived,expected)?key:null;
}
const sessionMessage=(request,payload)=>Buffer.from("bili-survey-admin:"+new URL(request.url).hostname+":"+payload);
export function isAdmin(request,publicKey){
  if(!publicKey)return false;
  const token=(request.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("survey_admin="))?.slice(13);
  if(!token||token.length>256)return false;
  const parts=token.split(".");
  if(parts.length!==3)return false;
  const [expires,nonce,signature]=parts;
  if(!/^\d+$/.test(expires)||Number(expires)<=Math.floor(Date.now()/1000)||!/^[A-Za-z0-9_-]{16}$/.test(nonce||"")||!/^[A-Za-z0-9_-]{86}$/.test(signature||""))return false;
  try{return verify(null,sessionMessage(request,expires+"."+nonce),createPublicKey({key:Buffer.from(publicKey,"base64"),format:"der",type:"spki"}),Buffer.from(signature,"base64url"));}catch{return false;}
}
export function createAdminHandler({publicKey,html}){
  const headers={
    ...PRIVATE,"Content-Type":"text/html; charset=utf-8","X-Robots-Tag":"noindex, nofollow",
    "Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
    "Referrer-Policy":"same-origin","X-Frame-Options":"DENY",
  };
  return async request=>{
    if(!publicKey)return Response.json({error:"后台尚未配置，请联系问卷发起人。"},{status:503,headers:PRIVATE});
    const url=new URL(request.url);
    const page=(body,status=200)=>new Response(request.method==="HEAD"?null:body,{status,headers});
    if(request.method==="GET"||request.method==="HEAD"){
      const check=url.searchParams.get("login")==="check";
      if(!isAdmin(request,publicKey))return page(loginPage(check?"cookies":undefined));
      // A redirect to /admin can retain ?login=check at the edge and loop.
      // The cookie is already verified. End the navigation with the dashboard.
      return page(html);
    }
    if(request.method!=="POST")return new Response(null,{status:405,headers:{...PRIVATE,Allow:"GET, HEAD, POST"}});
    // HTML form submissions are same-origin. Never fall back to cached HTTP credentials.
    if(request.headers.get("origin")!==url.origin)return page(loginPage("origin"),403);
    const type=(request.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
    if(type!=="application/x-www-form-urlencoded")return page(loginPage("malformed"),415);
    if(Number(request.headers.get("content-length")||0)>4096)return page(loginPage("malformed"),413);
    const body=await request.text();
    if(Buffer.byteLength(body)>4096)return page(loginPage("malformed"),413);
    const fields=new URLSearchParams(body);
    const secure=url.protocol==="https:"?"; Secure":"";
    const redirect=(location,token,maxAge)=>new Response(null,{status:303,headers:{
      ...PRIVATE,Location:location,
      "Set-Cookie":`survey_admin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`,
    }});
    if(fields.get("action")==="logout")return redirect("/admin","",0);
    const username=(fields.get("username")||"").trim();
    const credential=(fields.get("password")||"").trim().replace(/^密码\s*[：:]\s*/u,"");
    if(credential.length!==43)return page(loginPage("incomplete"),400);
    const privateKey=privateKeyFor(username,credential,publicKey);
    if(!privateKey)return page(loginPage("invalid"),403);
    const payload=String(Math.floor(Date.now()/1000)+28800)+"."+randomBytes(12).toString("base64url");
    const token=payload+"."+sign(null,sessionMessage(request,payload),privateKey).toString("base64url");
    return redirect("/admin?login=check",token,28800);
  };
}
export async function loadRows(store){
  const rows=[];
  // Each submitted answer is immutable; no shared counters or read-modify-write updates.
  for await(const page of store.list({prefix:"responses/",paginate:true})){
    for(let i=0;i<page.blobs.length;i+=8){
      const batch=await Promise.all(page.blobs.slice(i,i+8).map(x=>store.get(x.key,{type:"json",consistency:"strong"})));
      for(const row of batch)if(row)rows.push(row);
    }
  }
  return rows;
}
export function createApiHandler({getStore,publicKey,now=()=>new Date(),logger=console}){
  const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers}});
  return async request=>{
    const url=new URL(request.url),path=url.pathname;
    try{
      if(path==="/api/health"&&["GET","HEAD"].includes(request.method))return json({ok:true,service:"bili-survey",version:"netlify-v1"});
      if(path==="/api/responses"){
        const origin=request.headers.get("origin");
        if(origin&&origin!==url.origin)return json({error:"不接受此来源的提交。"},403);
        if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{"Cache-Control":"no-store",...(origin?{"Access-Control-Allow-Origin":origin,"Vary":"Origin"}:{}),"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});
        if(request.method!=="POST")return json({error:"请使用问卷页面提交。"},405,{Allow:"POST, OPTIONS"});
        const type=(request.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
        if(!["application/json","application/x-www-form-urlencoded"].includes(type))return json({error:"请使用问卷页面提交。"},415);
        if(Number(request.headers.get("content-length")||0)>100000)return json({error:"填写内容过长。"},413);
        const raw=await request.text();
        if(Buffer.byteLength(raw,"utf8")>100000)return json({error:"填写内容过长。"},413);
        let body;
        try{const text=type==="application/json"?raw:new URLSearchParams(raw).get("payload");if(!text)throw new Error();if(text.length>24000)throw new SubmissionError("填写内容过长。",413);body=JSON.parse(text);}
        catch(error){if(error instanceof SubmissionError)throw error;throw new SubmissionError("提交内容无效，请重新提交。");}
        const s=validateSubmission(body),store=getStore();
        const row={id:s.id,survey_version:s.version,submitted_at:now().toISOString(),answers_json:JSON.stringify(s.answers)};
        await store.setJSON("responses/"+s.id,row,{onlyIfNew:true});
        return json({ok:true,id:s.id},201);
      }
      if(path.startsWith("/api/admin/")){
        if(!isAdmin(request,publicKey))return json({error:"请使用问卷管理员账号登录。"},403,PRIVATE);
        if(!["GET","HEAD"].includes(request.method))return json({error:"不支持此操作。"},405,{...PRIVATE,Allow:"GET, HEAD"});
        if(!["/api/admin/data","/api/admin/export"].includes(path))return json({error:"页面不存在。"},404,PRIVATE);
        const rows=await loadRows(getStore());
        if(path==="/api/admin/data")return json(buildDashboard(rows,Number(url.searchParams.get("page")||1),now()),200,PRIVATE);
        const sorted=[...rows].sort((a,b)=>b.submitted_at.localeCompare(a.submitted_at)||b.id.localeCompare(a.id));
        const csv=[...exportCSV(sorted.map(responseRecord))].join("");
        return new Response(request.method==="HEAD"?null:csv,{headers:{...PRIVATE,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="bili-survey.csv"'}});
      }
      return json({error:"页面不存在。"},404);
    }catch(error){
      if(error instanceof SubmissionError)return json({error:error.message,...(error.errors?{errors:error.errors}:{})},error.status);
      logger.error("Survey operation failed",{name:error instanceof Error?error.name:"unknown"});
      return json({error:"暂时没有提交成功，您的填写仍保留在本页，请稍后重试。"},503);
    }
  };
}
