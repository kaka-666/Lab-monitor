/**
 * 将 docs/pinia-stores-map-print.html 导出为 PDF（需本机 Microsoft Edge）
 * 用法：npm run export:pinia-pdf
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const htmlPath = join(root, 'docs', 'pinia-stores-map-print.html')
const pdfPath = join(root, 'docs', 'pinia-stores-map.pdf')

const edgeCandidates = [
  join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
]

const edge = edgeCandidates.find((p) => existsSync(p))
if (!edge) {
  console.error('[export-pdf] 未找到 Microsoft Edge，请手动打开 HTML 后 Ctrl+P 另存为 PDF：')
  console.error(htmlPath)
  process.exit(1)
}

if (!existsSync(htmlPath)) {
  console.error('[export-pdf] 缺少文件:', htmlPath)
  process.exit(1)
}

const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/').replace(/ /g, '%20')

const args = [
  '--headless=new',
  '--disable-gpu',
  '--no-pdf-header-footer',
  `--print-to-pdf=${pdfPath}`,
  fileUrl,
]

console.log('[export-pdf] 正在生成:', pdfPath)
const child = spawn(edge, args, { stdio: 'inherit', windowsHide: true })

child.on('close', (code) => {
  if (code === 0 && existsSync(pdfPath)) {
    console.log('[export-pdf] 完成 ✓')
  } else {
    console.error('[export-pdf] 失败，退出码:', code)
    console.error('可手动打开并打印为 PDF:', htmlPath)
    process.exit(code || 1)
  }
})
