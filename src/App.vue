<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { initializeAuth, resumeSession } from '@/services/auth'
// #ifdef MP-WEIXIN
import { initializeMembership } from '@/services/membership'
import { checkSplashAd, stopSplashCheck } from '@/services/splash-ad'
initializeMembership()
onLaunch(checkSplashAd)
onHide(stopSplashCheck)
// #endif
onLaunch(initializeAuth)
onShow(resumeSession)
</script>
<style>
@import './styles/theme.css';
</style>
