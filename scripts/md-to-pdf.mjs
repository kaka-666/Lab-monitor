/**
 * Markdown → HTML → PDF（Microsoft Edge headless）
 * 用法：node scripts/md-to-pdf.mjs docs/li-auto-interview-prep.md
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const mdArg = process.argv[2]
const outSuffix = process.argv[3] || ''
if (!mdArg) {
  console.error('用法: node scripts/md-to-pdf.mjs <path-to.md> [输出后缀如 -new]')
  process.exit(1)
}

const mdPath = resolve(root, mdArg)
if (!existsSync(mdPath)) {
  console.error('[md-to-pdf] 文件不存在:', mdPath)
  process.exit(1)
}

const base = basename(mdPath, '.md')
const htmlPath = join(dirname(mdPath), `_print-${base}.html`)
const pdfPath = join(dirname(mdPath), `${base}${outSuffix}.pdf`)

const css = `
  @page { size: A4; margin: 14mm 12mm; }
  body { font-family: "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 10.5pt; line-height: 1.5; color: #1e293b; max-width: 100%; }
  h1 { font-size: 16pt; border-bottom: 2px solid #0f766e; padding-bottom: 6px; }
  h2 { font-size: 13pt; color: #0f766e; margin-top: 1.2em; }
  h3 { font-size: 11.5pt; }
  table { border-collapse: collapse; width: 100%; font-size: 9pt; margin: 8px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; }
  code { background: #f1f5f9; padding: 1px 4px; border-radius: 3px; font-size: 9pt; }
  pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px; overflow-x: auto; font-size: 8.5pt; }
  blockquote { border-left: 4px solid #14b8a6; margin: 8px 0; padding: 4px 12px; background: #f0fdfa; }
  hr { border: none; border-top: 1px solid #e2e8f0; margin: 12px 0; }
`

const md = readFileSync(mdPath, 'utf8')
const body = marked.parse(md)
const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"/><title>${base}</title><style>${css}</style></head><body>${body}</body></html>`
writeFileSync(htmlPath, html, 'utf8')

const edgeCandidates = [
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
]

const edge = edgeCandidates.find((p) => existsSync(p))
if (!edge) {
  console.error('[md-to-pdf] 未找到 Edge，请打开 HTML 后 Ctrl+P:', htmlPath)
  process.exit(1)
}

const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/').replace(/ /g, '%20')
const args = ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, fileUrl]

console.log('[md-to-pdf] 生成:', pdfPath)
const child = spawn(edge, args, { stdio: 'inherit', windowsHide: true })

child.on('close', (code) => {
  try {
    if (existsSync(htmlPath)) unlinkSync(htmlPath)
  } catch {
    /* ignore */
  }
  if (code === 0 && existsSync(pdfPath)) {
    console.log('[md-to-pdf] 完成 ✓', pdfPath)
  } else {
    console.error('[md-to-pdf] 失败，退出码:', code)
    process.exit(code || 1)
  }
})
