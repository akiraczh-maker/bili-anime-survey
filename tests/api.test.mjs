import test from "node:test";
import assert from "node:assert/strict";
import {createPrivateKey,createPublicKey} from "node:crypto";
import {createApiHandler,createAdminHandler} from "../netlify/lib/handler.mjs";
import {submitResponse} from "../src/submit-response.ts";

const origin="https://test-survey.netlify.app",password=Buffer.alloc(32,7).toString("base64url");
const testKey=createPrivateKey({key:Buffer.concat([Buffer.from("302e020100300506032b657004220420","hex"),Buffer.from(password,"base64url")]),format:"der",type:"pkcs8"});
const publicKey=createPublicKey(testKey).export({format:"der",type:"spki"}).toString("base64");
const a={q1:"played",q2:"never",q3:"weekly1",q4:"explore",q4Other:"",q5:"home",q5Other:"",q6:"3",q7:Array(7).fill("none"),q8:"0",q9:"direct",q10:"4",q11:["filter"],q11Other:"",q12Page:"索引页",q12Goal:"找番",q12Block:"",additional:'=SUM(1,2)\n中文 & + = "补充"'};
const first={version:"bili-anime-v2",id:"24b7ce33-54a2-412f-bdce-14ba94533131",answers:a};
const second={...first,id:"34b7ce33-54a2-412f-bdce-14ba94533131",answers:{...a,q7:["severe","na","none","mild","none","none","none"],q8:"2-3",q6:"5",q9:"extra",q10:"2",q11:["explore","resume"],q12Page:"",q12Goal:"",additional:""}};
function fixture(){
  const objects=new Map();
  const store={
    async setJSON(key,value,options){assert.equal(options.onlyIfNew,true);if(objects.has(key))return {modified:false};objects.set(key,structuredClone(value));return {modified:true,etag:"test-etag"};},
    async get(key,options){assert.equal(options.type,"json");assert.equal(options.consistency,"strong");return structuredClone(objects.get(key)??null);},
    async *list(options){assert.equal(options.prefix,"responses/");assert.equal(options.paginate,true);for(const key of objects.keys())yield {blobs:[{key}]};},
  };
  return {objects,store,api:createApiHandler({publicKey,getStore:()=>store,now:()=>new Date("2026-12-11T08:00:00Z")})};
}
const request=(path,init={})=>new Request(origin+path,init);
const adminPage=createAdminHandler({publicKey,html:"<html>private dashboard</html>"});
const postForm=(fields,source=origin)=>adminPage(request("/admin",{
  method:"POST",headers:{Origin:source},body:new URLSearchParams(fields),
}));
const login=(value=password)=>postForm({username:"admin",password:value});
const auth={Cookie:(await login()).headers.get("set-cookie").split(";")[0]};
const submission=payload=>request("/api/responses",{method:"POST",headers:{Origin:origin},body:new URLSearchParams({payload:JSON.stringify(payload)})});

