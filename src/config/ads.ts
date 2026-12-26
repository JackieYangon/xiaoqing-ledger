import { AD_MODE, AD_PLACEMENTS } from './ads.local'

export { AD_MODE, AD_PLACEMENTS }
export {
  AD_SPLASH_ENABLED,
  AD_CUSTOM_UNIT_ID,
  AD_HOME_UNIT_ID,
  AD_ABOUT_UNIT_ID,
  AD_INTERSTITIAL_UNIT_ID,
} from './ads.local'
export type AdPlacement = keyof typeof AD_PLACEMENTS
export const hasConfiguredAds =
  AD_MODE === 'managed' && Object.values(AD_PLACEMENTS).some(({ unitId }) => !!unitId)
