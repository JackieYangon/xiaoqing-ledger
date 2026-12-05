<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { initializeAuth, resumeSession } from '@/services/auth'
// import { initializeMembership } from '@/services/membership'
import { showAnnouncements, hideAnnouncements } from '@/services/announcements'
onLaunch(initializeAuth)
onShow(resumeSession)
// onLaunch(initializeMembership) // 会员与自定义广告暂时停用。
onShow(showAnnouncements)
onHide(hideAnnouncements)
</script>
<style>
@import './styles/theme.css';
</style>
