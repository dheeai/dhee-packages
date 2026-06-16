import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function dataUrlFor(text, mimeType = 'image/png') {
  return `data:${mimeType};base64,${Buffer.from(text).toString('base64')}`;
}

const pkg = readJson(join(root, 'package.json'));
assert.equal(pkg.name, '@dhee_ai/openrouter-documentary-pack');
assert.equal(pkg.version, '0.1.1');
assert.equal(pkg.license, 'Apache-2.0');
assert.equal(pkg.dhee?.type, 'bundle');
assert.equal(pkg.dhee?.bundleId, 'openrouter_youtube_documentary');
assert.equal(pkg.dhee?.bundleDir, './bundle');
assert.deepEqual(pkg.dhee?.runnerDirs, [
  './runners/openrouter-image',
  './runners/openrouter-video',
]);

const bundleDir = join(root, 'bundle');
const bundle = readJson(join(bundleDir, 'bundle.json'));
assert.equal(bundle.id, pkg.dhee.bundleId);
assert.equal(bundle.version, pkg.version);
assert.equal(bundle.displayName, 'OpenRouter Documentary');
assert.equal(bundle.goal, 'final_video');

const projectInputs = new Map(
  bundle.inputs
    .filter((input) => input.kind === 'project')
    .map((input) => [input.id, input]),
);
assert.equal(projectInputs.get('imageModel')?.field, 'imageModel');
assert.equal(projectInputs.get('imageModel')?.control, 'text');
assert.equal(projectInputs.get('imageModel')?.default, 'google/gemini-2.5-flash-image');
assert.equal(projectInputs.get('videoModel')?.field, 'videoModel');
assert.equal(projectInputs.get('videoModel')?.control, 'text');
assert.equal(projectInputs.get('videoModel')?.default, 'google/veo-3.1');

for (const tool of [
  'llm.generate',
  'openrouter.image',
  'openrouter.video',
  'ffmpeg.concat',
]) {
  assert.ok(bundle.dependencies?.runners?.[tool], `missing runner dependency ${tool}`);
}

for (const rel of [
  'prompts/research_brief.md',
  'prompts/documentary_plan.md',
  'prompts/narration_script.md',
  'prompts/segment_image_prompt.md',
  'prompts/segment_motion_prompt.md',
  'schemas/documentary_plan.schema.json',
]) {
  assert.ok(existsSync(join(bundleDir, rel)), `${rel} is missing`);
}

const openrouterImageNodes = bundle.nodes.filter((node) => node.runner?.tool === 'openrouter.image');
const openrouterVideoNodes = bundle.nodes.filter((node) => node.runner?.tool === 'openrouter.video');
assert.equal(openrouterImageNodes.length, 1);
assert.equal(openrouterVideoNodes.length, 1);
assert.equal(openrouterImageNodes[0].runner.config.modelInput, 'imageModel');
assert.equal(openrouterVideoNodes[0].runner.config.modelInput, 'videoModel');
assert.equal(openrouterImageNodes[0].runner.config.model, undefined);
assert.equal(openrouterVideoNodes[0].runner.config.model, undefined);
assert.equal(openrouterVideoNodes[0].runner.config.firstFrameInput, 'segment_image');
assert.equal(bundle.inputs.find((input) => input.id === 'imageModel')?.allowCustom, true);
assert.equal(bundle.inputs.find((input) => input.id === 'videoModel')?.allowCustom, true);

const imageRunnerDir = join(root, 'runners/openrouter-image');
const videoRunnerDir = join(root, 'runners/openrouter-video');
const imageManifest = readJson(join(imageRunnerDir, 'runner.json'));
const videoManifest = readJson(join(videoRunnerDir, 'runner.json'));
assert.equal(imageManifest.tool, 'openrouter.image');
assert.equal(videoManifest.tool, 'openrouter.video');
assert.deepEqual(imageManifest.credentials, ['OPENROUTER_API_KEY']);
assert.deepEqual(videoManifest.credentials, ['OPENROUTER_API_KEY']);

