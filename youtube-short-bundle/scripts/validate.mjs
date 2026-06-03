import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const packageJsonPath = join(root, 'package.json');
const pkg = readJson(packageJsonPath);

assert(pkg.name === '@dhee_ai/youtube-short-bundle', 'package name must be @dhee_ai/youtube-short-bundle');
assert(pkg.license === 'Apache-2.0', 'package license must be Apache-2.0');
assert(pkg.dhee?.type === 'bundle', 'package.json.dhee.type must be bundle');
assert(pkg.dhee?.bundleId === 'youtube_short_text_video', 'package.json.dhee.bundleId mismatch');
assert(pkg.dhee?.bundleDir === './bundle', 'package.json.dhee.bundleDir mismatch');

const bundleDir = join(root, 'bundle');
const bundleJsonPath = join(bundleDir, 'bundle.json');
assert(existsSync(bundleJsonPath), 'bundle/bundle.json is missing');

const bundle = readJson(bundleJsonPath);
assert(bundle.id === pkg.dhee.bundleId, 'bundle id must match package marker');
assert(bundle.displayName === 'YouTube Short', 'bundle must declare displayName for desktop picker');
assert(typeof bundle.summary === 'string' && bundle.summary.length > 0, 'bundle must declare summary');
assert(bundle.goal === 'final_video', 'bundle goal must be final_video');

for (const tool of ['llm.generate', 'ffmpeg.shot_clip', 'ffmpeg.concat']) {
  assert(bundle.dependencies?.runners?.[tool], `bundle must declare runner dependency ${tool}`);
}

for (const rel of [
  'prompts/hook.md',
  'prompts/script.md',
  'prompts/scenes_plan.md',
  'prompts/shot_breakdown.md',
  'schemas/scenes_plan.schema.json',
  'schemas/shot_breakdown.schema.json',
]) {
  assert(existsSync(join(bundleDir, rel)), `${rel} is missing`);
}

const shotNodes = bundle.nodes.filter((node) => node.runner?.tool === 'ffmpeg.shot_clip');
assert(shotNodes.length === 5, 'bundle must define five short-form shot clip nodes');
for (const node of shotNodes) {
  assert(node.runner.config.width === 1080, `${node.id} width must be 1080`);
  assert(node.runner.config.height === 1920, `${node.id} height must be 1920`);
  assert(node.runner.config.durationSec === 6, `${node.id} durationSec must be 6`);
}

console.log('youtube-short-bundle package marker and bundle files are valid.');
