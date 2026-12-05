const fs = require('node:fs')
const path = require('node:path')
require('./prepare-local-config.cjs')
const target = 'cloudfunctions/payment-notify'
fs.mkdirSync(target, { recursive: true })
for (const name of ['users.js', 'membership.js', 'payment.js', 'local-config.json']) {
  fs.copyFileSync(path.join('cloudfunctions/ledger', name), path.join(target, name))
}
console.log('支付通知云函数已准备，服务端密钥需在云端环境变量中配置。')