for (const runnerDir of [imageRunnerDir, videoRunnerDir]) {
  assert.ok(existsSync(join(runnerDir, 'dist/index.js')), `${runnerDir} missing dist/index.js`);
  const source = readFileSync(join(runnerDir, 'dist/index.js'), 'utf8');
  assert.doesNotMatch(source, /@dhee|dhee-core|src\/dag/);
}

const imageModule = await import('../runners/openrouter-image/dist/index.js');
const videoModule = await import('../runners/openrouter-video/dist/index.js');
assert.equal(imageModule.manifest.tool, 'openrouter.image');
assert.equal(videoModule.manifest.tool, 'openrouter.video');

const originalFetch = globalThis.fetch;
const envSnapshot = {
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  OPENROUTER_IMAGE_MODEL: process.env.OPENROUTER_IMAGE_MODEL,
  OPENROUTER_VIDEO_MODEL: process.env.OPENROUTER_VIDEO_MODEL,
};
let tempRoot;

try {
  tempRoot = mkdtempSync(join(tmpdir(), 'dhee-openrouter-doc-pack-'));
  writeFileSync(join(tempRoot, 'first-frame.png'), Buffer.from('fake-frame'));

  delete process.env.OPENROUTER_API_KEY;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    return new Response('{}');
  };

  const missingImageKey = await imageModule.runner.run({
    projectDir: tempRoot,
    node: {
      id: 'image',
      kind: 'stage',
      inputs: [],
      outputs: { format: 'image', pattern: 'assets/images/out.png' },
      runner: {
        tool: 'openrouter.image',
        config: {
          outputPath: 'assets/images/out.png',
          prompt: 'A documentary keyframe.',
          modelInput: 'imageModel',
        },
      },
    },
    inputs: { imageModel: 'google/gemini-2.5-flash-image' },
    log: () => {},
  });
  assert.deepEqual(missingImageKey, {
    ok: false,
    error: 'openrouter.image: missing OPENROUTER_API_KEY',
  });
  assert.equal(fetchCalls, 0);

  process.env.OPENROUTER_API_KEY = 'test-key';
  const imagePrepared = imageModule.prepareOpenRouterImageRequest({
    projectDir: tempRoot,
    node: {
      id: 'image',
      kind: 'stage',
      inputs: [],
      outputs: { format: 'image', pattern: 'assets/images/out.png' },
      runner: {
        tool: 'openrouter.image',
        config: {
          outputPath: 'assets/images/out.png',
          promptInput: 'segment_image_prompt',
          modelInput: 'imageModel',
          aspectRatio: '16:9',
          size: '1K',
        },
      },
    },
    inputs: {
      segment_image_prompt: 'A high-contrast documentary evidence wall.',
      imageModel: 'google/gemini-2.5-flash-image',
    },
    log: () => {},
  });
  assert.equal(imagePrepared.ok, true);
  assert.deepEqual(imagePrepared.value.body.image_config, {
    aspect_ratio: '16:9',
    image_size: '1K',
  });
  assert.deepEqual(imagePrepared.value.body.modalities, ['image', 'text']);

  const seedreamPrepared = imageModule.prepareOpenRouterImageRequest({
    projectDir: tempRoot,
    node: {
      id: 'image',
      kind: 'stage',
      inputs: [],
      outputs: { format: 'image', pattern: 'assets/images/out.png' },
      runner: {
        tool: 'openrouter.image',
        config: {
          outputPath: 'assets/images/out.png',
          prompt: 'A documentary keyframe.',
          model: 'bytedance-seed/seedream-4.5',
        },
      },
    },
    inputs: {},
    log: () => {},
  });
  assert.equal(seedreamPrepared.ok, true);
  assert.deepEqual(seedreamPrepared.value.body.modalities, ['image']);

  globalThis.fetch = async () =>
    new Response(JSON.stringify({
      id: 'or-image-1',
      choices: [
        {
          message: {
            images: [
              {
                type: 'image_url',
                image_url: { url: dataUrlFor('fake-png') },
              },
            ],
          },
        },
      ],
    }), { status: 200 });

  const imageResult = await imageModule.runner.run({
    projectDir: tempRoot,
    node: {
      id: 'image',
      kind: 'stage',
      inputs: [],
      outputs: { format: 'image', pattern: 'assets/images/out.png' },
      runner: {
        tool: 'openrouter.image',
        config: {
          outputPath: 'assets/images/openrouter.png',
          prompt: 'A documentary keyframe.',
          modelInput: 'imageModel',
        },
      },
    },
    inputs: { imageModel: 'google/gemini-2.5-flash-image' },
    log: () => {},
  });
  assert.equal(imageResult.ok, true);
  assert.equal(imageResult.outputPath, 'assets/images/openrouter.png');
  assert.ok(existsSync(join(tempRoot, imageResult.outputPath)));

  const videoPrepared = await videoModule.prepareOpenRouterVideoRequest({
    projectDir: tempRoot,
    node: {
      id: 'video',
      kind: 'stage',
      inputs: [],
      outputs: { format: 'video', pattern: 'videos/out.mp4' },
      runner: {
        tool: 'openrouter.video',
        config: {
          outputPath: 'videos/out.mp4',
          promptInput: 'segment_motion_prompt',
          firstFrameInput: 'segment_image',
          modelInput: 'videoModel',
          duration: 8,
          aspectRatio: '16:9',
          resolution: '720p',
          generateAudio: false,
        },
      },
    },
    inputs: {
      segment_motion_prompt: 'Slow investigative push-in across a desk.',
      segment_image: join(tempRoot, 'first-frame.png'),
      videoModel: 'google/veo-3.1',
    },
    log: () => {},
  });
  assert.equal(videoPrepared.ok, true);
  assert.equal(videoPrepared.value.body.aspect_ratio, '16:9');
  assert.equal(videoPrepared.value.body.generate_audio, false);
  assert.match(videoPrepared.value.body.frame_images[0].image_url.url, /^data:image\/png;base64,/);

  let videoFetchCall = 0;
  globalThis.fetch = async (url) => {
    videoFetchCall += 1;
    if (videoFetchCall === 1) {
      assert.equal(String(url), 'https://openrouter.ai/api/v1/videos');
      return new Response(JSON.stringify({
        id: 'job-1',
        polling_url: '/api/v1/videos/job-1',
        status: 'pending',
      }), { status: 202 });
    }
    if (videoFetchCall === 2) {
      assert.equal(String(url), 'https://openrouter.ai/api/v1/videos/job-1');
      return new Response(JSON.stringify({
        id: 'job-1',
        generation_id: 'gen-1',
        status: 'completed',
        unsigned_urls: ['/api/v1/videos/job-1/content?index=0'],
        usage: { cost: 0.25, is_byok: false },
      }), { status: 200 });
    }
    assert.equal(String(url), 'https://openrouter.ai/api/v1/videos/job-1/content?index=0');
    return new Response(Buffer.from('fake-mp4'), {
      status: 200,
      headers: { 'Content-Type': 'video/mp4' },
    });
  };

  const videoResult = await videoModule.runner.run({
    projectDir: tempRoot,
    node: {
      id: 'video',
      kind: 'stage',
      inputs: [],
      outputs: { format: 'video', pattern: 'videos/out.mp4' },
      runner: {
        tool: 'openrouter.video',
        config: {
          outputPath: 'videos/openrouter.mp4',
          prompt: 'Slow investigative push-in across a desk.',
          firstFramePath: join(tempRoot, 'first-frame.png'),
          modelInput: 'videoModel',
          duration: 8,
          aspectRatio: '16:9',
          resolution: '720p',
          generateAudio: false,
          pollIntervalMs: 1,
          maxPolls: 2,
        },
      },
    },
    inputs: { videoModel: 'google/veo-3.1' },
    log: () => {},
  });
  assert.equal(videoResult.ok, true);
  assert.equal(videoResult.outputPath, 'videos/openrouter.mp4');
  assert.ok(existsSync(join(tempRoot, videoResult.outputPath)));
} finally {
  globalThis.fetch = originalFetch;
  if (tempRoot) rmSync(tempRoot, { recursive: true, force: true });
  for (const [key, value] of Object.entries(envSnapshot)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

console.log('openrouter-documentary-pack package marker, bundle, runners, and mocked execution are valid.');
