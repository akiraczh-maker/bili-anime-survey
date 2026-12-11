export const VERSION = "bili-anime-v2";
export const OPTIONS = {
  q1: [
    ["played", "是，打开过并播放了正片"],
    ["browsed", "是，打开过但没播放（只浏览或尝试查找）"],
    ["no", "否"],
    ["unknown", "记不清"],
  ],
  q2: [
    ["current", "大会员（含连续包月、包年、年度卡）"],
    ["former", "曾经开通过，现在不是"],
    ["never", "从未开通过"],
    ["unknown", "记不清"],
  ],
  q3: [
    ["daily", "几乎每天"], ["weekly3", "每周3–5次"],
    ["weekly1", "每周1–2次"], ["less", "少于每周1次"], ["unknown", "记不清"],
  ],
  q4: [
    ["explore", "没有明确目标，随便看看有什么感兴趣的作品"],
    ["filter", "按题材、年份、是否完结等条件找作品"],
    ["known", "找一部已经知道名字的作品"],
    ["updates", "查看在追的作品是否更新、何时更新"],
    ["resume", "找回上次看到的地方，继续看"],
    ["other", "其他（请注明）"],
  ],
  q5: [
    ["home", "首页推荐"],
    ["channel", "番剧 / 国创频道页（底部或顶部分区）"],
    ["search", "搜索"], ["personal", "我的追番或观看历史"],
    ["link", "外部链接、通知或推送"], ["other", "其他（请注明）"], ["unknown", "记不清"],
  ],
  q8: [
    ["0", "0次"], ["1", "1次"], ["2-3", "2–3次"],
    ["4-6", "4–6次"], ["7+", "7次及以上"], ["unknown", "记不清"],
  ],
  q9: [
    ["direct", "一次就完成，没有多花步骤"],
    ["extra", "多花了几步（查找、比较或核对）才完成"],
    ["later", "那次没完成，打算以后再试"],
    ["stopped", "那次没完成，也不打算再试"], ["unknown", "记不清"],
  ],
  q11: [
    ["explore", "没有目标时，能发现感兴趣的作品"],
    ["filter", "按条件找到符合需求的作品"],
    ["known", "快速找到已经知道名字的作品"],
    ["updates", "清楚知道在追的作品更新到哪一集"],
    ["resume", "找回上次观看的位置，继续看"],
    ["other", "其他（请注明）"], ["none", "都还好，没有特别想改的"],
  ],
} as const;
export const PROBLEMS = [
  "找不到进入的入口", "推荐或列表里的作品不符合需求", "找不到需要的筛选条件",
  "列表信息不足，要反复点开详情才能判断", "返回列表后，找不到刚才浏览的位置",
  "换个入口后，要重新输入或设置条件", "选定作品后，才发现不满足观看权限",
] as const;
export const IMPACTS = [
  ["none", "没遇到"], ["mild", "轻微"], ["severe", "严重"], ["na", "不适用"],
] as const;
export type Answers = {
  q1: string; q2: string; q3: string; q4: string; q4Other: string;
  q5: string; q5Other: string; q6: string; q7: string[]; q8: string;
  q9: string; q10: string; q11: string[]; q11Other: string;
  q12Page: string; q12Goal: string; q12Block: string; additional: string;
};
export type Errors = Record<string, string>;
export function emptyAnswers(): Answers {
  return {
    q1:"", q2:"", q3:"", q4:"", q4Other:"", q5:"", q5Other:"",
    q6:"", q7:Array(7).fill(""), q8:"", q9:"", q10:"",
    q11:[], q11Other:"", q12Page:"", q12Goal:"", q12Block:"", additional:"",
  };
}
export function isEligible(a: Answers) { return a.q1 === "played" || a.q1 === "browsed"; }
export function hasSevere(a: Answers) { return a.q7.includes("severe"); }
function isChoice(key: keyof typeof OPTIONS, value: unknown) {
  return typeof value === "string" && OPTIONS[key].some(o => o[0] === value);
}
export function validatePage(a: Answers, page: number): Errors {
  const e: Errors = {};
  const required = (key: keyof typeof OPTIONS, message: string) => {
    if (!isChoice(key, a[key])) e[key] = message;
  };
  if (page === 0) {
    required("q1", "请选择过去30天的使用情况。");
    if (isEligible(a)) {
      required("q2", "请选择您的会员状态。"); required("q3", "请选择使用频率。");
    }
  }
  if (page === 1) {
    required("q4", "请选择那次最想做的事。"); required("q5", "请选择进入内容的方式。");
    if (a.q4 === "other" && !a.q4Other.trim()) e.q4Other = "请简单说明您当时想做什么。";
    if (a.q5 === "other" && !a.q5Other.trim()) e.q5Other = "请简单说明您从哪里进入。";
    if (!["1","2","3","4","5"].includes(a.q6)) e.q6 = "请评价入口清晰度。";
    PROBLEMS.forEach((_, i) => {
      if (!IMPACTS.some(o => o[0] === a.q7[i])) e["q7_" + i] = "请为这一行选择一项；与经历无关可选“不适用”。";
    });
    required("q8", "请选择严重情况的出现次数。");
    if (!hasSevere(a) && a.q8 !== "0") e.q8 = "第7题没有“严重”情况，本题应为0次。";
    if (hasSevere(a) && a.q8 === "0") e.q8 = "第7题有“严重”情况，请选择1次及以上或“记不清”。";
    required("q9", "请选择那次的完成情况。");
    if (!["1","2","3","4","5"].includes(a.q10)) e.q10 = "请评价整体顺畅度。";
  }
  if (page === 2) {
    if (!a.q11.length) e.q11 = "请选择1–2项，或选择“都还好”。";
    else if (a.q11.length > 2) e.q11 = "最多选择2项。";
    else if (a.q11.some(v => !isChoice("q11", v))) e.q11 = "请重新选择改进方向。";
    else if (a.q11.includes("none") && a.q11.length > 1) e.q11 = "“都还好”不能与其他选项同时选择。";
    if (a.q11.includes("other") && !a.q11Other.trim()) e.q11Other = "请简单说明希望改进的方面。";
  }
  return e;
}
export function sanitizeAnswers(value: unknown): Answers | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>; const a = emptyAnswers();
  for (const key of Object.keys(a) as (keyof Answers)[]) {
    if (key === "q7" || key === "q11") continue;
    if (typeof raw[key] !== "string") return null;
    const max = ["q12Page","q12Goal","q12Block","additional"].includes(key) ? 2000 : 300;
    if ((raw[key] as string).length > max) return null;
    (a[key] as string) = (raw[key] as string).trim();
  }
  if (!Array.isArray(raw.q7) || raw.q7.length !== 7 || raw.q7.some(v => typeof v !== "string")) return null;
  if (!Array.isArray(raw.q11) || raw.q11.some(v => typeof v !== "string") || new Set(raw.q11).size !== raw.q11.length) return null;
  a.q7 = raw.q7 as string[]; a.q11 = raw.q11 as string[];
  if (a.q4 !== "other") a.q4Other = "";
  if (a.q5 !== "other") a.q5Other = "";
  if (!a.q11.includes("other")) a.q11Other = "";
  return a;
}
export function optionLabel(key: keyof typeof OPTIONS, value: string) {
  return OPTIONS[key].find(o => o[0] === value)?.[1] || value;
}
export function impactLabel(value: string) { return IMPACTS.find(o => o[0] === value)?.[1] || value; }
