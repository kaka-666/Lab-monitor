import { defineStore } from 'pinia'
import { CHANNELS, type ChannelConfig } from '../mock/channels'
import { api, isRemoteApiEnabled } from '../services/api'
import { useAuthStore } from './auth'

function cloneChannels(src: ChannelConfig[]): ChannelConfig[] {
  return src.map((channel, index) => {
    const fallback = CHANNELS.find((item) => item.id === channel.id) ?? CHANNELS[index]
    return { ...fallback, ...JSON.parse(JSON.stringify(channel)) } as ChannelConfig
  })
}

export const useChannelStore = defineStore('channel', {
  state: () => ({
    channels: cloneChannels(CHANNELS) as ChannelConfig[],
  }),
  actions: {
    updateChannel(id: string, patch: Partial<ChannelConfig>) {
      const i = this.channels.findIndex((c) => c.id === id)
      if (i === -1) return
      this.channels[i] = { ...this.channels[i], ...patch }
    },
    replaceAll(next: ChannelConfig[]) {
      this.channels = cloneChannels(next)
    },
    async save(next: ChannelConfig[]): Promise<void> {
      if (isRemoteApiEnabled) {
        const auth = useAuthStore()
        const saved = await api.updateChannels(auth.sessionToken, next)
        this.channels = cloneChannels(saved)
        return
      }
      this.replaceAll(next)
    },
    resetDefaults() {
      this.channels = cloneChannels(CHANNELS)
    },
  },
  persist: true,
})
