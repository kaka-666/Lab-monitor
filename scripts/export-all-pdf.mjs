/**

 * 导出 docs 下全部 .md 为 PDF（+ pinia 打印版 HTML）

 */

import { spawn } from 'node:child_process'

import { readdirSync } from 'node:fs'

import { dirname, join, resolve } from 'node:path'

import { fileURLToPath } from 'node:url'



const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const scripts = join(root, 'scripts')

const docsDir = join(root, 'docs')



function run(nodeArgs) {

  return new Promise((resolvePromise, reject) => {

    const child = spawn(process.execPath, nodeArgs, { cwd: root, stdio: 'inherit', shell: false })

    child.on('close', (code) => (code === 0 ? resolvePromise() : reject(new Error(`exit ${code}`))))

  })

}



const mdFiles = readdirSync(docsDir)

  .filter((f) => f.endsWith('.md'))

  .sort()



const jobs = [[join(scripts, 'export-pinia-pdf.mjs')], ...mdFiles.map((f) => [join(scripts, 'md-to-pdf.mjs'), `docs/${f}`])]



console.log('[export-all-pdf] 将导出:', mdFiles.join(', '))

console.log('[export-all-pdf] 开始…\n')



for (const args of jobs) {

  await run(args)

  console.log('')

}



console.log('[export-all-pdf] 完成。PDF 在 docs/ 目录。')

console.log('若某 PDF 被占用无法覆盖，请关闭阅读器后重跑，或:')

console.log('  node scripts/md-to-pdf.mjs docs/xxx.md -export')


