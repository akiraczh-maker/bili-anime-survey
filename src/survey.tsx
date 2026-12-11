"use client";

import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import { OPTIONS, IMPACTS, PROBLEMS, VERSION, emptyAnswers, sanitizeAnswers,
  validatePage, isEligible, hasSevere, type Answers, type Errors } from "./survey-model";
import { submitResponse } from "./submit-response";

const PARTS = ["基本情况", "最近一次的经历", "整体评价与建议"];
const DRAFT = "bili-survey-v2-draft";
type SimpleKey = Exclude<keyof Answers, "q7" | "q11">;

function TvIcon() {
  return <svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="7" y="13" width="26" height="21" rx="5"/><path d="m14 6 6 7 7-7M15 21v4m10-4v4"/></svg>;
}
function CheckIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>;
}
function ClockIcon() {
  return <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/></svg>;
}
function Question({ id, number, title, children, optional=false, type="单选", hint, error }:{
  id:string; number:number; title:string; children:ReactNode; optional?:boolean;
  type?:string; hint?:ReactNode; error?:string;
}) {
  return <fieldset className={"question" + (error ? " has-error" : "")} id={id}>
    <legend><span className="question-number">{number < 10 ? "0" + number : number}</span>
      <span>{title}<span className="question-kind">{optional ? "选填" : type}</span></span>
    </legend>
    {hint && <p className="question-hint">{hint}</p>}
    <div className="question-body">{children}</div>
    {error && <p className="field-error" role="alert">{error}</p>}
  </fieldset>;
}
function Choices({ name, options, value, onChange, disabled=false }:{
  name:string; options:readonly (readonly [string,string])[]; value:string;
  onChange:(value:string)=>void; disabled?:boolean;
}) {
  return <div className="choices">{options.map(([id,label]) =>
    <label className={"choice" + (value === id ? " selected" : "")} key={id}>
      <input type="radio" name={name} value={id} checked={value === id}
        onChange={() => onChange(id)} disabled={disabled}/>
      <span className="radio-mark" aria-hidden="true"/><span>{label}</span>
    </label>
  )}</div>;
}
function Scale({ name, value, onChange, low, high }:{
  name:string; value:string; onChange:(v:string)=>void; low:string; high:string;
}) {
  return <div className="scale" aria-describedby={name + "-endpoints"}>
    <div className="scale-values">{["1","2","3","4","5"].map(v =>
      <label key={v} className={"scale-value" + (value === v ? " selected" : "")}>
        <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)}/>
        <span>{v}</span>
      </label>
    )}</div>
    <div className="scale-endpoints" id={name + "-endpoints"}><span>1 = {low}</span><span>5 = {high}</span></div>
  </div>;
}
function OtherField({name,label,value,error,onChange}:{
  name:string;label:string;value:string;error?:string;onChange:(value:string)=>void;
}) {
  return <div className="other-field"><label htmlFor={name}>{label}</label>
    <input id={name} type="text" maxLength={300} value={value}
      onChange={e => onChange(e.target.value)} placeholder="请简单说明" aria-invalid={!!error}/>
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>;
}

