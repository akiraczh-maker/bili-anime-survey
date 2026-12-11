import type { Answers } from "./survey-model";

type Submission = { version:string; id:string; answers:Answers };
export const SUBMIT_TIMEOUT_MS = 15000;
export const TIMEOUT_MESSAGE = "提交等待超时，暂时无法确认是否收到。答案已保留，请检查网络后重试；重试不会重复记录。若在微信中，可尝试用手机浏览器打开。";
const NETWORK_MESSAGE = "暂时连接不上提交服务，答案已保留。请检查网络后重试；若在微信中，可尝试用手机浏览器打开。";

export async function submitResponse(endpoint:string, payload:Submission, {
  timeoutMs = SUBMIT_TIMEOUT_MS, fetchImpl = fetch,
}:{timeoutMs?:number; fetchImpl?:typeof fetch} = {}) {
  const controller = new AbortController();
  let timer:ReturnType<typeof setTimeout> | undefined;
  // Form encoding is a CORS simple request: mobile webviews need no OPTIONS round trip.
  const body = new URLSearchParams({payload:JSON.stringify(payload)});
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(TIMEOUT_MESSAGE));
      controller.abort();
    }, timeoutMs);
  });
  const request = async () => {
    let response:Response;
    try {
      response = await fetchImpl(endpoint, {
        method:"POST", mode:"cors", credentials:"omit", body,
        signal:controller.signal,
      });
    } catch {
      throw new Error(controller.signal.aborted ? TIMEOUT_MESSAGE : NETWORK_MESSAGE);
    }
    let result:unknown;
    try { result = await response.json(); }
    catch { throw new Error("提交服务暂时没有正常响应，答案已保留，请稍后重试。"); }
    const data = result && typeof result === "object" ? result as {ok?:unknown; id?:unknown; error?:unknown} : {};
    if (!response.ok || data.ok !== true || data.id !== payload.id) {
      throw new Error(typeof data.error === "string" ? data.error : "提交暂未成功，答案已保留，请稍后重试。");
    }
  };
  try { await Promise.race([request(), timeout]); }
  finally { if (timer !== undefined) clearTimeout(timer); }
}
