---
name: ai-political-sandbox-engineering
description: >-
  当用户从零搭建、校对、扩展或维护“AI 驱动 + 确定性规则引擎”重规则政治沙盘/策略文字游戏（支持 SillyTavern 角色卡世界书、Node 本地服务、GitHub Pages 纯静态直链、Node.js SEA 单文件 EXE 三端同构，以及 Blender GLB 3D 实物、本地 TTS/BGM 与多代理博弈）时使用。
---

# 重规则 AI 政治沙盘游戏：从零建卡与三端工程指南

本指南沉淀自《联邦真空 197X》完整工程实践，专为 **“从零开始搭建整张重规则政斗卡 + 独立 Web/EXE 三端同构应用”** 设计，兼顾角色卡作者校对与工程落地。

---

## 一、不可逾越的 4 条架构铁律

1. **规则引擎拥有唯一裁决权（Zero AI Math）**：
   - 所有 D20 检定、议案法定过半门槛、AP 扣减、时钟推进、阴谋/危机爆发、结局判定，必须由纯 JS 确定性引擎同步执行，输出不可篡改的 `receipts`（文本回执）与 `events`（结构化事件）。
   - AI 导演仅能读取已结算回执进行小说化叙事，严禁在 prompt 中允许模型直接改变量或自行宣布“检定通过/议案通过”。
2. **三端同构引擎（Node / 静态 Web / 单文件 EXE）**：
   - 核心模块（`public/engine/*.js`）统一采用 UMD 封装，严禁出现 `fs`、`path`、`http` 等宿主 API。
   - **Node 后端**（`server.cjs`）、**纯静态宿主**（`web-host.js`）与 **SEA 单文件打包入口**（`build-exe.mjs`）共用同一套 `FedRuntime.createRuntime()` 接口。
3. **动态门槛与身份隔离**：
   - 所有议会/主席团表决门槛必须按**当前在任有效席位**实时计算：`Math.floor(activeSeats / 2) + 1`（例如 7 席抓掉 2 人后，在任 5 席过半只需 3 票）。
   - 所有“政敌筛选/自动提案/敌对动向”必须排除已软禁停职席位，且不得把态度友善（`>= 15`）或已结盟（`g.pacts[n]`）的同僚误判为敌人。
4. **AI 可选主动性 + 被动合规接收器**：
   - 主动红机来电、突发事件等若设计为 AI 可选项，规则引擎只负责**被动合规接收与校验**（核对在任、防重、冷却），绝不在后台强行掷骰塞随机来电覆盖 AI 决策。

---

## 二、从零开始搭建整张政斗卡的 6 步闭环

### 第 1 步：世界书与数据契约建模（`data/`）
详细结构与字段规范见 [references/card-and-worldbook-blueprint.md](./references/card-and-worldbook-blueprint.md)：
1. **`data/card.json`（角色卡与世界书总库）**：
   - **核心变量初始化条目**（如 `id=1`）：定义主角基础六维、政治资源（`AP` / `合法性` / `政治资本` / `军警控制` / `秘密资金`）、`世界状态`（天数/时刻/倒计时/地点/紧张度）、`主席团成员`、`地方与部门票仓`、`境外态势`、`机密档案库`。
   - **世界观与铁律条目**：1974 时代用语铁律（严禁古代宫斗词）、空间在场铁律（严禁异地人物闪现）、全员气泡格式铁律（`{角色名}：<头像|神态>台词</头像>`）。
   - **阵营人物档案（7 席）**：明确职务、外貌锚点（供立绘/差分一致）、政治光谱、上位国家愿景、六维与技能。
   - **中枢实权配角（`id=33`，18 枚棋子）**：严格使用 `<npc_data>[名称|...][头像|...][职务|...][收买DC ...][筹码|...]</npc_data>` 触发白底档案卡与棋子收编。
