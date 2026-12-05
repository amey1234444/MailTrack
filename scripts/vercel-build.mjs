import { spawnSync } from 'node:child_process';
import { writeSync } from 'node:fs';
import { validateEnvironment } from './config.mjs';
// Flush our own diagnostics before exiting, including when stdout is a build-log pipe.
const log = (message) => writeSync(1, `${message}\n`);
const scope = process.env.VERCEL_ENV === 'preview' ? 'Preview' :
  process.env.VERCEL_ENV === 'production' ? 'Production' : 'current';
log(`MailTrack deployment stage: configuration (${scope} environment)`);
const errors = validateEnvironment(process.env);
if (errors.length) {
  log('Deployment configuration errors:\n' + errors.map((e) => `- ${e}`).join('\n'));
  log(`Set the listed variables in Vercel Project Settings > Environment Variables for the ${scope} environment, then redeploy. Never paste secret values into build logs or chat.`);
  process.exit(1);
}
function run(stage, command, args) {
  log(`MailTrack deployment stage: ${stage}`);
  const result = spawnSync(command, args, { stdio: 'inherit', env: process.env });
  if (result.error || result.status !== 0) {
    const reason = result.error ? `could not start (${result.error.code || 'unknown error'})` :
      result.signal ? `terminated by ${result.signal}` : `exit code ${result.status}`;
    log(`MailTrack deployment failed at ${stage}: ${reason}. Review the preceding error output.`);
    process.exit(result.status || 1);
  }
  log(`MailTrack deployment completed stage: ${stage}`);
}
// Validate and compile before touching the database. Migration failure blocks release.
run('tests', 'npm', ['test']);
run('production build', 'npm', ['run', 'build']);
run('database migration', process.execPath, ['scripts/migrate.mjs']);
