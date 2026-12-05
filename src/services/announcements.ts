import { callLedger, cloudEnabled } from './cloud-transport'
import { CLOUD_ENV } from '@/config/cloud'
import { createAnnouncementController } from '@/core/announcements'
const key = (id: string) => `xiaoqing.announcement.ack.${CLOUD_ENV}.${id}`
const controller = createAnnouncementController({
  async fetch() {
    if (!cloudEnabled) return null
    const result = await callLedger({ action: 'announcementLatest' })
    if (!result?.ok) throw new Error('公告暂不可用')
    return result.announcement
  },
  acknowledged: id => uni.getStorageSync(key(id)) === true,
  acknowledge: id => uni.setStorageSync(key(id), true),
  show: item => new Promise(resolve => uni.showModal({
    title: item.title, content: item.content, showCancel: false,
    confirmText: '我已知晓', confirmColor: '#16846B',
    success: result => resolve(result.confirm === true), fail: () => resolve(false),
  })),
  storageError: () => uni.showToast({ title: '确认记录未保存，下次打开可能再次提示', icon: 'none' }),
})
export const showAnnouncements = controller.show
export const hideAnnouncements = controller.hide
export const readyAnnouncements = controller.ready
