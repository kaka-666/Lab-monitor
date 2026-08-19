# Pinia 四 Store 依赖图（面试一页纸）

> 面试前 3 分钟看这份即可。对应简历：「基于 Pinia 划分外观、通道、数据、告警模块。」

---

## 1. 总览：四个「业务抽屉」

```mermaid
flowchart LR
  subgraph UI["页面 / 布局"]
    ML[MainLayout]
    MV[MonitorView]
    SV[SettingsView]
    CV[ChannelSettingsView]
    AV[AlarmsView]
    RT[realtime.ts]
  end

  subgraph Stores["Pinia Stores"]
    AP[appearance<br/>外观]
    CH[channel<br/>通道]
    MO[monitor<br/>监测数据]
    AL[alarm<br/>告警]
  end

  ML --> AP & CH & MO
  MV --> AP & CH & MO
  SV --> AP & MO
  CV --> CH & MO
  AV --> AL & CH
  RT --> MO

  MO -.读/写.-> CH
  MO -.读.-> AP
  MO -.写.-> AL
```

**依赖方向（背一句）：**  
`channel`、`appearance`、`alarm` **互不调用**；**monitor 是编排中心**，在 action 里读通道/外观、写告警。页面和 WebSocket 只**订阅**需要的 Store。

---

## 2. 各 Store 管什么、存不存浏览器

| Store | 文件 | 核心 state | 谁主要在用 | persist |
|-------|------|------------|------------|---------|
| **appearance** | `stores/appearance.ts` | 语言、字体、字号、`sampleIntervalMs`、`maxPoints` | MainLayout、Settings、Monitor | 部分字段 |
| **channel** | `stores/channel.ts` | `channels[]`（名/色/上下限） | ChannelSettings、Monitor、Alarms、MainLayout | 整 Store |
| **monitor** | `stores/monitor.ts` | `series`、模拟/真实、`activeIds`、`simRunning` | MainLayout、Monitor、Settings、ChannelSettings、realtime | **不存 series** |
| **alarm** | `stores/alarm.ts` | `records[]` | monitor 写入；Alarms 读取 | 仅 `records`（最多 500 条） |

---

## 3. monitor 内部：谁调谁（核心追问）

```mermaid
sequenceDiagram
  participant T as 定时器 MainLayout
  participant M as monitor
  participant C as channel
  participant A as appearance
  participant L as alarm

  T->>M: tickOnce() 仅模拟模式
  M->>C: 读 channels / 阈值
  M->>A: 读 maxPoints
  M->>M: appendPoint → series
  M->>L: checkAlarms → pushIfNeeded

  Note over M: ingestPoint() 真实模式<br/>同样读 C、A，写 series、L
```

| monitor 的 action | 读 channel | 读 appearance | 写 alarm | 说明 |
|-------------------|------------|---------------|----------|------|
| `initSeries` | ✓ | ✓ `sampleIntervalMs` `maxPoints` | | 生成初始窗口 |
| `tickOnce` | ✓ | ✓ `maxPoints` | ✓ | 模拟采样一轮 |
| `ingestPoint` | ✓ | ✓ `maxPoints` | ✓ | WebSocket 单点 |
| `setUseSimulation` | ✓ | | | 切模式时读通道列表 |
| `ensureSeriesShape` | ✓ | | | 通道 id 变化时重建 |
| `trimToMaxPoints` | | | | 只裁 series |

**alarm / channel / appearance 的 action 里：没有 `useMonitorStore()`。**

---

## 4. 页面层：各读各的（解耦体现）

| 页面 | 订阅的 Store | 典型操作 |
|------|--------------|----------|
| **MainLayout** | appearance + channel + monitor | 定时 `tickOnce`；同步语言/CSS；`maxPoints` → `trim` |
| **MonitorView** | channel + monitor + appearance | 展示曲线/KPI；切数据源；不直接写 alarm |
| **SettingsView** | appearance + monitor | 改字体/间隔；**数据源开关** → `setUseSimulation` |
| **ChannelSettingsView** | channel + monitor | `replaceAll` → `ensureSeriesShape` |
| **AlarmsView** | alarm + channel | 只读告警；筛选用 channel 名称 |
| **realtime.ts** | monitor | `ingestPoint`；`liveConnected` |

---

## 5. 数据流一句话（面试 20 秒）

1. **配置流**：用户在 ChannelSettings 改阈值 → `channel` Store → monitor `ensureSeriesShape` / 判警用新上下限。  
2. **采样流（模拟）**：MainLayout 定时器 → `monitor.tickOnce` → 读 `channel`+`appearance` → 更新 `series` → 越限则 `alarm.pushIfNeeded`。  
3. **采样流（真实）**：WebSocket → `ingestPoint` → 同上，无公式 `appendPoint`。  
4. **展示流**：组件 `storeToRefs` 只拿自己要的 Store，不在模板里跨 Store 乱改。

---

## 6. 面试话术（可直接背）

**Q：怎么解耦的？**  
四个 Store 按业务域拆，**配置在 channel、运行在 monitor、事件在 alarm、偏好在 appearance**；跨域只在 monitor 的 action 里编排，页面薄、不堆业务。

**Q：为什么 monitor 还能调别的 Store？**  
monitor 是**监测应用服务**角色：需要通道阈值才能判警，需要 `maxPoints` 才能裁窗口；**channel 不依赖 monitor**，依赖单向，配置仍是单一数据源。

**Q：这算 DDD 吗？**  
算**领域导向的模块化**，借 DDD 的划分思想；不是完整聚合/领域事件那套，但边界和业务词汇一致。

---

## 7. 名词人话

| 词 | 人话 |
|----|------|
| 编排 | 一个流程里按顺序问其他模块要数据、再写回 |
| 单一数据源 | 通道名/阈值只在 channel 改，别处只读 |
| persist | 刷新后仍保留（localStorage） |
| action | Store 里改数据的正式方法 |

---

*生成自 lab-monitor 当前代码结构。*
