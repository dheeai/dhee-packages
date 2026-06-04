# Bundle + Runner Packaging

A bundle and its runner can ship in the same npm package, but they should stay
separate runtime layers.

## Rule

One package may contain both:

```text
@dhee_ai/fal-youtube-short-pack/
  bundle/
    bundle.json
    prompts/
    schemas/
  runners/
    fal-image/
      runner.json
      dist/index.js
```

Dhee should install them separately:

```text
bundle/              -> ~/.kshana/bundles/fal_youtube_short/
runners/fal-image/   -> ~/.kshana/runners/fal-image/
```

## Why

- The bundle is declarative: it describes the DAG.
- The runner is executable: it calls APIs, uses credentials, and writes files.
- One runner can be reused by many bundles.
- Bundles can swap providers by changing `runner.tool`.
- Dhee can validate missing runners and credentials before execution.

## Bundle Dependency

The bundle still declares the runner it needs:

```json
{
  "dependencies": {
    "runners": {
      "fal.image": ">=0.1.0"
    }
  }
}
```

## Credentials

Credentials belong to the runner, not the bundle.

For example, a fal.ai runner declares its required API key in `runner.json`:

```json
{
  "tool": "fal.image",
  "version": "0.1.0",
  "engineCompat": ">=0.1.0",
  "credentials": ["FAL_KEY"],
  "entry": "dist/index.js"
}
```

Before a run starts, Dhee validates the bundle's declared runner dependencies
against the installed runner manifests. If `fal.image` is required but `FAL_KEY`
is missing, the run should fail before executing any DAG node.

The key should be supplied by the host runtime:

- Desktop: stored in Settings or secure credential storage, then forwarded to
  the runner environment as `FAL_KEY`.
- CLI/dev: read from the shell environment or local `.env`.

The bundle should never contain API keys.

## Desktop Loading Plan

The desktop already sets bundle roots before loading `dhee-core`:

```text
DHEE_APP_BUNDLES_DIR   -> packaged app bundles
DHEE_USER_BUNDLES_DIR  -> user/community bundles
```

For runner packs, add the matching runner roots:

```text
DHEE_APP_RUNNERS_DIR   -> packaged app runners
DHEE_USER_RUNNERS_DIR  -> user/community runners
```

Bundle loading should stay read-only: list/resolve bundle metadata without
executing runner code. Runner discovery should happen in the main process before
the walker validates a run:

```text
load bundle metadata
discover installed runners
validate bundle.dependencies.runners
validate runner credentials
run DAG
```

For a combined npm package, the installer copies `bundleDir` to the user bundle
root and each `runnerDir` to the user runner root.

So the user gets one npm package for convenience, while Dhee keeps bundles and
runners cleanly separated at runtime.
