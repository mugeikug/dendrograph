// Draws a figure for every notation example in the guides and puts it next to the
// example: public/guide-figures/<section>-<n>.svg, drawn by the app's own renderer in
// headless Edge (so the text is measured with real fonts). Run after changing an
// example: `npm run guide:figures`. Windows only (it looks for Edge where Windows puts it).
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

const GUIDES = ['public/notation-guide.html', 'public/notation-guide.en.html']
const FIGURES = 'public/guide-figures'

/** The examples of one guide, section by section: one per tree (a wide gap puts two side
 *  by side in one box), named `<section id>-<n>`. Those of the section `sentence` are
 *  sentences (`parseSentence`), not trees. */
function examplesOf(html) {
  const list = []
  for (const section of html.matchAll(/<section class="entry" id="([^"]+)">([\s\S]*?)<\/section>/g)) {
    let n = 0
    for (const code of section[2].matchAll(/<div class="code">([\s\S]*?)<\/div>/g)) {
      for (const part of code[1].split(/ {4,}/)) list.push({ name: `${section[1]}-${++n}`, code: decode(part), ...(section[1] === 'sentence' && { sentence: true }) })
    }
  }
  return list
}

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

const examples = examplesOf(readFileSync(GUIDES[0], 'utf8'))
for (const guide of GUIDES.slice(1)) {
  if (JSON.stringify(examplesOf(readFileSync(guide, 'utf8'))) !== JSON.stringify(examples)) {
    console.error(`${guide} does not have the same examples as ${GUIDES[0]}.`)
    process.exit(1)
  }
}

execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.guide.config.ts', '--logLevel', 'warn'], { stdio: 'inherit' })
writeFileSync('dist-guide/examples.json', JSON.stringify(examples))

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.otf': 'font/otf' }
const server = createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '')
  // The bundled fonts, for figures drawn with \fontstyle.
  const path = rel.startsWith('fonts/') ? join('public', rel) : join('dist-guide', rel || 'index.html')
  try {
    const body = readFileSync(path)
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${server.address().port}/index.html`

const edge = ['ProgramFiles(x86)', 'ProgramFiles'].map((v) => process.env[v] && join(process.env[v], 'Microsoft/Edge/Application/msedge.exe')).find(Boolean)
const profile = mkdtempSync(join(tmpdir(), 'guide-figures-'))
const dom = await new Promise((resolve, reject) => {
  const child = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, '--virtual-time-budget=20000', '--dump-dom', url])
  let text = ''
  const timer = setTimeout(() => {
    child.kill()
    reject(new Error('Edge did not finish in time.'))
  }, 90_000)
  child.stdout.on('data', (d) => (text += d))
  child.on('error', reject)
  child.on('close', () => {
    clearTimeout(timer)
    resolve(text)
  })
})
server.close()
rmSync(profile, { recursive: true, force: true })

const json = /<script type="application\/json" id="out">([\s\S]*?)<\/script>/.exec(dom)?.[1]
if (!json) {
  console.error('The figure page produced nothing.')
  process.exit(1)
}
// A <script>'s text is dumped as is (not entity-escaped).
const figures = JSON.parse(json)
const missing = examples.filter((e) => !figures[e.name])
if (missing.length) {
  console.error(`No figure for: ${missing.map((e) => e.name).join(', ')}`)
  process.exit(1)
}

mkdirSync(FIGURES, { recursive: true })
for (const file of readdirSync(FIGURES)) if (file.endsWith('.svg')) rmSync(join(FIGURES, file))
for (const { name } of examples) writeFileSync(join(FIGURES, `${name}.svg`), `<?xml version="1.0" encoding="UTF-8"?>\n${figures[name]}\n`)

// Put the figures right under each example's notation (replacing any from before).
for (const guide of GUIDES) {
  // (Line ends are taken as \n or \r\n alike: a figure left in place would be doubled.)
  let html = readFileSync(guide, 'utf8').replace(/\r?\n? *<div class="figure">[\s\S]*?<\/div>(?=\r?\n)/g, '')
  html = html.replace(/<section class="entry" id="([^"]+)">([\s\S]*?)<\/section>/g, (section, id, body) => {
    let n = 0
    const withFigures = body.replace(/( *)(<div class="code">([\s\S]*?)<\/div>)/g, (m, indent, codeDiv, code) => {
      const imgs = code.split(/ {4,}/).map(() => `<img src="guide-figures/${id}-${++n}.svg" alt="" loading="lazy">`)
      return `${indent}${codeDiv}\n${indent}<div class="figure">${imgs.join('')}</div>`
    })
    return section.replace(body, () => withFigures)
  })
  writeFileSync(guide, html)
}
console.log(`Drew ${examples.length} figures into ${FIGURES}/ and placed them in the guides.`)
