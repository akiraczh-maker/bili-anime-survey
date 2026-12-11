import {readFile,writeFile,mkdir} from "node:fs/promises";
const html=(await readFile(new URL("../dist/index.html",import.meta.url),"utf8")).replace("<title>B站番剧与国创使用体验调查</title>","<title>问卷数据后台</title><meta name=\"robots\" content=\"noindex,nofollow\"/>");
await mkdir(new URL("../netlify/lib/",import.meta.url),{recursive:true});
await writeFile(new URL("../netlify/lib/admin-shell.mjs",import.meta.url),"export default "+JSON.stringify(html)+";\n");
