B站番剧与国创体验问卷——Netlify版

发布方式：GitHub源码仓库连接Netlify。Build command: npm run build；Publish directory: dist；Functions directory: netlify/functions。
保留原12题、三部分分页、其他说明、问卷校验与原视觉设计。
后台地址 /admin，网页登录默认填入 admin。请使用《Netlify后台登录信息.txt》中的专用密码。可复制密码整行。登录后签发绑定当前站点、8小时有效的 HttpOnly 安全会话。右上角可退出登录。统计和导出接口只接受会话 Cookie。服务端仅保存 Ed25519 验证公钥。
答卷以一份一个JSON对象保存到Netlify Blobs站点级存储，每个答卷UUID仅创建一次。重新部署不会清空正式答卷。
后台逐题统计在读取时计算，没有共享计数器更新；支持答卷明细与CSV导出。
正式部署使用bili-survey-responses-v2存储。预览部署按DEPLOY_ID隔离，验证数据不会进入正式答卷。
问卷、提交接口、统计接口在同一域名，已移除对chatgpt.site的依赖。
原Sites的历史答卷继续保留在原后台；未经迁移时不会出现在此新后台。

验证命令：npm test；npm run check；npm run build。
Netlify免费套餐有整体用量上限，选择Free计划，不开启自动充值或付费功能。
发布后须用实际新域名测试中国大陆访问与提交；代码完成并不等于国内访问已经验证。
