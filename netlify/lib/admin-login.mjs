const notices = {
  invalid: "账号或密码不正确。请使用问卷专用密码，注意区分大小写。",
  incomplete: "密码应为 43 位。请从登录信息文件中复制完整密码。",
  cookies: "浏览器没有保存登录状态。请允许此网站使用 Cookie，再重新登录。",
  origin: "请在问卷后台页面重新登录。",
  malformed: "未能读取登录信息，请重新填写。",
};

export function loginPage(reason) {
  const message = notices[reason];
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>登录问卷数据后台</title>
  <link rel="icon" href="/favicon.svg">
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px 18px;background:#f6f8fc;color:#263247;font:16px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}
    main{width:min(100%,436px);min-width:0;background:white;border:1px solid #e2e7f0;border-radius:22px;padding:clamp(24px,6vw,40px);box-shadow:0 14px 50px #3447640a}
    .brand{display:flex;gap:10px;align-items:center;font-size:14px;color:#a63460;font-weight:600}
    .brand img{width:34px;height:34px}
    h1{margin:24px 0 6px;font-size:26px;letter-spacing:.02em}
    p{margin:0;color:#647084;font-size:14px}
    form{margin-top:26px}
    label{display:block;margin:18px 0 7px;font-size:15px;font-weight:600}
    input,button{font:inherit}
    input{width:100%;min-width:0;padding:11px 13px;border:1px solid #d5dce7;border-radius:10px;background:#fff;color:#263247}
    ::placeholder{color:#808b9c}
    :focus-visible{outline:3px solid #f1b6cc;outline-offset:2px}
    button{cursor:pointer;border:none;border-radius:10px}
    .field{position:relative}
    #password{padding-right:64px}
    #toggle{position:absolute;right:4px;top:4px;bottom:4px;background:white;color:#a52f59;padding:0 12px;font-size:14px}
    .submit{background:#b63363;color:#fff;font-weight:600;padding:12px 10px;width:100%;margin-top:24px}
    .submit:hover{background:#a52d59}
    .notice{margin-top:15px;padding:10px 13px;background:#fff0f3;border-radius:9px;color:#a62748}
    .hint{font-size:13px;margin-top:14px;text-align:center}
  </style>
  <script defer src="/admin-login.js"></script>
</head>
<body>
  <main>
    <div class="brand"><img src="/favicon.svg" alt="">B站番剧与国创使用体验调查</div>
    <h1>问卷数据后台</h1>
    <p>使用问卷管理员账号登录，查看逐题统计和答卷明细。</p>
    <form method="post" action="/admin">
      <label for="username">账号</label>
      <input id="username" name="username" value="admin" autocomplete="username" autocapitalize="none" spellcheck="false" required>
      <label for="password">问卷后台密码</label>
      <div class="field">
        <input id="password" name="password" type="password" placeholder="请粘贴 43 位专用密码" autocomplete="current-password" autocapitalize="none" spellcheck="false" required>
        <button id="toggle" type="button" aria-controls="password" hidden>显示</button>
      </div>
      ${message ? '<p role="alert" class="notice">'+message+'</p>' : ''}
      <button class="submit" type="submit">登录后台</button>
    </form>
    <p class="hint">密码见《Netlify后台登录信息.txt》</p>
  </main>
</body>
</html>`;
}