2. **`data/start.json` / `preset.json` / `regions.json` / `lakes.json`**：
   - 构造多主角 × 多难度/晚到开局矩阵（如 7 主角 × 2 时间线 × 3 风格），并在开局注入专属开场白、个人秘闻（`lastAudience`）与初始证据链线索。

### 第 2 步：确定性规则引擎与宏解析器（`public/engine/`）
1. **底层掷骰与状态引擎（`bridge.js` / `HeavyRulesEngine`）**：解析 `@init`、`@roll`、`@cost`、`@dmg`、`@heal`、`@skill`、`@vote`、`@leak`、`@plot`、`@purge`、`@tick`、`@tension`、`@foreign`、`@wargame`。
2. **政治博弈状态机（`council.js`）**：
   - **表决与决议约束**：支持预设议案、同盟联名提案、AI 结构化提炼后的自定义决议；生成程序约束（`restraints`），支持盟友/棋子协同协助的「联署双规」（`computePurgeSupport` / `executeAssistedPurge`）。
   - **证据链与核验**：两段以上互补证据链触发「联证生效」大幅增伤，未核验的疑似伪造卷宗公开必遭反噬。
   - **多维终局线**：覆盖 100% 阴谋强制反扑、85%/100% 外患实质掀桌（4 大崩盘结局）、红匣子三钥启封/篡改、全国实况广播、全会三阶段决战与 1975–1985 十年后日谈。
3. **协同与部门继承（`factions.js` / `council.js`）**：政敌出局后其掌管部门转为「空缺」，玩家可发起「人事任命」兼任拿永久权力卡或托付盟友换协同加值。

### 第 3 步：运行时编排与 AI 容错（`public/engine/runtime.js`）
1. **模型调度双模式**：
   - **单模型**：一次调用由叙事导演输出叙事正文 + 可选 `proactiveCall` / `seatLocations`。
   - **多代理**：先并发让各在任政敌独立决策（结合其记忆与私聊记忆），再汇总回执交由叙事导演成文。
2. **JSON 容错恢复管线**：`stripReasoning` → `sanitizeJson` → `extractBalancedObjects` → `recoverTruncatedNarrative`（即使长文本截断也能抢救出正文与选项）。
3. **防连图与零裂图路由**：`pickFallbackCg()` 按优先级匹配 结局CG → 政变 → 表决/军推/物品 → 地点，再经 `pickAntiRepeatCg()` 轮换。

### 第 4 步：三端宿主与离线单文件打包
1. **Local Node（`server.cjs`）**：提供 `/api`、`/api/tts` 与严格白名单静态路由。
2. **Pure Static Web（`web-host.js`）**：自动识别 `file:` 或 `.github.io`，用 `localStorage` 持久化 3 槽位，并在存入 `_history` 时用 `snapshotOf` 剥离冗余完整 `log`（防 5MB 爆仓）。
3. **Single-File EXE（`build-exe.mjs`）**：使用 Node.js SEA 打包，扫描并内嵌全部静态目录，启动时自动扫描同级 `tts/breeze/` 拉起离线配音。

### 第 5 步：视觉材质、Blender 3D 与多模态
1. **冷战器物风 UI**：通过国徽、拉丝黄铜面板、做旧牛皮纸、红木桌纹融入现有布局骨架，严禁把主界面改成零碎表单。
2. **Blender 5.3 真建模 `.glb`**：用 `bpy` 脚本建高精度细分/倒角与 PBR 材质导出 `.glb`，前端用离线 `three.min.js` + `GLTFLoader.js` + 内存程序化 HDRI 渲染（彻底避免金属发黑）。
3. **TTS & BGM**：支持角色全名优先的声线路由（`voices.js`）与程序化冷战配乐（`bgm.js`）。

### 第 6 步：全链路校对与验收
- 完整 20 项校对清单、全部踩坑雷区与自动化测试脚本规范，见 [references/pitfalls-and-checklists.md](./references/pitfalls-and-checklists.md)。
