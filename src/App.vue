<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app'
import { initializeAuth, resumeSession } from '@/services/auth'
// import { initializeMembership } from '@/services/membership'
onLaunch(initializeAuth)
onShow(resumeSession)
// onLaunch(initializeMembership) // 会员与自定义广告暂时停用。
</script>
<style>
@import './styles/theme.css';
</style>
