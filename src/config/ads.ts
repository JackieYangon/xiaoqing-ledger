export { AD_HOME_UNIT_ID, AD_ABOUT_UNIT_ID, AD_INTERSTITIAL_UNIT_ID, AD_MODE } from './ads.local'
import { AD_HOME_UNIT_ID, AD_ABOUT_UNIT_ID, AD_INTERSTITIAL_UNIT_ID, AD_MODE } from './ads.local'
export const hasConfiguredAds = AD_MODE === 'managed' && !!(AD_HOME_UNIT_ID || AD_ABOUT_UNIT_ID || AD_INTERSTITIAL_UNIT_ID)
