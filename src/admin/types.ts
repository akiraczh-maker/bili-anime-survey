export type ResponseRecord={
  id:string;surveyVersion:string;submittedAt:string;
  q1:string;q2:string;q3:string;q4:string;q4Other:string;q5:string;q5Other:string;
  q6:number;q7a:string;q7b:string;q7c:string;q7d:string;q7e:string;q7f:string;q7g:string;
  q8:string;q9:string;q10:number;q11:string;q11Other:string;
  q12Page:string;q12Goal:string;q12Block:string;additional:string;
};
export type CountOption={label:string;count:number};
export type MatrixStat={label:string;counts:number[]};
export type QuestionStat={number:number;title:string;kind:"single"|"scale"|"multi"|"matrix"|"text";options?:CountOption[];mean?:number|null;rows?:MatrixStat[];answered?:number;note?:string};
export type DashboardData={total:number;today:number;latest:string|null;direct:number;additionalCount:number;questions:QuestionStat[];records:ResponseRecord[];page:number;pageSize:number};
