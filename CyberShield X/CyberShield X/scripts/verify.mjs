import { spawnSync } from 'node:child_process'
const npmCli = process.env.npm_execpath
if (!npmCli) throw new Error('Launch this script with npm run verify.')
for (const task of ['format:check', 'typecheck', 'lint', 'test', 'build']) {
  const result = spawnSync(process.execPath, [npmCli, 'run', task], { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