export default function Survey({endpoint = "/api/responses",homeHref = "/"}:{endpoint?:string;homeHref?:string} = {}) {
  const [answers,setAnswers] = useState<Answers>(emptyAnswers);
  const [page,setPage] = useState(0);
  const [furthest,setFurthest] = useState(0);
  const [errors,setErrors] = useState<Errors>({});
  const [screen,setScreen] = useState<"form"|"complete"|"screenout">("form");
  const [hydrated,setHydrated] = useState(false);
  const [draftSaved,setDraftSaved] = useState(false);
  const [restored,setRestored] = useState(false);
  const [busy,setBusy] = useState(false);
  const [submitError,setSubmitError] = useState("");
  const [selectionNotice,setSelectionNotice] = useState("");
  const responseId = useRef("");
  const heading = useRef<HTMLHeadingElement>(null);
  const excluded = answers.q1 === "no" || answers.q1 === "unknown";

  useEffect(() => {
    responseId.current = crypto.randomUUID();
    try {
      const raw = JSON.parse(localStorage.getItem(DRAFT) || "null");
      const restoredAnswers = raw?.version === VERSION ? sanitizeAnswers(raw.answers) : null;
      const hasResponse = restoredAnswers && Object.values(restoredAnswers).some(v => Array.isArray(v) ? v.some(Boolean) : Boolean(v));
      if (restoredAnswers && hasResponse && Date.now() - raw.updated < 7 * 86400000) {
        const p = Number.isInteger(raw.page) ? Math.min(2,Math.max(0,raw.page)) : 0;
        setAnswers(restoredAnswers); setPage(isEligible(restoredAnswers) ? p : 0);
        setFurthest(p); setRestored(true);
        if (typeof raw.id === "string" && /^[0-9a-f-]{36}$/i.test(raw.id)) responseId.current = raw.id;
      }
    } catch {}
    setHydrated(true);
  },[]);
  useEffect(() => {
    if (!hydrated || screen !== "form") return;
    try {
      localStorage.setItem(DRAFT,JSON.stringify({version:VERSION,id:responseId.current,answers,page,updated:Date.now()}));
      setDraftSaved(true);
    } catch { setDraftSaved(false); }
  },[answers,page,hydrated,screen]);

  function clearError(key:string) {
    setErrors(prev => { const e={...prev}; delete e[key]; return e; });
    setSubmitError("");
  }
  function setField(key:SimpleKey,value:string) {
    setAnswers(a => ({...a,[key]:value})); clearError(key);
  }
  function setImpact(index:number,value:string) {
    setAnswers(a => {
      const q7=[...a.q7]; q7[index]=value;
      const severe=q7.includes("severe");
      return {...a,q7,q8:!severe ? "0" : (a.q8 === "0" ? "" : a.q8)};
    });
    clearError("q7_" + index); clearError("q8");
  }
  function togglePriority(value:string) {
    setSelectionNotice(""); clearError("q11");
    setAnswers(a => {
      if (a.q11.includes(value)) return {...a,q11:a.q11.filter(v => v !== value)};
      if (value === "none") return {...a,q11:["none"]};
      const selected=a.q11.filter(v => v !== "none");
      if (selected.length >= 2) return a;
      return {...a,q11:[...selected,value]};
    });
    if (value !== "none" && !answers.q11.includes(value) &&
        answers.q11.filter(v => v !== "none").length >= 2) setSelectionNotice("最多选择2项；请先取消一项再选择。");
  }
  function focusError(e:Errors) {
    setErrors(e);
    requestAnimationFrame(() => {
      const node=document.getElementById(Object.keys(e)[0]);
      node?.scrollIntoView({behavior:"smooth",block:"center"});
      node?.querySelector<HTMLInputElement>("input,textarea")?.focus({preventScroll:true});
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) node.focus({preventScroll:true});
    });
  }
  function goTo(p:number) {
    if (busy) return;
    if (p > page) {
      for (let n=page;n<p;n++) {
        const e=validatePage(answers,n);
        if (Object.keys(e).length) { if(n !== page) setPage(n); focusError(e); return; }
      }
    }
    setPage(p); setFurthest(n => Math.max(n,p)); setErrors({}); setSubmitError(""); setRestored(false);
    requestAnimationFrame(() => {
      heading.current?.focus({preventScroll:true});
      document.getElementById("survey-top")?.scrollIntoView({behavior:"smooth",block:"start"});
    });
  }
  async function next(event:FormEvent) {
    event.preventDefault();
    const e=validatePage(answers,page);
    if(Object.keys(e).length) { focusError(e); return; }
    if(page === 0 && excluded) {
      setScreen("screenout"); setRestored(false); try {localStorage.removeItem(DRAFT);} catch {}
      window.scrollTo({top:0,behavior:"smooth"}); return;
    }
    if(page < 2) { goTo(page+1); return; }
    for(let n=0;n<3;n++) {
      const e=validatePage(answers,n);
      if(Object.keys(e).length) { setPage(n); focusError(e); return; }
    }
    if(busy) return;
    setBusy(true); setSubmitError("");
    try {
      await submitResponse(endpoint,{version:VERSION,id:responseId.current,answers});
      try {localStorage.removeItem(DRAFT);} catch {}
      setScreen("complete"); window.scrollTo({top:0,behavior:"smooth"});
    } catch(error) {
      setSubmitError(error instanceof Error ? error.message : "网络连接不稳定，请稍后重试；您填写的内容仍在。");
    } finally {setBusy(false);}
  }

  return <div className="site">
    <header className="site-header"><a className="brand" href={homeHref} aria-label="番剧体验调研首页">
      <span className="brand-icon"><TvIcon/></span><span>番剧体验调研</span>
    </a><span className="header-note">个人设计项目</span></header>

    {screen !== "form" ? <main className="ending">
      <div className={"ending-icon " + (screen === "complete" ? "success" : "")}>
        {screen === "complete" ? <CheckIcon/> : <TvIcon/>}
      </div>
      <p className="eyebrow">{screen === "complete" ? "问卷已提交" : "本次填写已结束"}</p>
      <h1>感谢您的参与！</h1>
      <p>{screen === "complete" ? "您的回答已保存，将仅用于本次研究与作品展示。" :
        "这份问卷面向过去30天在手机B站打开过番剧或国创内容的用户。"}</p>
      <p className="muted">{screen === "complete" ? "谢谢您分享真实的看番体验。您可以关闭此页面。" : "感谢您的时间与支持。您可以关闭此页面。"}
      </p>
      {screen === "screenout" && <button className="button secondary" onClick={() => {setScreen("form");setPage(0);}}>返回修改第1题</button>}
    </main> : <>
      <div className="survey-layout" id="survey-top">
        <aside className="progress-panel" aria-label="填写进度">
          <div className="progress-summary"><span>填写进度</span><strong>{page+1}<span> / 3</span></strong></div>
          <nav className="steps">{PARTS.map((part,i) =>
            <button key={part} type="button" className={"step" + (i === page ? " current" : "") + (i < page ? " completed" : "")}
              onClick={() => goTo(i)} disabled={i > furthest || busy} aria-current={i === page ? "step" : undefined}>
              <span className="step-index">{i < page ? <CheckIcon/> : i+1}</span>
              <span><strong>{part}</strong><small>{["了解您的使用情况","回想一次真实经历","分享您的改进建议"][i]}</small></span>
            </button>
          )}</nav>
          <div className="aside-note"><ClockIcon/><span>约需4分钟<br/><small>匿名填写，请按真实情况作答</small></span></div>
        </aside>

        <main className="survey-main">
          <div className="page-heading">
            <p className="eyebrow">B站番剧与国创使用体验调查</p>
            <h1 ref={heading} tabIndex={-1}>{PARTS[page]}</h1>
            <p className="page-description">{[
              "先了解一下您最近使用番剧与国创的情况。",
              "请回想最近一次打开B站看番剧或国创的经历。",
              "最后，聊聊您希望优先改善的地方。",
            ][page]}</p>
          </div>
          {restored && <p className="restored" role="status">已恢复您上次未完成的填写，可以继续作答。</p>}

          <form onSubmit={next} noValidate>
            {page === 0 && <div className="part-content" key="part1">
              <section className="welcome">
                <div className="welcome-title"><span className="welcome-mark">Hi!</span><h2>您好，欢迎分享您的看番体验</h2></div>
                <p>这是一份关于B站番剧与国创使用体验的小问卷，用于个人设计项目的研究与作品集展示，约需4分钟。</p>
                <p>问卷匿名收集，不询问姓名、手机号等任何身份信息；作答数据仅用于本人分析与作品展示，不公开原始回答，也不用于商业用途。您可以在任何时候中止填写，无需说明理由。</p>
                <p>未满18岁请在监护人知情的情况下填写。没有标准答案，请按真实情况作答——您觉得难用的地方，恰恰是最有价值的信息。</p>
                <div className="definition"><strong>作答说明</strong><p>单选每题只选一项；多选题最多选2项。<br/>“番剧 / 国创”指日本番剧与国产动画正片，不含动画区的杂谈、MAD等二创内容。</p></div>
              </section>
              <Question id="q1" number={1} title="过去30天，您是否在手机B站上打开过番剧或国创相关内容（包括只浏览列表、未播放）？" error={errors.q1}>
                <Choices name="q1" options={OPTIONS.q1} value={answers.q1} onChange={v => setField("q1",v)}/>
              </Question>
              {excluded ? <div className="screenout-note" role="status">感谢您的参与！根据您的选择，本次问卷到此结束。点击下方“结束填写”即可。</div> : <>
                <Question id="q2" number={2} title="您目前的B站会员状态是？" error={errors.q2}>
                  <Choices name="q2" options={OPTIONS.q2} value={answers.q2} onChange={v => setField("q2",v)}/>
                </Question>
                <Question id="q3" number={3} title="过去30天，您打开番剧或国创内容的频率大约是？" error={errors.q3}>
                  <Choices name="q3" options={OPTIONS.q3} value={answers.q3} onChange={v => setField("q3",v)}/>
                </Question>
              </>}
            </div>}

            {page === 1 && <div className="part-content" key="part2">
              <div className="memory-note"><span className="small-icon"><ClockIcon/></span><p>接下来的问题都围绕<strong>同一次经历</strong>：最近一次打开B站看番剧或国创，大概是什么时候？当时想做什么？过程顺不顺利？</p></div>
              <Question id="q4" number={4} title="那次打开B站时，您最想做的事是？" error={errors.q4}>
                <Choices name="q4" options={OPTIONS.q4} value={answers.q4} onChange={v => setField("q4",v)}/>
                {answers.q4 === "other" && <OtherField name="q4Other" label="请说明当时想做的事" value={answers.q4Other} error={errors.q4Other} onChange={v => setField("q4Other",v)}/>}
              </Question>
              <Question id="q5" number={5} title="那次您是从哪里进入番剧或国创内容的？" error={errors.q5}>
                <Choices name="q5" options={OPTIONS.q5} value={answers.q5} onChange={v => setField("q5",v)}/>
                {answers.q5 === "other" && <OtherField name="q5Other" label="请说明进入方式" value={answers.q5Other} error={errors.q5Other} onChange={v => setField("q5Other",v)}/>}
              </Question>
              <Question id="q6" number={6} title="那次进入想看的内容，过程有多清晰？" error={errors.q6}>
                <Scale name="q6" value={answers.q6} onChange={v => setField("q6",v)} low="完全不知道从哪里进入" high="一眼就能找到"/>
              </Question>
              <Question id="q7" number={7} title="那次过程中，以下情况对您的影响有多大？" type="每行单选"
                hint="每行只选一项。如果与您那次的经历无关，请选“不适用”。">
                <div className="matrix">{PROBLEMS.map((text,i) =>
                  <fieldset id={"q7_" + i} key={text} className={"matrix-row" + (errors["q7_" + i] ? " has-error" : "")}>
                    <legend><span className="matrix-number">{i+1}</span>{text}</legend>
                    <div className="matrix-options">{IMPACTS.map(([id,label]) =>
                      <label key={id} className={"impact-choice" + (answers.q7[i] === id ? " selected" : "")}>
                        <input type="radio" name={"q7_" + i} value={id} checked={answers.q7[i] === id} onChange={() => setImpact(i,id)}/>
                        <span className="radio-mark" aria-hidden="true"/><span>{label}</span>
                      </label>
                    )}</div>
                    {errors["q7_" + i] && <p className="field-error" role="alert">{errors["q7_" + i]}</p>}
                  </fieldset>
                )}</div>
              </Question>
              <Question id="q8" number={8} title="过去30天，第7题中您标为“严重”的情况大约出现过几次？"
                hint={!hasSevere(answers) && answers.q7.every(Boolean) ? "第7题没有标“严重”，已为您选择“0次”。" : "若第7题没有标“严重”，请选择“0次”。"} error={errors.q8}>
                <Choices name="q8" options={OPTIONS.q8} value={answers.q8} onChange={v => setField("q8",v)}
                  disabled={!hasSevere(answers) && answers.q7.every(Boolean)}/>
              </Question>
              <Question id="q9" number={9} title="那次您最后完成了吗？" error={errors.q9}>
                <Choices name="q9" options={OPTIONS.q9} value={answers.q9} onChange={v => setField("q9",v)}/>
              </Question>
              <Question id="q10" number={10} title="那次操作整体有多顺畅？" error={errors.q10}>
                <Scale name="q10" value={answers.q10} onChange={v => setField("q10",v)} low="很不顺畅" high="很顺畅"/>
              </Question>
            </div>}

            {page === 2 && <div className="part-content" key="part3">
              <Question id="q11" number={11} title="在番剧与国创的体验中，您最希望优先改进哪些方面？" type="最多选2项"
                hint="选择“都还好，没有特别想改的”时，不再同时选择其他项。" error={errors.q11}>
                <div className="multi-counter">已选 <strong>{answers.q11.length}</strong> / 2</div>
                <div className="choices">{OPTIONS.q11.map(([id,label]) =>
                  <label key={id} className={"choice multi" + (answers.q11.includes(id) ? " selected" : "")}>
                    <input type="checkbox" name="q11" value={id} checked={answers.q11.includes(id)} onChange={() => togglePriority(id)}/>
                    <span className="checkbox-mark" aria-hidden="true">{answers.q11.includes(id) && <CheckIcon/>}</span><span>{label}</span>
                  </label>
                )}</div>
                <p className="selection-notice" role="status" aria-live="polite">{selectionNotice}</p>
                {answers.q11.includes("other") && <OtherField name="q11Other" label="请说明您希望改进的方面" value={answers.q11Other} error={errors.q11Other} onChange={v => setField("q11Other",v)}/>}
              </Question>
              <Question id="q12" number={12} title="回想一次不太顺利的经历，能简单说说吗？" optional hint="请勿填写姓名、联系方式等个人信息。">
                <div className="text-fields">
                  <label htmlFor="q12Page">页面<input id="q12Page" value={answers.q12Page} onChange={e => setField("q12Page",e.target.value)} maxLength={2000} placeholder="例如：番剧索引页"/></label>
                  <label htmlFor="q12Goal">当时想做的事<input id="q12Goal" value={answers.q12Goal} onChange={e => setField("q12Goal",e.target.value)} maxLength={2000} placeholder="例如：按年份筛选作品"/></label>
                  <label htmlFor="q12Block">卡在哪里<textarea id="q12Block" value={answers.q12Block} onChange={e => setField("q12Block",e.target.value)} maxLength={2000} rows={3} placeholder="例如：找不到筛选入口"/></label>
                </div>
                <p className="question-hint example">例如：“在番剧索引页想按年份筛选时，找不到筛选入口”。</p>
              </Question>
              <section className="additional">
                <label htmlFor="additional">其他想补充的 <span>选填</span></label>
                <p className="question-hint">还有想说的？比如某个页面具体哪里别扭、您后来是怎么绕过去的。</p>
                <textarea id="additional" value={answers.additional} onChange={e => setField("additional",e.target.value)} maxLength={2000} rows={3} placeholder="您可以在这里补充……"/>
              </section>
              <div className="thanks-note"><span className="heart" aria-hidden="true">♡</span><p>感谢您认真填写，每一份真实反馈都很重要。</p></div>
            </div>}

            {submitError && <div className="submit-error" role="alert">{submitError}</div>}
            {Object.keys(errors).length > 0 && <p className="validation-summary" role="status">还有题目未完成，请查看上方提示。</p>}
            <div className="form-actions">
              {page > 0 ? <button type="button" className="button secondary" onClick={() => goTo(page-1)} disabled={busy}>上一页</button> :
                <span className="first-page-note">第一部分，共三部分</span>}
              <button type="submit" className="button primary" disabled={busy || !hydrated}>
                {busy ? "正在提交…" : excluded && page === 0 ? "结束填写" : page === 2 ? "提交问卷" : "下一页"}
              </button>
            </div>
            <p className="save-note">{draftSaved ? "填写内容会暂存在本设备，翻页或返回不会清空。" : "翻页或返回上一页，会保留您已填的内容。"}</p>
          </form>
        </main>
      </div>
    </>}
    <footer className="site-footer">仅用于个人设计项目研究与作品集展示<span>匿名作答 · 真实体验</span></footer>
  </div>;
}
