const assert = require('node:assert/strict')
const ts = require('typescript'), fs = require('node:fs'), vm = require('node:vm')
const output = {}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/core/interstitial.ts','utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {exports: output, Promise})
let allowed = false, created = 0, shown = 0, loaded, error
const run = output.createStartupAd(() => { created++; return { onLoad(fn){loaded=fn}, onError(fn){error=fn}, onClose(){}, show(){shown++;return Promise.resolve()} } }, () => allowed)
run();assert.equal(created,0)
allowed=true;run();assert.equal(created,1)
allowed=false;loaded();assert.equal(shown,0)
allowed=true;run();run();loaded();assert.equal(shown,1)
let attempts=0
const failure=output.createStartupAd(()=>{attempts++;throw Error('unsupported')},()=>true)
failure();failure();assert.equal(attempts,1)
console.log('PASS interstitial: verified entitlement gate, hidden-page suppression, once-per-process and failure suppression')
