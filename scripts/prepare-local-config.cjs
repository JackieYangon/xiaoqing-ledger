const fs = require('node:fs')
const args = process.argv.slice(2)
let mpMode, requireCloud = false
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--mp-mode' && !mpMode && ['dev', 'build'].includes(args[i + 1]))
    mpMode = args[++i]
  else if (args[i] === '--require-cloud' && !requireCloud) requireCloud = true
  else throw new Error('Usage: node scripts/prepare-local-config.cjs [--mp-mode dev|build] [--require-cloud]')
}
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const parts = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(version)
if (!parts) throw new Error('package.json version must be a semantic version')
const [major, minor, patch] = parts.slice(1).map(Number)
const versionCode = major * 10000 + minor * 100 + patch
if (minor > 99 || patch > 99 || !Number.isSafeInteger(versionCode) || versionCode > 2100000000)
  throw new Error('package.json version cannot be represented as a numeric versionCode')
const values = {}
if (fs.existsSync('.env.local')) {
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(XQ_APP_ID|XQ_CLOUD_ENV|XQ_AD_[A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) values[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}
// Keep an AppID entered in the local project when no environment value was supplied.
// An explicit empty environment value still resets the project to guest mode.
const localProject = fs.existsSync('project.config.json')
  ? JSON.parse(fs.readFileSync('project.config.json', 'utf8'))
  : {}
const localAppid = localProject.appid === 'touristappid' ? '' : (localProject.appid || '')
const appid = process.env.XQ_APP_ID ?? values.XQ_APP_ID ?? localAppid
const env = process.env.XQ_CLOUD_ENV || values.XQ_CLOUD_ENV || ''
const adMode = process.env.XQ_AD_MODE ?? values.XQ_AD_MODE ?? 'smart'
if (!['smart', 'managed'].includes(adMode)) throw new Error('Invalid XQ_AD_MODE')
const adSplash = process.env.XQ_AD_SPLASH_ENABLED ?? values.XQ_AD_SPLASH_ENABLED ?? 'false'
if (!['true', 'false'].includes(adSplash)) throw new Error('Invalid XQ_AD_SPLASH_ENABLED')
function adUnit(key) {
  const value = process.env[key] ?? values[key] ?? ''
  if (value && !/^adunit-[a-zA-Z0-9]+$/.test(value))
    throw new Error('Invalid advertisement unit ID for ' + key)
  return value
}
const adFormats = {
  custom: [
    'homePersonal', 'homeGroup', 'recordsMonth', 'recordsRange', 'recordsAll', 'recordsCalendar',
    'statsMonthExpense', 'statsMonthIncome', 'statsYearExpense', 'statsYearIncome',
  ],
  banner: [
    'aboutPersonal', 'aboutGroup', 'budgetPersonal', 'budgetGroup', 'categoriesExpense',
    'categoriesIncome', 'groupsPersonal', 'groupsGroup', 'recurringMonthly', 'recurringWeekly',
  ],
}
const adPlacements = {}
for (const [type, names] of Object.entries(adFormats)) {
  for (const name of names) {
    const key = 'XQ_AD_' + name.replace(/[A-Z]/g, '_$&').toUpperCase() + '_UNIT_ID'
    adPlacements[name] = { unitId: adUnit(key), type }
  }
}
// 兼容旧配置导出，旧广告位不作为新位置的默认值。
const adInterstitial = adUnit('XQ_AD_INTERSTITIAL_UNIT_ID')
const adCustom = adUnit('XQ_AD_CUSTOM_UNIT_ID')
const adHome = adUnit('XQ_AD_HOME_UNIT_ID')
const adAbout = adUnit('XQ_AD_ABOUT_UNIT_ID')
if (appid && !/^wx[0-9a-f]{16}$/.test(appid)) throw new Error('Invalid XQ_APP_ID format')
if (env && !/^[a-zA-Z0-9_-]+$/.test(env)) throw new Error('Invalid XQ_CLOUD_ENV format')
if (requireCloud && !appid) throw new Error('A configured mini-program AppID is required for production upload')
if (requireCloud && !env)
  throw new Error('XQ_CLOUD_ENV is required for production upload. Configure it in .env.local or the process environment and rebuild.')
function write(file, content) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content)
    fs.writeFileSync(file, content)
}
const manifest = JSON.parse(fs.readFileSync('src/manifest.template.json', 'utf8'))
const project = JSON.parse(fs.readFileSync('project.config.template.json', 'utf8'))
manifest.versionName = version
manifest.versionCode = String(versionCode)
manifest['mp-weixin'].appid = appid
project.appid = appid || 'touristappid'
if (mpMode) project.miniprogramRoot = `dist/${mpMode}/mp-weixin/`
else if (['dist/dev/mp-weixin/', 'dist/build/mp-weixin/'].includes(localProject.miniprogramRoot))
  project.miniprogramRoot = localProject.miniprogramRoot
// Parse all inputs before updating any local files.
write('src/manifest.json', JSON.stringify(manifest, null, 2) + '\n')
write('project.config.json', JSON.stringify(project, null, 2) + '\n')
write(
  'src/config/cloud.local.ts',
  '// Generated locally; do not commit.\nexport const CLOUD_ENV = ' + JSON.stringify(env) + '\n',
)
write('src/config/ads.local.ts', '// Generated locally; do not commit.\n' +
  'export const AD_MODE: string = ' + JSON.stringify(adMode) + '\n' +
  'export const AD_SPLASH_ENABLED: boolean = ' + adSplash + '\n' +
  'export const AD_PLACEMENTS = ' + JSON.stringify(adPlacements, null, 2) + ' as const\n' +
  'export const AD_CUSTOM_UNIT_ID = ' + JSON.stringify(adCustom) + '\n' +
  'export const AD_HOME_UNIT_ID = ' + JSON.stringify(adHome) + '\n' +
  'export const AD_INTERSTITIAL_UNIT_ID = ' + JSON.stringify(adInterstitial) + '\n' +
  'export const AD_ABOUT_UNIT_ID = ' + JSON.stringify(adAbout) + '\n')
write('cloudfunctions/ledger/local-config.json', JSON.stringify({ appid }, null, 2) + '\n')
console.log(
  appid && env
    ? 'Local deployment configuration prepared (identifiers hidden).'
    : 'Local preview configuration prepared. Configure XQ_APP_ID and XQ_CLOUD_ENV before production upload.',
)
