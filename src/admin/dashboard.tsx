"use client";
import { useEffect, useState } from "react";
import { PROBLEMS, IMPACTS } from "../survey-model";
import type { DashboardData, QuestionStat, ResponseRecord } from "./types";

function percent(n:number,total:number) {return total ? (n/total*100).toFixed(1)+"%" : "—";}
function localTime(value:string|null) {
  if(!value) return "暂无提交";
  return new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",dateStyle:"short",timeStyle:"short"}).format(new Date(value));
}
function priorities(raw:string) {
  try {return (JSON.parse(raw) as string[]).join("；");}catch{return raw;}
}
function StatCard({q,total,onRecords}:{q:QuestionStat;total:number;onRecords:()=>void}) {
  return <section className="stat-card" id={"stats-q"+q.number}>
    <div className="stat-heading"><span className="stat-number">Q{q.number}</span><h2>{q.title}</h2>
      <span className="stat-kind">{{single:"单选",scale:"5分量表",multi:"多选",matrix:"影响程度",text:"选填"}[q.kind]}</span>
    </div>
    {q.note && <p className="admin-hint">{q.note}</p>}
    {q.kind === "scale" && <p className="score-mean">平均分 <strong>{q.mean == null ? "—" : q.mean.toFixed(2)}</strong><span> / 5</span></p>}
    {q.options && <div className="option-stats">{q.options.map(option=>
      <div className="option-stat" key={option.label}>
        <div className="option-stat-top"><span>{q.kind === "scale" ? option.label+"分" : option.label}</span>
          <span className="stat-value"><strong>{option.count}</strong> 人<span>{percent(option.count,total)}</span></span>
        </div>
        <div className="stat-bar" aria-hidden="true"><span style={{width:(total ? option.count/total*100 : 0)+"%"}}/></div>
      </div>
    )}</div>}
    {q.kind === "matrix" && <>
      <div className="impact-legend">{IMPACTS.map(([id,label],i)=><span key={id}><i className={"impact-dot impact-"+i}/>{label}</span>)}</div>
      <div className="matrix-stats">{q.rows?.map(row=>{
        const applicable=row.counts[0]+row.counts[1]+row.counts[2];
        return <div className="matrix-stat" key={row.label}>
          <div className="matrix-stat-title"><strong>{row.label}</strong><span>严重占比 <b>{percent(row.counts[2],applicable)}</b></span></div>
          <div className="stacked-bar" aria-hidden="true">{row.counts.map((n,i)=><span key={i} className={"impact-"+i} style={{width:(total ? n/total*100 : 0)+"%"}}/>)}</div>
          <div className="matrix-stat-counts">{row.counts.map((n,i)=><span key={i}>{IMPACTS[i][1]} <b>{n}</b></span>)}<span>适用答卷 <b>{applicable}</b></span></div>
        </div>;
      })}</div>
    </>}
    {q.kind === "text" && <div className="text-stat"><strong>{q.answered||0}<span>份填写了具体经历</span></strong>
      <p>占完整答卷 {percent(q.answered||0,total)}。在答卷明细中查看原文。</p>
      <button className="admin-text-button" onClick={onRecords}>查看答卷明细</button>
    </div>}
    {q.kind !== "text" && <p className="stat-base">统计基数：{total}份完整答卷</p>}
  </section>;
}
function Record({row,index}:{row:ResponseRecord;index:number}) {
  const fields=[
    ["Q1 近30天使用",row.q1],["Q2 会员状态",row.q2],["Q3 使用频率",row.q3],
    ["Q4 主要任务",row.q4+(row.q4Other ? "："+row.q4Other : "")],
    ["Q5 进入方式",row.q5+(row.q5Other ? "："+row.q5Other : "")],
    ["Q6 入口清晰度",row.q6+" / 5"],["Q8 严重情况次数",row.q8],
    ["Q9 完成情况",row.q9],["Q10 顺畅度",row.q10+" / 5"],
    ["Q11 优先改进",priorities(row.q11)+(row.q11Other ? "；其他："+row.q11Other : "")],
    ["Q12 页面",row.q12Page],["Q12 当时想做的事",row.q12Goal],["Q12 卡在哪里",row.q12Block],
    ["其他补充",row.additional],
  ];
  const impacts=[row.q7a,row.q7b,row.q7c,row.q7d,row.q7e,row.q7f,row.q7g];
  return <details className="record">
    <summary><span className="record-seq">{index}</span><span className="record-title"><strong>{row.q4}</strong><small>{localTime(row.submittedAt)} · 编号 {row.id.slice(0,8)}</small></span><span className="record-open">查看答卷</span></summary>
    <div className="record-body"><dl className="record-answers">{fields.slice(0,6).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || <span className="muted">未填写</span>}</dd></div>)}</dl>
      <h3>Q7 各项影响程度</h3><dl className="record-answers">{PROBLEMS.map((label,i)=><div key={label}><dt>{label}</dt><dd>{impacts[i]}</dd></div>)}</dl>
      <dl className="record-answers">{fields.slice(6).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || <span className="muted">未填写</span>}</dd></div>)}</dl>
    </div>
  </details>;
}
export default function AdminDashboard({displayName}:{displayName:string}) {
  const [data,setData]=useState<DashboardData|null>(null);
  const [tab,setTab]=useState<"stats"|"records">("stats");
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState("");
  const [updated,setUpdated]=useState("");
  async function load(page=1) {
    setBusy(true);setError("");
    try {
      const response=await fetch("/api/admin/data?page="+page,{cache:"no-store"});
      if(response.status===403){
        setData(null);
        throw new Error("登录已失效，请重新登录。");
      }
      const body=await response.json() as DashboardData & {error?:string};
      if(!response.ok || typeof body.total !== "number") throw new Error(body.error || "数据暂时无法读取，请稍后刷新。");
      setData(body);setUpdated(new Date().toISOString());
    }catch(e){setError(e instanceof Error ? e.message : "网络连接不稳定，请重试。");}
    finally{setBusy(false);}
  }
  useEffect(()=>{
    void load(1);
    // Clear the one-time login marker without another trip through the CDN.
    const url=new URL(window.location.href);
    if(url.searchParams.get("login")==="check"){
      url.searchParams.delete("login");
      window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
    }
    const refreshOnReturn=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload();};
    window.addEventListener("pageshow",refreshOnReturn);
    return ()=>window.removeEventListener("pageshow",refreshOnReturn);
  },[]);
  function showRecords(){setTab("records");window.scrollTo({top:0,behavior:"smooth"});}
  return <div className="admin-shell">
    <header className="admin-header"><a href="/admin" className="admin-brand"><span>研</span>问卷数据后台</a>
      <form action="/admin" method="post">
        <span className="admin-account">{displayName}　</span>
        <button className="admin-text-button" type="submit" name="action" value="logout">退出登录</button>
      </form>
    </header>
    <main className="admin-main">
      <div className="admin-title"><div><p className="eyebrow">B站番剧与国创使用体验调查</p><h1>查看每一份真实反馈</h1>
        <p>统计成功提交的完整答卷；未提交草稿与第1题筛除记录不计入。</p></div>
        <div className="admin-actions"><button className="button secondary" disabled={busy} onClick={()=>void load(data?.page||1)}>{busy ? "读取中…" : "刷新数据"}</button>
          <a className="button primary" href="/api/admin/export">导出CSV</a></div>
      </div>
      {error && <div className="submit-error" role="alert">{error}<a href="/admin" target="_top">重新登录</a></div>}
      <div className="metric-grid">
        <section><span>完整答卷</span><strong>{data ? data.total : "—"}<small>份</small></strong><p>所有题目的统计基数</p></section>
        <section><span>今日提交</span><strong>{data ? data.today : "—"}<small>份</small></strong><p>按北京时间统计</p></section>
        <section><span>操作一次完成</span><strong>{data ? percent(data.direct,data.total) : "—"}</strong><p>{data ? data.direct+"人选择“一次就完成”" : "对应第9题"}</p></section>
        <section><span>最近提交</span><strong className="last-date">{data ? localTime(data.latest) : "—"}</strong><p>按北京时间显示</p></section>
      </div>
      <div className="admin-toolbar"><div className="admin-tabs"><button className={tab === "stats" ? "active" : ""} onClick={()=>setTab("stats")} aria-pressed={tab === "stats"}>逐题统计</button>
        <button className={tab === "records" ? "active" : ""} onClick={()=>setTab("records")} aria-pressed={tab === "records"}>答卷明细{data ? "（"+data.total+"）" : ""}</button></div>
        <span className="admin-updated">{updated ? "更新于 "+localTime(updated) : "正在读取数据"}</span>
      </div>
      {!data && !error && <div className="admin-empty" role="status">正在读取问卷数据…</div>}
      {data && tab === "stats" && <>
        <nav className="question-nav" aria-label="跳转到题目">{data.questions.map(q=><a key={q.number} href={"#stats-q"+q.number}>Q{q.number}</a>)}</nav>
        {data.total === 0 && <div className="admin-zero"><h2>还没有正式答卷</h2><p>有人完成并提交问卷后，这里的每题人数、比例和答卷明细会随刷新更新。</p></div>}
        <div className="stats-grid">{data.questions.map(q=><StatCard key={q.number} q={q} total={data.total} onRecords={showRecords}/>)}</div>
        <section className="stat-card additional-stat"><h2>其他补充</h2><p>{data.additionalCount}份答卷留下了额外建议。</p><button className="admin-text-button" onClick={showRecords}>查看答卷原文</button></section>
      </>}
      {data && tab === "records" && <section className="records-panel">
        <p className="admin-hint">按提交时间倒序排列。点开一份答卷可查看每道题的回答，导出CSV可用于后续分析。</p>
        {data.records.length ? data.records.map((row,i)=><Record row={row} index={(data.page-1)*data.pageSize+i+1} key={row.id}/>) : <div className="admin-empty">暂无已提交答卷。</div>}
        <div className="record-pagination"><button className="button secondary" disabled={busy || data.page <= 1} onClick={()=>void load(data.page-1)}>上一页</button>
          <span>第{data.page}页 / 共{Math.max(1,Math.ceil(data.total/data.pageSize))}页</span>
          <button className="button secondary" disabled={busy || data.page*data.pageSize >= data.total} onClick={()=>void load(data.page+1)}>下一页</button></div>
      </section>}
    </main>
    <footer className="admin-footer">数据仅供本项目研究分析使用，请妥善保管导出的答卷。</footer>
  </div>;
}
