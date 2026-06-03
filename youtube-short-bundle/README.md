# @dhee_ai/youtube-short-bundle

Portable Dhee bundle for creating a 30-second YouTube Short from a story or idea.

This package is distribution-only. Dhee Desktop installs the package, reads the
`dhee` marker from `package.json`, and copies `bundle/` into the user's bundle
directory:

```text
<DHEE_USER_BUNDLES_DIR>/youtube_short_text_video/
```

The bundle uses existing Dhee runners only:

- `llm.generate`
- `ffmpeg.shot_clip`
- `ffmpeg.concat`

It does not include a runner implementation and does not import Dhee engine
internals.

## Bundle Inputs

- `story_input`: the user's idea or story.
- `targetDuration`: fixed at 30 seconds for this first version.
- `style`: short-form visual style.
- `aspect`: fixed at 9:16.

## Output

The final video is written to:

```text
final/youtube_short.mp4
```

## Validation

Run the package validation from the repository root:

```sh
npm --workspace @dhee_ai/youtube-short-bundle test
```

Or run it inside this package:

```sh
npm test
```
