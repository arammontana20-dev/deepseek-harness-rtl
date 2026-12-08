const fs = require('node:fs')
const path = require('node:path')

// The direction heuristic is the part of client.js that can be tested without a
// browser: it is pure text analysis. The browser annotator is exercised by
// `npm run fixture` against a real Chromium page.
const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8')
const startMarker = '/* @bidi-core:start */'
const endMarker = '/* @bidi-core:end */'
const start = source.indexOf(startMarker)
const end = source.indexOf(endMarker)
if (start < 0 || end < 0) throw new Error('bidi core markers missing from client.js')
const core = source.slice(start + startMarker.length, end)
const { textDirection } = new Function(core + '\nreturn { textDirection };')()

const cases = [
  ['مرحبا بالعالم', 'rtl', 'pure Arabic'],
  ['هذه فقرة عربية تحتوي على كلمات كثيرة وبعض English words هنا', 'rtl', 'mostly Arabic with English'],
  ['The Arabic word مرحبا means welcome.', 'ltr', 'mostly English with Arabic'],
  ['Hello مرحبا', 'ltr', 'tie follows first strong (Latin)'],
  ['مرحبا Hello', 'rtl', 'tie follows first strong (Arabic)'],
  ['مرحبا Hello world', 'ltr', 'English-majority mixed sentence'],
  ['الإصدار 2.5 من التطبيق يعمل الآن', 'rtl', 'Arabic with numbers and punctuation'],
  ['١٢٣٤٥ ٦٧٨٩٠', 'ltr', 'Arabic-Indic digits are neutral'],
  ['زيارة https://example.com للتفاصيل', 'rtl', 'Arabic with a scheme URL'],
  ['زيارة example.com/docs للتفاصيل', 'rtl', 'Arabic with a bare domain'],
  ['https://example.com/docs', 'ltr', 'bare URL'],
  ['node.js', 'ltr', 'dotted token'],
  ['npm install && npm run build', 'ltr', 'code'],
  ['12345 !!! --- ...', 'ltr', 'neutral-only text'],
  ['', 'ltr', 'empty'],
  ['   ', 'ltr', 'whitespace'],
  ['שלום עולם', 'rtl', 'Hebrew'],
  ['Ｈｅｌｌｏ ｗｏｒｌｄ', 'ltr', 'fullwidth Latin'],
  ['😂😂😂', 'ltr', 'emoji only'],
  ['مرحبا 👋 Hello', 'rtl', 'Arabic with emoji and English'],
  ['استخدم npm install ثم شغّل الأمر', 'rtl', 'Arabic with inline code text'],
]

let failed = 0
for (const [input, expected, label] of cases) {
  const result = textDirection(input)
  const ok = result.direction === expected
  if (!ok) failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: expected ${expected}, got ${result.direction} (rtl=${result.rtl}, ltr=${result.ltr})`)
}
console.log(failed === 0 ? 'ALL PASS' : `${failed} FAILED`)
process.exit(failed === 0 ? 0 : 1)
