// Generate the standalone HTML with node scripts/portable.cjs first.
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const path=resolve(__dirname,'../../../BREWMENTARY-50K.html')
import('./continuity.mjs').then(({check})=>check(pathToFileURL(path).href))
 .catch(error=>{console.error(error);process.exitCode=1})
