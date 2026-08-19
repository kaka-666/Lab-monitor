# 实验数据监控看板（Lab Monitor）

面向实验室多通道时序监测的 **Vue 3 B 端应用**：实时监控、采样历史查询、设备与阈值配置、告警确认/解决、操作审计、角色权限、中英文切换、持久化 API、ECharts 曲线与模拟采样。

**需求 / 设计 / 实施计划** 见仓库内 `../docs/specs/`（若与本项目同仓库）。

---

## 技术栈

- Vue 3 · Vite · TypeScript  
- Vue Router · Pinia · pinia-plugin-persistedstate  
- vue-i18n（zh / en）  
- Element Plus · ECharts  
- WebSocket · Node.js HTTP API  
- ESLint · vue-tsc · Vitest · GitHub Actions  

---

## 本地运行

```bash
npm install
npm run dev
```

浏览器访问终端提示的地址（一般为 `http://localhost:5173`），默认进入 `/monitor`。

演示账号：

| 账号 | 密码 | 权限 |
|------|------|------|
| `admin` | `admin123` | 全部功能与操作审计 |
| `operator` | `operator123` | 监控、告警处理、通道与系统配置 |
| `viewer` | `viewer123` | 只读监控与告警查看 |

默认使用浏览器本地存储，便于直接运行。需要启用持久化 API 时：

```bash
npm run api:server
```

在 `.env.local` 中设置 `VITE_API_BASE=http://127.0.0.1:8787/api` 后重启前端。API 数据写入 `data/lab-monitor.json`，该运行时文件不会提交到仓库。

---

## 构建与预览

```bash
npm run build
npm run preview
```

---

## 测试

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

以上四项同时在 `.github/workflows/ci.yml` 中执行。

---

## 路由一览

| 路径 | 说明 |
|------|------|
| `/login` | 登录与演示角色切换 |
| `/monitor` | 实时监控 |
| `/settings` | 系统设置 |
| `/settings/channels` | 通道与阈值 |
| `/alarms` | 告警历史 |
| `/history` | 采样历史（持久化 API 模式） |
| `/audit` | 操作审计（仅管理员） |
| `/about` | 关于与免责声明 |

---

## B 端业务能力

- 基于角色的前端路由与操作权限：管理员、操作员、只读访客。
- 通道配置包含设备编号、单位、颜色、上下限，并记录修改审计。
- 告警支持待处理、已确认、已解决三种状态，支持通道/状态/日期筛选、分页及 CSV 导出。
- API 服务提供登录、通道、采样历史、告警和审计端点，可作为接入数据库与企业认证系统的边界。采样历史按通道和日期筛选、分页查询，服务端最多保留最近 100,000 条记录。

---

## 部署说明（静态站点）

1. 执行 `npm run build`，将 `dist/` 部署到任意静态托管。  
2. 使用 **History** 路由时，需将「所有路径回退到 `index.html`」：  
   - **Netlify / Vercel**：默认通常已处理；  
   - **Nginx**：`try_files $uri $uri/ /index.html;`  
   - **GitHub Pages**：若仓库为 `https://user.github.io/repo/`，需在 `vite.config.ts` 设置 `base: '/repo/'` 后重新构建。  

---

## 数据说明

时序数据在 **模拟模式** 下由系统生成（无量纲归一化）；**真实模式** 下通过 WebSocket 接入采集服务。未经计量标定的数值仅作监测参考。详见下文「数据源开关」与「本地联调」。

### 数据源开关（监控页）

| 模式 | 行为 |
|------|------|
| **模拟数据**（默认开） | 公式生成曲线，可用「模拟采集」暂停/继续 |
| **真实数据**（关） | 停止一切假数据；通过 WebSocket 接收采样点，未连接时曲线为空并提示 |

默认 WebSocket 地址：`ws://127.0.0.1:8765/ws`，可在 `.env` 中设置：

```bash
VITE_LIVE_WS_URL=ws://127.0.0.1:8765/ws
```

单条或批量 JSON 消息示例：

```json
{ "channelId": "ch1", "value": 52.3, "ts": 1710000000000 }
```

`channelId` 须与「通道与阈值」中的 `ch1`…`ch6` 一致；`ts` 可省略（则用客户端当前时间）。

**告警节流：** 系统设置可调「告警节流间隔」（默认 5s，范围 1–60s）。同通道、同类型（超上限/超下限）在该间隔内只写入一条告警记录，并可由操作员确认或解决。单测见 `src/stores/alarm.test.ts`。

监控页与 **系统设置** 均可切换数据源；真实模式下「模拟采样间隔」滑块禁用。

### 本地联调真实数据（两步）

**终端 1** — 启动 WebSocket 桥接（模拟采集服务，便于先跑通链路）：

```bash
npm install
npm run live:server
```

**终端 2** — 启动前端：

```bash
npm run dev
```

在浏览器打开监控页，将 **数据源** 切到 **真实数据**，应看到「设备已连接」且曲线更新。桥接脚本会每秒推送 6 通道一批 JSON；你后续可把 `scripts/live-ws-server.mjs` 换成读串口/CSV/DAQ 的实现。

环境变量（可选）：

| 变量 | 说明 |
|------|------|
| `VITE_LIVE_WS_URL` | 前端连接的 WebSocket 地址 |
| `VITE_API_BASE` | 可选的持久化 API 地址 |
| `LIVE_WS_PORT` | 桥接服务端口，默认 `8765` |
| `LIVE_WS_INTERVAL_MS` | 桥接推送间隔，默认 `1000` |
| `API_PORT` | 持久化 API 端口，默认 `8787` |

复制 `.env.example` 为 `.env.local` 可覆盖 `VITE_LIVE_WS_URL`。

---

## 许可证

MIT（若你开源到 GitHub 可自行添加 `LICENSE` 文件）。
