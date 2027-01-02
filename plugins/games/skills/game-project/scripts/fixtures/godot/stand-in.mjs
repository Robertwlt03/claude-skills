// Plays Godot for the tests of godot-check.mjs: prints one stored log per step. It reads which
// logs to print from STAND_IN, for example {"tests":"tests-failed.txt"}. No Godot is involved.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const args = process.argv.slice(2);
const plan = JSON.parse(process.env.STAND_IN ?? '{}');
const here = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

function stepOf() {
  if (args.includes('--import')) return 'import';
  return args.includes('-s') || args.includes('res://tests/run.tscn') ? 'tests' : 'run';
}

if (args.includes('--version')) {
  console.log(plan.version ?? '4.8.stable.official.0123456789');
} else {
  const step = stepOf();
  const text = here(plan[step] ?? `${step}-good.txt`);
  process.stdout.write(text);
  writeFileSync(args[args.indexOf('--log-file') + 1], text);
  const junit = args.find((arg) => arg.startsWith('-gjunit_xml_file='));
  if (junit && plan.junit) {
    writeFileSync(junit.replace('-gjunit_xml_file=res://', './'), here(plan.junit));
  }
  if (args.includes('-rd') && plan.junit) {
    const folder = `${args[args.indexOf('-rd') + 1].replace('res://', './')}/report_1`;
    mkdirSync(folder, { recursive: true });
    writeFileSync(`${folder}/results.xml`, here(plan.junit));
  }
  if (plan.hang === step) {
    // Like a launcher: the child keeps the output open after its parent was stopped.
    spawn(process.execPath, ['-e', 'setTimeout(() => {}, 15000)'], { stdio: 'inherit' });
    setInterval(() => {}, 1000);
  }
  else process.exitCode = plan.codes?.[step] ?? 0;
}
