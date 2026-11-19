# Level Angel

12 关陷阱平台跳跃游戏，含单人 / 同屏双人 / 在线联机。

## 运行方式
- **在线网站**：`https://jeeffqian.github.io/level-angel/`
- **本地运行**：直接双击 `level-devil-game.html` 即可玩单人/双人；在线联机用 PeerJS P2P 直连，无需服务器。

## 在线联机（P2P，不需要服务器）
联机使用 PeerJS 点对点连接，通过 PeerJS 公共信令服务器匹配，玩家浏览器之间直连。

1. 打开网站，点 "Online 模式"
2. 输入名字
3. **创建房间**：生成房间码，复制发给朋友
4. **加入房间**：朋友输入房间码即可进入
5. 双方各自用 P1（红, WASD）或 P2（黄, 方向键）游玩

## 关卡
12 关：基础移动 → 时空洞 → 追逐 → 反出口 → 攀升 → 移动平台 → 消失平台 → 传送门 → 重力反转 → 双移动平台 → 反向控制 → 冰面。

## 游戏
- `level-devil-game.html` — LEVEL ANGEL 主游戏
- **POLYDASH** — 低多边形漂移计时赛，独立站点 `https://jeeffqian.github.io/polydash/`（6 条官方赛道、赛道编辑器、社区赛道与幽灵车）
- `polytrack/index.html` — POLYTRACK 排行榜（夏季 1–7、冬季 1–5、沙漠 1–5 共 17 条赛道的计时赛榜单，提交截图经站长审核后上榜）
- `europe-map.html` — 欧罗巴地图策略（2~3 人 P2P 联机）
- `guess-the-country/` — 猜国家（2D 世界地图：给国名/国旗点地图，或四选一挑国旗/国名；含 60 秒闪电模式与学习模式）
- `memory-craft.html` — 记忆速建（3D 记忆搭建）
- `micro-world-survival.html` — 微缩世界生存（体素生存建造、昼夜循环、天气、多种敌人、制作、音效、存档与任务目标）
- `peerjs.min.js` — P2P 联机库

## 文件
- `index.html` — 游戏合集首页
- `百数表.html` 等 — 其他小游戏