test("real frontend submit helper passes through validation and receives persisted acknowledgement",async()=>{
  const {api,objects}=fixture();
  await submitResponse("/api/responses",first,{fetchImpl:async(path,init)=>api(request(path,init))});
  assert.equal(objects.size,1);assert.equal(objects.get("responses/"+first.id).id,first.id);
  assert.equal(JSON.parse(objects.get("responses/"+first.id).answers_json).additional,a.additional);
});
test("concurrent retries never duplicate or overwrite an existing response",async()=>{
  const {api,objects}=fixture();
  const results=await Promise.all(Array.from({length:20},()=>api(submission(first))));
  assert.ok(results.every(r=>r.status===201));assert.equal(objects.size,1);
  await api(submission({...first,answers:{...a,additional:"modified retry"}}));
  assert.equal(JSON.parse(objects.get("responses/"+first.id).answers_json).additional,a.additional);
});
test("single, scale, multi-select and matrix statistics cover all twelve questions",async()=>{
  const {api}=fixture();await api(submission(first));await api(submission(second));
  const data=await (await api(request("/api/admin/data",{headers:auth}))).json();
  assert.equal(data.total,2);assert.equal(data.direct,1);assert.equal(data.records.length,2);
  assert.deepEqual(data.questions.map(q=>q.number),Array.from({length:12},(_,i)=>i+1));
  for(const q of data.questions)if(["single","scale"].includes(q.kind))assert.equal(q.options.reduce((n,o)=>n+o.count,0),2);
  const matrix=data.questions.find(q=>q.number===7);for(const row of matrix.rows)assert.equal(row.counts.reduce((a,b)=>a+b),2);
  assert.deepEqual(matrix.rows[0].counts,[1,0,1,0]);assert.deepEqual(matrix.rows[1].counts,[1,0,0,1]);
  assert.equal(data.questions.find(q=>q.number===6).mean,4);
  assert.equal(data.questions.find(q=>q.number===11).options.reduce((n,o)=>n+o.count,0),3);
  assert.equal(data.questions.find(q=>q.number===12).answered,1);
});
test("new handler instances can read the same persisted response objects",async()=>{
  const {api,store}=fixture();await api(submission(first));
  const reopened=createApiHandler({publicKey,getStore:()=>store});
  assert.equal((await (await reopened(request("/api/admin/data",{headers:auth}))).json()).total,1);
});
test("anonymous callers and incorrect passwords cannot read any statistics or CSV",async()=>{
  const {api}=fixture();
  for(const path of ["/api/admin/data","/api/admin/export"]){assert.equal((await api(request(path))).status,403);assert.equal((await api(request(path,{headers:{Authorization:"Basic "+Buffer.from("admin:wrong").toString("base64")}}))).status,403);}
  const admin=createAdminHandler({publicKey,html:"<html>private shell</html>"});
  const anonymous=await admin(request("/admin"));assert.equal(anonymous.status,200);
  assert.equal(anonymous.headers.has("www-authenticate"),false);
  const body=await anonymous.text();
  assert.match(body,/<form method="post" action="\/admin">/);
  assert.match(body,/type="password"/);assert.doesNotMatch(body,/private shell/);
  assert.equal((await createAdminHandler({html:"no password"})(request("/admin"))).status,503);
});
test("form login accepts a pasted password line and verifies that the browser accepted the cookie",async()=>{
  const {api}=fixture();
  const page=await login("  密码： "+password+"\r\n");assert.equal(page.status,303);
  assert.equal(page.headers.get("location"),"/admin?login=check");
  const setCookie=page.headers.get("set-cookie");assert.match(setCookie,/HttpOnly/);assert.match(setCookie,/Secure/);
  const cookie=setCookie.split(";")[0];assert.equal((await api(request("/api/admin/data",{headers:{Cookie:cookie}}))).status,200);
  const check=await adminPage(request(page.headers.get("location"),{headers:{Cookie:cookie}}));
  assert.equal(check.status,200);assert.equal(check.headers.has("location"),false);
  assert.match(await check.text(),/private dashboard/);
  assert.match(await (await adminPage(request("/admin/",{headers:{Cookie:cookie}}))).text(),/private dashboard/);
  assert.match(await (await adminPage(request("/admin?login=check"))).text(),/Cookie/);
  assert.equal((await api(request("/api/admin/data",{headers:{Cookie:"survey_admin=9999999999.forged"}}))).status,403);
});
test("an authenticated login check never redirects again, even if the edge keeps the query on refresh",async()=>{
  for(const path of ["/admin?login=check","/admin/?login=check","/admin?login=check&login=check","/admin"]){
    const page=await adminPage(request(path,{headers:auth}));
    assert.equal(page.status,200);assert.equal(page.headers.has("location"),false);
    assert.match(page.headers.get("cache-control"),/no-store/);
    assert.match(await page.text(),/private dashboard/);
    const denied=await adminPage(request(path,{headers:{Cookie:"survey_admin=invalid"}}));
    assert.equal(denied.headers.has("location"),false);
    assert.doesNotMatch(await denied.text(),/private dashboard/);
  }
});
test("bad form input stays on the login page, without a browser challenge, session or echoed credentials",async()=>{
  for(const r of [await login("short"),await login(publicKey),await login(Buffer.alloc(32,8).toString("base64url")),
    await postForm({username:"another",password}),await postForm({username:"admin",password},"https://foreign.example")]){
    assert.ok([400,403].includes(r.status));assert.equal(r.headers.has("www-authenticate"),false);
    assert.equal(r.headers.has("set-cookie"),false);
    const body=await r.text();assert.match(body,/role="alert"/);assert.ok(!body.includes(password));
  }
});
test("logout clears the session and cached Basic credentials cannot silently reopen the dashboard",async()=>{
  const out=await postForm({action:"logout"});assert.equal(out.status,303);
  assert.match(out.headers.get("set-cookie"),/Max-Age=0/);
  const old={Authorization:"Basic "+Buffer.from("admin:"+password).toString("base64")};
  assert.match(await (await adminPage(request("/admin",{headers:old}))).text(),/登录后台/);
  assert.equal((await fixture().api(request("/api/admin/data",{headers:old}))).status,403);
});
test("CSV preserves Chinese and line breaks and neutralizes spreadsheet formulas",async()=>{
  const {api}=fixture();await api(submission(first));const r=await api(request("/api/admin/export",{headers:auth}));assert.equal(r.status,200);
  const bytes=Buffer.from(await r.arrayBuffer());assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);
  const text=bytes.toString("utf8");assert.match(text,/答卷编号/);assert.match(text,/'=SUM\(1,2\)/);assert.match(text,/中文 & \+ = ""补充""/);
});
test("signed sessions reject payload tampering and replay on another hostname",async()=>{
  const {api}=fixture(),cookie=auth.Cookie;
  const tampered=cookie.replace(/survey_admin=(\d+)/,(_,n)=>"survey_admin="+(Number(n)+100));
  assert.equal((await api(request("/api/admin/data",{headers:{Cookie:tampered}}))).status,403);
  assert.equal((await api(new Request("https://another.netlify.app/api/admin/data",{headers:{Cookie:cookie}}))).status,403);
});
test("invalid, ineligible, oversized and foreign-origin submissions do not create response objects",async()=>{
  const {api,objects}=fixture();
  assert.equal((await api(submission({...first,answers:{...a,q6:""}}))).status,422);
  assert.equal((await api(submission({...first,answers:{...a,q1:"no"}}))).status,422);
  assert.equal((await api(request("/api/responses",{method:"POST",headers:{Origin:"https://foreign.example"},body:new URLSearchParams({payload:JSON.stringify(first)})}))).status,403);
  assert.equal((await api(request("/api/responses",{method:"POST",headers:{"Content-Type":"application/json"},body:" ".repeat(100001)}))).status,413);
  assert.equal(objects.size,0);
});
test("storage failure never produces a false success receipt",async()=>{
  const api=createApiHandler({publicKey,getStore:()=>({setJSON:async()=>{throw new Error("storage unavailable")}}),logger:{error(){}}});
  const r=await api(submission(first));assert.equal(r.status,503);assert.equal((await r.json()).ok,undefined);
});
