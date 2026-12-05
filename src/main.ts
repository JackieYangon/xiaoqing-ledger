import { createSSRApp } from 'vue'
import App from './App.vue'
import { readyAnnouncements } from '@/services/announcements'
export function createApp() {
  const app = createSSRApp(App)
  app.mixin({ onReady: readyAnnouncements })
  return {
    app,
  }
}
