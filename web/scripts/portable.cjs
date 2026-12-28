/**
 * Run node scripts/portable.cjs in web/ after npm run build.
 * This reads only dist/ and creates BREWMENTARY-50K.html next to the repository.
 * The HTML can be opened via file:// in Chrome without a local server.
 */
const fs = require('node:fs')
const path = require('node:path')
const { build } = require('esbuild')

const dist = path.resolve(__dirname, '../dist')
const output = path.resolve(__dirname, '../../../BREWMENTARY-50K.html')
const read = name => fs.readFileSync(path.join(dist, name), 'utf8')
const manifest = JSON.parse(read('.vite/manifest.json'))
const types = {
  // The film soundtrack is multiplexed into documentary.mp4. Skip separate audio masters.
  m4a:'audio/mp4', mp4: 'video/mp4', webm: 'video/webm',
  vtt: 'text/vtt;charset=utf-8', woff2: 'font/woff2', woff: 'font/woff',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml',
  webp: 'image/webp', avif: 'image/avif', gif: 'image/gif',
  md: 'text/plain;charset=utf-8', txt: 'text/plain;charset=utf-8',
  json: 'application/json;charset=utf-8', csv: 'text/csv;charset=utf-8'
}

function assets() {
  const entries = {}
  for (const dir of ['edition', 'assets', 'fonts', 'images', 'data']) {
    const base = path.join(dist, dir)
    for (const item of fs.readdirSync(base, {recursive:true}).sort()) {
      const key = dir + '/' + item.replaceAll('\\', '/')
      const type = types[path.extname(key).slice(1).toLowerCase()]
      if (type && fs.statSync(path.join(dist,key)).isFile()) entries[key] = type
    }
  }
  for (const name of ['intro', 'intro-portrait', 'ending']) {
    for (const ext of ['jpg', 'mp4']) {
      if (!entries['edition/' + name + '.' + ext]) throw Error('Missing offline media: ' + name + '.' + ext)
    }
  }
  return entries
}

