import {VERSION,sanitizeAnswers,isEligible,validatePage,optionLabel,impactLabel} from "../../src/survey-model.ts";
export class SubmissionError extends Error {
  constructor(message,status=400,errors=undefined){super(message);this.status=status;this.errors=errors;}
}
export function validateSubmission(body){
  if(!body || typeof body!=="object" || Array.isArray(body)) throw new SubmissionError("提交内容无效，请重新提交。");
  const a=sanitizeAnswers(body.answers);
  if(!a || body.version!==VERSION || typeof body.id!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id)) throw new SubmissionError("问卷格式无效，请刷新后重试。");
  if(!isEligible(a)) throw new SubmissionError("此问卷不适用于本次经历。",422);
  const errors={...validatePage(a,0),...validatePage(a,1),...validatePage(a,2)};
  if(Object.keys(errors).length) throw new SubmissionError("请检查尚未完成的题目。",422,errors);
  return {id:body.id,version:VERSION,answers:a};
}
export function responseRecord(row){
  const a=JSON.parse(row.answers_json);
  return {id:row.id,surveyVersion:row.survey_version,submittedAt:row.submitted_at,
    q1:optionLabel("q1",a.q1),q2:optionLabel("q2",a.q2),q3:optionLabel("q3",a.q3),
    q4:optionLabel("q4",a.q4),q4Other:a.q4Other,q5:optionLabel("q5",a.q5),q5Other:a.q5Other,
    q6:Number(a.q6),q7a:impactLabel(a.q7[0]),q7b:impactLabel(a.q7[1]),q7c:impactLabel(a.q7[2]),
    q7d:impactLabel(a.q7[3]),q7e:impactLabel(a.q7[4]),q7f:impactLabel(a.q7[5]),q7g:impactLabel(a.q7[6]),
    q8:optionLabel("q8",a.q8),q9:optionLabel("q9",a.q9),q10:Number(a.q10),
    q11:JSON.stringify(a.q11.map(x=>optionLabel("q11",x))),q11Other:a.q11Other,
    q12Page:a.q12Page,q12Goal:a.q12Goal,q12Block:a.q12Block,additional:a.additional};
}
export const COLUMNS=[
  ["id","答卷编号"],["submittedAt","提交时间（UTC）"],["surveyVersion","问卷版本"],
  ["q1","Q1 近30天使用情况"],["q2","Q2 会员状态"],["q3","Q3 使用频率"],
  ["q4","Q4 主要任务"],["q4Other","Q4 其他任务"],["q5","Q5 进入方式"],["q5Other","Q5 其他进入方式"],
  ["q6","Q6 入口清晰度"],["q7a","Q7-1 入口难找"],["q7b","Q7-2 内容不符"],["q7c","Q7-3 筛选条件"],
  ["q7d","Q7-4 决策信息"],["q7e","Q7-5 浏览位置"],["q7f","Q7-6 重设条件"],["q7g","Q7-7 观看权限"],
  ["q8","Q8 严重情况次数"],["q9","Q9 完成情况"],["q10","Q10 顺畅度"],
  ["q11","Q11 优先改进"],["q11Other","Q11 其他改进"],["q12Page","Q12 页面"],
  ["q12Goal","Q12 想做的事"],["q12Block","Q12 卡在哪里"],["additional","其他补充"],
];
function cell(value){let s=String(value??"");if(/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function* exportCSV(records){
  yield "\uFEFF"+COLUMNS.map(([,label])=>cell(label)).join(",")+"\r\n";
  for(const row of records)yield COLUMNS.map(([key])=>cell(key==="q11"?JSON.parse(row.q11).join("；"):row[key])).join(",")+"\r\n";
}
