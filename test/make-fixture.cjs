/**
 * Builds a browser fixture that loads client.js against the real DSH Markdown
 * stylesheet and the DOM shapes the chat produces. Open the printed HTML file in
 * Chromium (or run it headless with --dump-dom) and read the `#rtl-report`
 * element for computed direction, alignment, list/quote chrome and teardown.
 *
 * Usage:
 *   node test/make-fixture.cjs
 *   node test/make-fixture.cjs --out ./tmp/fixture --css /path/to/index-*.css
 *
 * Without --css, DSH_INSTALL_DIR (set by a running DSH profile) locates the
 * installed web frontend stylesheet.
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const args = process.argv.slice(2)
const option = (name) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

const pluginRoot = path.join(__dirname, '..')
const outDir = path.resolve(option('--out') ?? process.env.RTL_FIXTURE_DIR ?? path.join(os.tmpdir(), 'dsh-rtl-fixture'))

function findStylesheet() {
  const explicit = option('--css') ?? process.env.RTL_FIXTURE_CSS
  if (explicit !== undefined) {
    if (!fs.existsSync(explicit)) throw new Error(`stylesheet not found: ${explicit}`)
    return path.resolve(explicit)
  }
  const installDir = process.env.DSH_INSTALL_DIR
  if (installDir === undefined) {
    throw new Error(
      'Set DSH_INSTALL_DIR (the DSH CLI package directory) or pass --css <path>.\n'
      + 'Example: DSH_INSTALL_DIR="C:\\...\\app.asar\\dsh\\node_modules\\@deepseek-ai\\dsh" node test/make-fixture.cjs',
    )
  }
  const assets = path.join(installDir, '..', 'dsh-web-frontend', 'dist', 'assets')
  if (!fs.existsSync(assets)) throw new Error(`DSH web assets not found: ${assets}`)
  const candidates = fs.readdirSync(assets).filter(name => /^index-.*\.css$/u.test(name))
  if (candidates.length === 0) throw new Error(`no index CSS found in ${assets}`)
  return path.join(assets, candidates.sort().at(-1))
}

const stylesheet = findStylesheet()
fs.mkdirSync(outDir, { recursive: true })
fs.copyFileSync(path.join(pluginRoot, 'client.js'), path.join(outDir, 'client.js'))
fs.copyFileSync(stylesheet, path.join(outDir, 'app.css'))

const html = `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="./app.css">
<style>
:root{--dsw-alias-label-caption:#98a2b3;--dsw-alias-label-primary:#111;--dsw-alias-border-l2:#ddd}
body{font-family:sans-serif;margin:20px;width:600px}
</style>
</head><body>
<p id="outside-ar">نص عربي خارج المحادثة</p>
<div data-document-markdown class="_markdown_13jw0_5"><p id="doc-ar">نص عربي في معاينة المستند</p></div>
<div data-conversation-content>
  <div class="_markdown_13jw0_5" id="md-root">
    <p id="p-short-ar">مرحبا</p>
    <p id="p-short-en">Hello</p>
    <p id="p-ar">مرحبا بالعالم، هذه فقرة عربية كاملة.</p>
    <p id="p-en">Hello world, this paragraph is English only.</p>
    <p id="p-mixed">زيارة https://example.com للتفاصيل الكاملة</p>
    <p id="p-mixed-domain">زيارة example.com/docs للتفاصيل الكاملة</p>
    <h2 id="h-ar">عنوان عربي للقسم</h2>
    <ul id="ul-ar"><li id="li-ar">عنصر أول في القائمة</li><li>عنصر ثانٍ في القائمة</li></ul>
    <ol id="ol-ar"><li>أولاً</li><li>ثانياً</li></ol>
    <ul id="ul-mixed"><li id="uli-ar">عنصر عربي طويل جداً في القائمة</li><li id="uli-en">English item here</li></ul>
    <blockquote id="bq-ar"><p id="bq-p-ar">اقتباس عربي داخل الاقتباس.</p></blockquote>
    <blockquote id="bq-mixed"><p id="bq-ar-p">عربي داخل الاقتباس المختلط</p><p id="bq-en-p">English inside the mixed quote</p></blockquote>
    <div class="_tableScroll_13jw0_199 md-table-wide">
      <table><thead><tr><th id="th-ar">العمود</th><th>Column</th></tr></thead>
      <tbody><tr><td id="td-ar">قيمة عربية</td><td>value</td></tr></tbody></table>
    </div>
    <pre id="pre-code"><code>npm install مرحبا</code></pre>
    <p id="p-code">استخدم <code>npm install</code> ثم شغّل الأمر</p>
    <p id="p-num">الإصدار 2.5 متاح الآن</p>
    <p id="p-stream">Loading</p>
  </div>
  <div data-message-bubble id="bubble-ar" class="_bubble_1sgyj_1">رسالة المستخدم بالعربية</div>
  <div data-conversation-region="composer"><div data-lexical-editor="true" contenteditable="true" id="editor"></div></div>
</div>
<script>
window.requestAnimationFrame = function (callback) { callback(0); return 1 }
window.cancelAnimationFrame = function () {}
window.__cleanups = []
window.__ModuleLoader__ = {
  load(definition) {
    const instance = definition.factory(function require() { throw new Error('unexpected require') })
    window.__rtlPlugin = instance
    window.__rtlPlugin.apply({ effect(run) { window.__cleanups.push(run()) } })
  },
}
</script>
<script src="./client.js"></script>
<script>
function probe(id) {
  const element = document.getElementById(id)
  if (element === null) return { missing: true }
  const style = getComputedStyle(element)
  return {
    dir: element.getAttribute('dir'),
    marked: element.getAttribute('data-dsh-bidi'),
    direction: style.direction,
    textAlign: style.textAlign,
    paddingLeft: style.paddingLeft,
    paddingRight: style.paddingRight,
    marginLeft: style.marginLeft,
    marginRight: style.marginRight,
    borderRightWidth: style.borderRightWidth,
    borderLeftWidth: style.borderLeftWidth,
  }
}
function textBox(id) {
  const element = document.getElementById(id)
  const range = document.createRange()
  range.selectNodeContents(element)
  const text = range.getBoundingClientRect()
  const box = element.getBoundingClientRect()
  return {
    leftGap: Math.round(text.left - box.left),
    rightGap: Math.round(box.right - text.right),
    width: Math.round(box.width),
  }
}
document.getElementById('p-stream').textContent = 'نص تدفق جديد بالعربية'
queueMicrotask(function report() {
  const ids = ['p-short-ar','p-short-en','p-ar','p-en','p-mixed','p-mixed-domain','h-ar','ul-ar','li-ar','ol-ar','ul-mixed','uli-ar','uli-en','bq-ar','bq-p-ar','bq-mixed','bq-ar-p','bq-en-p','th-ar','td-ar','pre-code','p-code','p-num','p-stream','bubble-ar','outside-ar','doc-ar']
  const result = { probes: {}, boxes: {}, tableDirection: getComputedStyle(document.querySelector('table')).direction }
  for (const id of ids) result.probes[id] = probe(id)
  result.boxes['p-short-ar'] = textBox('p-short-ar')
  result.boxes['p-short-en'] = textBox('p-short-en')
  result.boxes['bq-en-p'] = textBox('bq-en-p')
  result.boxes['uli-en'] = textBox('uli-en')
  const inline = document.querySelector('#p-code code')
  result.inlineCode = { direction: getComputedStyle(inline).direction, unicodeBidi: getComputedStyle(inline).unicodeBidi }
  const editor = document.getElementById('editor')
  result.editor = { dir: editor.getAttribute('dir'), marked: editor.getAttribute('data-dsh-bidi') }
  const report = document.createElement('pre')
  report.id = 'rtl-report'
  report.textContent = JSON.stringify(result)
  document.body.appendChild(report)

  for (const cleanup of window.__cleanups) { if (typeof cleanup === 'function') cleanup() }
  const after = {
    pAr: { dir: document.getElementById('p-ar').getAttribute('dir'), marked: document.getElementById('p-ar').getAttribute('data-dsh-bidi') },
    pEn: { dir: document.getElementById('p-en').getAttribute('dir'), marked: document.getElementById('p-en').getAttribute('data-dsh-bidi') },
    styles: document.querySelectorAll('style[data-plugin-css]').length,
    markedCount: document.querySelectorAll('[data-dsh-bidi]').length,
  }
  const teardown = document.createElement('pre')
  teardown.id = 'rtl-teardown'
  teardown.textContent = JSON.stringify(after)
  document.body.appendChild(teardown)
})
</script>
</body></html>`

const fixture = path.join(outDir, 'fixture.html')
fs.writeFileSync(fixture, html, 'utf8')
console.log(`Fixtures written to ${outDir}`)
console.log(`Open: file:///${fixture.replace(/\\/gu, '/')}`)
console.log('Headless check: chrome --headless=new --dump-dom "<the URL above>" | findstr rtl-report')
