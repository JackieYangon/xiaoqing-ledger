const cloud = require('wx-server-sdk')
const { createNotifyHandler } = require('./notify')
let localConfig = {}
try { localConfig = require('./local-config.json') } catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
}
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
exports.main = async (event) => createNotifyHandler(cloud.database({ throwOnNotFound: false }), {
  appid: process.env.XQ_APP_ID || localConfig.appid || '',
})(event)
