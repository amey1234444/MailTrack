import { spawnSync } from 'node:child_process';
import { validateEnvironment } from './config.mjs';
const errors = validateEnvironment(process.env);
if (errors.length) {
  console.error('Deployment configuration errors:\n' + errors.map((e) => `- ${e}`).join('\n'));
  process.exit(1);
}
function run(stage, command, args) {
  console.log(`MailTrack deployment stage: ${stage}`);
  const result = spawnSync(command, args, { stdio: 'inherit', env: process.env });
  if (result.error || result.status !== 0) {
    console.error(`MailTrack deployment failed at ${stage}. Review the preceding error output.`);
    process.exit(result.status || 1);
  }
}
// Validate and compile before touching the database. Migration failure blocks release.
run('tests', 'npm', ['test']);
run('production build', 'npm', ['run', 'build']);
run('database migration', process.execPath, ['scripts/migrate.mjs']);
