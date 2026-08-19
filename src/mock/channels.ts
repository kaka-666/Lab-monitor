export interface ChannelConfig {
  id: string
  name: string
  deviceId: string
  unit: string
  color: string
  upper: number
  lower: number
  phase: number
  amplitude: number
  offset: number
}

/**
 * 模拟数据采用无量纲归一化区间 [0, 100]，便于单 Y 轴多曲线对比；
 * 通道名称对应典型实验量类型，接入真实设备后由采集端提供物理量与单位。
 */
export const CHANNELS: ChannelConfig[] = [
  { id: 'ch1', name: '应变 ε₁', deviceId: 'DAQ-01', unit: 'με', color: '#5ad8a6', upper: 78, lower: 28, phase: 0, amplitude: 18, offset: 52 },
  { id: 'ch2', name: '应变 ε₂', deviceId: 'DAQ-01', unit: 'με', color: '#5b8ff9', upper: 80, lower: 30, phase: 0.7, amplitude: 16, offset: 54 },
  { id: 'ch3', name: '加速度 a_z', deviceId: 'DAQ-02', unit: 'g', color: '#f6bd16', upper: 82, lower: 22, phase: 1.2, amplitude: 20, offset: 50 },
  { id: 'ch4', name: '温度 T', deviceId: 'DAQ-02', unit: '°C', color: '#e86452', upper: 85, lower: 25, phase: 0.3, amplitude: 14, offset: 52 },
  { id: 'ch5', name: '声发射 AE', deviceId: 'DAQ-03', unit: 'dB', color: '#945fb9', upper: 88, lower: 18, phase: 2.1, amplitude: 22, offset: 48 },
  { id: 'ch6', name: '位移 δ', deviceId: 'DAQ-03', unit: 'mm', color: '#13c2c2', upper: 75, lower: 28, phase: 0.9, amplitude: 15, offset: 50 },
]
