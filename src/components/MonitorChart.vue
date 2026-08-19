<script setup lang="ts">
import { LineChart } from 'echarts/charts'
import {
  AxisPointerComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  ToolboxComponent,
  TooltipComponent,
} from 'echarts/components'
import { init, use, type EChartsCoreOption, type EChartsType } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import type { ChannelConfig } from '../mock/channels'
import { useI18n } from 'vue-i18n'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  ToolboxComponent,
  AxisPointerComponent,
  MarkLineComponent,
  CanvasRenderer,
])

const props = defineProps<{
  channels: ChannelConfig[]
  activeIds: string[]
  series: Record<string, [number, number][]>
  chartFontPx?: number
}>()

const { t, locale } = useI18n()

const elRef = ref<HTMLDivElement | null>(null)
let chart: EChartsType | null = null
let frameId: number | null = null

const fontPx = () => props.chartFontPx ?? 12

function buildOption(): EChartsCoreOption {
  const series = props.channels
    .filter((c) => props.activeIds.includes(c.id))
    .map((c) => ({
      name: c.name,
      type: 'line' as const,
      showSymbol: false,
      smooth: true,
      lineStyle: { width: 1.6, color: c.color },
      itemStyle: { color: c.color },
      emphasis: { focus: 'series' as const },
      data: props.series[c.id] ?? [],
      markLine: {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed' as const, opacity: 0.65 },
        data: [
          { yAxis: c.upper, name: t('chart.upper') },
          { yAxis: c.lower, name: t('chart.lower') },
        ],
      },
    }))

  const fz = fontPx()

  return {
    textStyle: { fontFamily: 'inherit' },
    animationDuration: 300,
    grid: { left: 56, right: 24, top: 48, bottom: 72 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      valueFormatter: (v: unknown | unknown[]) => {
        const value = Array.isArray(v) ? v[0] : v
        return typeof value === 'number' || typeof value === 'string'
          ? Number(value).toFixed(2)
          : ''
      },
      textStyle: { fontSize: fz },
    },
    legend: {
      type: 'scroll',
      top: 0,
      textStyle: { color: '#94a3b8', fontSize: fz },
    },
    toolbox: {
      right: 12,
      top: 0,
      feature: {
        dataZoom: {},
        restore: {},
        saveAsImage: { name: t('chart.saveName') },
      },
      iconStyle: { borderColor: '#94a3b8' },
      tooltip: { textStyle: { fontSize: fz } },
    },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: '#334155' } },
      splitLine: { show: true, lineStyle: { color: '#1e293b' } },
      axisLabel: { fontSize: fz },
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLine: { show: true, lineStyle: { color: '#334155' } },
      splitLine: { lineStyle: { color: '#1e293b' } },
      axisLabel: { fontSize: fz },
    },
    dataZoom: [
      { type: 'inside', xAxisIndex: 0 },
      {
        type: 'slider',
        xAxisIndex: 0,
        height: 22,
        bottom: 16,
        borderColor: '#334155',
        fillerColor: 'rgba(59,130,246,0.15)',
        handleStyle: { color: '#64748b' },
        textStyle: { color: '#94a3b8', fontSize: fz },
      },
    ],
    series,
  }
}

function resize() {
  chart?.resize()
}

function scheduleRender() {
  if (frameId !== null) return
  frameId = window.requestAnimationFrame(() => {
    chart?.setOption(buildOption(), false)
    frameId = null
  })
}

onMounted(() => {
  if (!elRef.value) return
  chart = init(elRef.value, undefined, { renderer: 'canvas' })
  chart.setOption(buildOption(), true)
  window.addEventListener('resize', resize)
})

watch(
  () => [props.series, props.activeIds, props.channels, props.chartFontPx, locale.value],
  () => {
    scheduleRender()
  },
  { deep: true }
)

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  if (frameId !== null) window.cancelAnimationFrame(frameId)
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div ref="elRef" class="chart-wrap" />
</template>

<style scoped>
.chart-wrap {
  width: 100%;
  height: 100%;
  min-height: 360px;
}
</style>
