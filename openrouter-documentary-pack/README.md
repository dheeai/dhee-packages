# @dhee_ai/openrouter-documentary-pack

Combined Dhee bundle + runner pack for creating a YouTube-style documentary
video from a topic, story, or research angle.

The package installs:

```text
bundle/                    -> DHEE_USER_BUNDLES_DIR/openrouter_youtube_documentary/
runners/openrouter-image/  -> DHEE_USER_RUNNERS_DIR/openrouter-image/
runners/openrouter-video/  -> DHEE_USER_RUNNERS_DIR/openrouter-video/
```

## What It Builds

The bundle plans a short documentary, creates keyframe images with OpenRouter
image generation, turns each segment into an OpenRouter video clip, and
concatenates the clips into:

```text
final/openrouter_documentary.mp4
```

The default structure is four eight-second 16:9 segments:

- opening hook
- context
- turning point
- takeaway

## Required Credential

Both included runners declare:

```text
OPENROUTER_API_KEY
```

Dhee Desktop should prompt for this value in the New Project readiness panel,
store it encrypted in `runnerCredentials`, and forward it into the runner
environment. The bundle and npm package do not contain API keys.

The New Project form exposes the model IDs as editable project inputs:

```text
Image Model = google/gemini-2.5-flash-image
Video Model = google/veo-3.1
```

Those defaults are only starting values. The user can enter any OpenRouter
image or video model supported by their account before creating the project.

Environment fallbacks are still supported for advanced installs:

```text
OPENROUTER_IMAGE_MODEL=google/gemini-2.5-flash-image
OPENROUTER_VIDEO_MODEL=google/veo-3.1
OPENROUTER_HTTP_REFERER=
OPENROUTER_APP_TITLE=Dhee
```

Per-node bundle config can also set `model`, which wins over the project input
and environment fallback.

## Notes

OpenRouter video generation is asynchronous and may spend credits. The video
runner polls until OpenRouter reports the job as completed, then downloads the
first returned clip URL into the Dhee project.

The bundle passes the generated image as a `first_frame` input to the video
runner. Model support for frame images varies; choose a video model that
supports `frame_images` when you want image-to-video continuity.

## Validation

Run from the repository root:

```sh
npm --workspace @dhee_ai/openrouter-documentary-pack test
```

Or inside this package:

```sh
npm test
```
