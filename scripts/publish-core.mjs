// Publishes dist-core/ to GitHub Pages under /core/v<version>/. A published version is
// never overwritten: tools that load it rely on the file staying the same.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import ghpages from 'gh-pages'
import { version } from '../dist-core/dendrograph-core.js'

if (/Dropbox|[A-Z]:[\\/]|#region/.test(readFileSync('dist-core/dendrograph-core.js', 'utf8'))) {
  console.error('The build contains local paths; not publishing.')
  process.exit(1)
}

const dest = `core/v${version}`
execFileSync('git', ['fetch', '-q', 'origin', 'gh-pages'])
const existing = execFileSync('git', ['ls-tree', '-r', '--name-only', 'origin/gh-pages', `${dest}/`], { encoding: 'utf8' })
if (existing.trim()) {
  console.error(`${dest} is already published. Raise the version in src/lib.ts first.`)
  process.exit(1)
}
// `add: true` keeps everything else on the branch (the app itself and /vsto/).
await ghpages.publish('dist-core', { dest, add: true, message: `Publish dendrograph-core v${version}` })
console.log(`Published ${dest}`)
