import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CACHE_REPO = path.join(ROOT, '.cache', 'covpages');
const COVPAGES_COMMIT = 'd62d8f45d065f64ef61990ad6b2ff922af1d6d72';
const COVPAGES_BIN = process.env.COVPAGES_BIN || path.join(CACHE_REPO, 'bin', 'covpages.js');
const INPUT_FILE = process.env.COVPAGES_INPUT || path.join(ROOT, 'coverage', 'lcov.info');
const OUTPUT_DIR = process.env.COVPAGES_OUTPUT || path.join(ROOT, 'dist', 'covpages');
const BASE_URL = process.env.COVPAGES_BASE_URL || '/coding-pages/covpages/';

function run(cmd, args, opts = {}) {
  execFileSync(cmd, args, { stdio: 'inherit', ...opts });
}

function gitValue(args, fallback = '') {
  try {
    return execFileSync('git', args, { encoding: 'utf8', cwd: ROOT }).trim();
  } catch {
    return fallback;
  }
}

if (!fs.existsSync(INPUT_FILE)) {
  console.log('coverage/lcov.info not found — running `npm run test:coverage` first...');
  run('npm', ['run', 'test:coverage'], { cwd: ROOT });
}

if (!fs.existsSync(COVPAGES_BIN)) {
  fs.mkdirSync(path.dirname(CACHE_REPO), { recursive: true });
  if (!fs.existsSync(path.join(CACHE_REPO, '.git'))) {
    console.log(`Cloning yongjhih/covpages @ ${COVPAGES_COMMIT.slice(0, 10)} into .cache/covpages...`);
    run('git', ['init', CACHE_REPO]);
    run('git', ['remote', 'add', 'origin', 'https://github.com/yongjhih/covpages.git'], {
      cwd: CACHE_REPO,
    });
  }
  run('git', ['fetch', '--depth', '1', 'origin', COVPAGES_COMMIT], { cwd: CACHE_REPO });
  run('git', ['checkout', '--detach', COVPAGES_COMMIT], { cwd: CACHE_REPO });
  console.log('Installing and building covpages...');
  run('npm', ['ci'], { cwd: CACHE_REPO });
  run('npm', ['run', 'build'], { cwd: CACHE_REPO });
}

const sha = process.env.GITHUB_SHA || gitValue(['rev-parse', 'HEAD'], 'local');
const branch =
  process.env.GITHUB_REF_NAME || gitValue(['rev-parse', '--abbrev-ref', 'HEAD'], 'main');
const message =
  process.env.COVPAGES_MESSAGE || gitValue(['log', '-1', '--pretty=%s'], 'Update coverage report');
const author = gitValue(['log', '-1', '--pretty=%an'], 'coding-pages');

const args = [
  COVPAGES_BIN,
  'generate',
  '--input',
  INPUT_FILE,
  '--output',
  OUTPUT_DIR,
  '--commit',
  sha,
  '--branch',
  branch,
  '--message',
  message,
  '--author',
  author,
  '--repo',
  'yongjhih/coding-pages',
  '--title',
  'coding-pages Coverage',
  '--base-url',
  BASE_URL,
  '--save-raw',
];

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
console.log(`Generating covpages report -> ${path.relative(ROOT, OUTPUT_DIR)}`);
run('node', args, { cwd: ROOT });
