const fs = require('fs');
const vm = require('vm');
const { spawnSync } = require('child_process');

const files = ['server.js', 'public/app.js', 'public/script.js'];
let failed = false;

for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(result.stderr || result.stdout);
    console.error('Syntax check failed:', file);
  } else {
    console.log('Syntax OK:', file);
  }
}

try {
  const html = fs.readFileSync('public/index.html', 'utf8');
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!inlineScripts.length) throw new Error('No inline scripts found in public/index.html');
  inlineScripts.forEach((match, index) => {
    new vm.Script(match[1], { filename: `public/index.html:inline-script-${index + 1}` });
  });
  console.log('Syntax OK: public/index.html inline scripts');
} catch (error) {
  failed = true;
  console.error('HTML inline script check failed:', error.message);
}

if (failed) process.exit(1);
