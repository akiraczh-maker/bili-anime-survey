import {OPTIONS,PROBLEMS,IMPACTS} from "../../src/survey-model.ts";
import {responseRecord} from "./model.mjs";

const TITLES={q1:"过去30天的使用情况",q2:"B站会员状态",q3:"使用频率",q4:"最近一次想完成的事",q5:"进入内容的方式",q8:"严重情况出现次数",q9:"那次的完成情况"};
const DAY=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"});
export function buildDashboard(rows,rawPage=1,now=new Date()){
  const total=rows.length,pageSize=20;
  const page=Math.max(1,Math.min(Number.isInteger(rawPage)?rawPage:1,Math.max(1,Math.ceil(total/pageSize))));
  const day=DAY.format(now);let today=0,direct=0,additionalCount=0,textCount=0;
  const singles=Object.fromEntries(Object.keys(TITLES).map(key=>[key,new Map(OPTIONS[key].map(([id])=>[id,0]))]));
  const scales={q6:[0,0,0,0,0],q10:[0,0,0,0,0]},matrix=PROBLEMS.map(()=>[0,0,0,0]),multi=new Map(OPTIONS.q11.map(([id])=>[id,0]));
  for(const row of rows){
    const a=JSON.parse(row.answers_json);
    if(DAY.format(new Date(row.submitted_at))===day)today++;
    if(a.q9==="direct")direct++;
    if(a.additional.trim())additionalCount++;
    if(a.q12Page.trim()||a.q12Goal.trim()||a.q12Block.trim())textCount++;
    for(const key of Object.keys(singles))singles[key].set(a[key],(singles[key].get(a[key])||0)+1);
    for(const key of Object.keys(scales))scales[key][Number(a[key])-1]++;
    a.q7.forEach((value,i)=>{const j=IMPACTS.findIndex(([id])=>id===value);if(j>=0)matrix[i][j]++;});
    for(const id of a.q11)multi.set(id,(multi.get(id)||0)+1);
  }
  const questions=Object.entries(TITLES).map(([key,title])=>({number:Number(key.slice(1)),title,kind:"single",options:OPTIONS[key].map(([id,label])=>({label,count:singles[key].get(id)||0}))}));
  for(const [key,title,note] of [["q6","进入内容的清晰度","1 = 完全不知道从哪里进入；5 = 一眼就能找到"],["q10","整体操作顺畅度","1 = 很不顺畅；5 = 很顺畅"]]){
    questions.push({number:Number(key.slice(1)),title,note,kind:"scale",options:scales[key].map((count,i)=>({label:String(i+1),count})),mean:total?scales[key].reduce((sum,count,i)=>sum+count*(i+1),0)/total:null});
  }
  questions.push({number:7,title:"各项问题的影响程度",kind:"matrix",rows:PROBLEMS.map((label,i)=>({label,counts:matrix[i]})),note:"严重占比以适用答卷为分母；“不适用”不计入该比例。"},
    {number:11,title:"最希望优先改进的方面",kind:"multi",options:OPTIONS.q11.map(([id,label])=>({label,count:multi.get(id)||0})),note:"多选题，每人最多选2项；比例合计可能超过100%。"},
    {number:12,title:"不太顺利的具体经历",kind:"text",answered:textCount,note:"页面、当时想做的事、卡在哪里，任一项有填写即计为已填写。"});
  questions.sort((a,b)=>a.number-b.number);
  const sorted=[...rows].sort((a,b)=>b.submitted_at.localeCompare(a.submitted_at)||b.id.localeCompare(a.id));
  return {total,today,latest:sorted[0]?.submitted_at||null,direct,additionalCount,questions,records:sorted.slice((page-1)*pageSize,page*pageSize).map(responseRecord),page,pageSize};
}
