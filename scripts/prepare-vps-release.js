const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const release = process.argv[2];
const backup = process.argv[3];
if (!release || !backup) throw new Error('Usage: prepare-vps-release.js <release-dir> <backup-dir>');
const processInfo = JSON.parse(execFileSync('pm2', ['jlist'], { encoding: 'utf8' }))
  .find(process => process.name === 'kudo-beta');
if (!processInfo) throw new Error('kudo-beta process not found');
const previous = processInfo.pm2_env;
const current = previous.pm_cwd;
const config = cwd => ({ apps: [{
  name: 'kudo-beta',
  script: previous.pm_exec_path,
  args: previous.args,
  cwd,
  exec_mode: 'fork',
  instances: 1,
  env: { ...previous.env, NODE_ENV: 'production' },
}] });
const rollbackPath = path.join(backup, 'rollback.config.json');
if (fs.existsSync(rollbackPath)) throw new Error('Rollback config already exists');
fs.writeFileSync(rollbackPath, JSON.stringify(config(current), null, 2), { mode: 0o600 });
fs.copyFileSync(path.join(current, '.env.local'), path.join(release, '.env.local'));
fs.chmodSync(path.join(release, '.env.local'), 0o600);
const uploads = path.join(current, 'public', 'uploads');
fs.mkdirSync(uploads, { recursive: true });
fs.symlinkSync(uploads, path.join(release, 'public', 'uploads'), 'dir');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if (hash(path.join(current, 'package-lock.json')) === hash(path.join(release, 'package-lock.json'))) {
  execFileSync('cp', ['-a', path.join(current, 'node_modules'), path.join(release, 'node_modules')]);
  console.log('Copied identical dependencies; production modules unchanged.');
} else {
  execFileSync(previous.pm_exec_path, ['ci', '--no-audit', '--no-fund'], { cwd: release, stdio: 'inherit' });
}
fs.writeFileSync(path.join(release, 'ecosystem.release.json'), JSON.stringify(config(release), null, 2), { mode: 0o600 });
console.log('Release prepared; previous deployment retained for rollback.');