// Include styles from every reachable Vite chunk, including lazy imports.
function cssFor(entry, entries) {
  const visited = new Set()
  const files = new Set()
  function visit(key) {
    if (visited.has(key)) return
    visited.add(key)
    const chunk = manifest[key]
    for (const dep of chunk.imports || []) visit(dep)
    for (const file of chunk.css || []) files.add(file)
    for (const dep of chunk.dynamicImports || []) visit(dep)
  }
  visit(entry)
  return [...files].map(file => read(file).replace(/url\(\s*(['"]?)(.*?)\1\s*\)/g, (original, quote, url) => {
    if (/^(?:[a-z]+:|\/\/|#)/i.test(url)) return original
    const key = path.posix.resolve('/',path.posix.dirname(file),url.split(/[?#]/)[0]).slice(1)
    if (!entries[key]) throw Error('Missing CSS asset: ' + key)
    return 'url(./' + key + ')'
  })).join('\n')
}

async function bundle(entry, entries) {
  const result = await build({
    entryPoints:[path.join(dist,manifest[entry].file)],
    format:'iife', target:'es2021', bundle:true, write:false,
    define:{'import.meta.url':'location.href'},
    plugins:[{name:'offline',setup(plugin) {
      plugin.onLoad({filter:/\.js$/}, ({path:filename}) => ({
        // esbuild folds dynamic imports into this script. Disable the now redundant
        // Vite dependency preloads so they never request adjacent files on disk.
        contents:fs.readFileSync(filename,'utf8').replace(/__vite__mapDeps\(\[[\d,\s]*\]\)/g,'[]')
      }))
    }}]
  })
  const code = result.outputFiles[0].text
  if (code.includes('documentary.mp4') && !entries['edition/documentary.mp4']) {
    throw Error('Missing edition/documentary.mp4 in web/dist')
  }
  return 'applyStyles(' + JSON.stringify(cssFor(entry, entries)) + ');\n' + code
}

// This function runs inside the standalone document. Decode each requested file
// once, leave unused media encoded, and keep one Blob URL per path for seeking.
function runtime() {
  const nodes = new Map([...document.querySelectorAll('script[data-file]')].map(n=>[n.dataset.file,n]))
  const local = new Map()
  const base = new URL('.', location.href).href
  function resolveAsset(value) {
    if (typeof value !== 'string') return value
    const name = value.startsWith(base) ? value.slice(base.length) : value
    const key = name.replace(/^\.?\//,'').split(/[?#]/)[0]
    if (local.has(key)) return local.get(key)
    const node = nodes.get(key)
    if (!node) return value
    const source = node.textContent
    const parts = []
    if (typeof Uint8Array.fromBase64 === 'function') {
      parts.push(Uint8Array.fromBase64(source))
    } else {
      // Bound intermediate allocations on older browsers, especially for MP4.
      const length = 262144
      for (let i=0; i<source.length; i+=length) {
        const string = atob(source.slice(i,i+length))
        const chunk = new Uint8Array(string.length)
        for (let j=0; j<string.length; j++) chunk[j] = string.charCodeAt(j)
        parts.push(chunk)
      }
    }
    const url = URL.createObjectURL(new Blob(parts,{type:node.dataset.mime}))
    local.set(key,url)
    nodes.delete(key)
    node.remove()
    return url
  }
  // React assigns image.src directly and uses attributes for other resources.
  // Wire both paths for media elements and dynamic source changes.
  for (const [prototype,prop] of [
    [HTMLImageElement.prototype,'src'], [HTMLMediaElement.prototype,'src'],
    [HTMLVideoElement.prototype,'poster'], [HTMLSourceElement.prototype,'src']
  ]) {
    const desc = Object.getOwnPropertyDescriptor(prototype,prop)
    if (desc?.configurable && desc.set) Object.defineProperty(prototype,prop,{
      ...desc, set(value) {desc.set.call(this,resolveAsset(value))}
    })
  }
  const set = Element.prototype.setAttribute
  Element.prototype.setAttribute = function(name,value) {
    if (typeof value === 'string' && ['src','poster','href'].includes(name)) {
      if (value.startsWith('./analysis.html')) value='?analysis'+value.slice('./analysis.html'.length)
      else value=resolveAsset(value)
    }
    return set.call(this,name,value)
  }
  const get = window.fetch.bind(window)
  window.fetch = (url,...options) => get(resolveAsset(url),...options)
  const replace = history.replaceState.bind(history)
  history.replaceState = (data,title,url) => {
    try {return replace(data,title,url)}
    catch (error) {
      // Some file: browsers prohibit rewriting the simulator's query string.
      if (error.name !== 'SecurityError' || location.protocol !== 'file:') throw error
    }
  }
  return css => {
    const sheet = document.createElement('style')
    sheet.textContent = css.replace(/url\((\.\/[^)]+)\)/g, (_,url)=>'url('+resolveAsset(url)+')')
    document.head.append(sheet)
  }
}

async function main() {
  const entries = assets()
  const mainPage = await bundle('index.html', entries)
  const analysis = await bundle('analysis.html', entries)
  const script = [
    'const applyStyles=(' + runtime.toString() + ')();',
    'if(new URLSearchParams(location.search).has("analysis") || /^#(cover|race|dna|formula|simulator|illusion|epilogue|story)$/.test(location.hash)){',
    analysis, '}else{', mainPage, '}'
  ].join('\n')
  // Stream the binary payloads as inert blocks. Neither Node nor the browser
  // needs to parse a single 100 MB JavaScript string or a gigantic JSON object.
  const header = read('index.html').split('</head>')[0]
    .replace(/<link\b[^>]*>/gi,'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    .replace(/<meta property="og:image"[^>]*>/gi,'')
  const fd = fs.openSync(output,'w')
  try {
    fs.writeFileSync(fd,header+'</head><body><div id="root"></div>\n')
    for (const [name,type] of Object.entries(entries)) {
      const label = name.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
      fs.writeFileSync(fd,'<script type="application/octet-stream" data-file="'+label+'" data-mime="'+type+'">')
      fs.writeFileSync(fd,fs.readFileSync(path.join(dist,name)).toString('base64'))
      fs.writeFileSync(fd,'</script>\n')
    }
    fs.writeFileSync(fd,'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script></body></html>')
  } finally {fs.closeSync(fd)}
  console.log(output,fs.statSync(output).size,'bytes',Object.keys(entries).length,'assets')
}

if (require.main === module) main().catch(error=>{console.error(error);process.exitCode=1})
