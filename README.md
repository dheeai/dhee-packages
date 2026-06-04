# dhee-packages

Public package workspace for Dhee bundles and integrations.

This repository contains distributable packages that can be installed by Dhee
Desktop or consumed by other Dhee tooling. Packages are intentionally portable:
they declare their Dhee metadata in `package.json`, keep bundle files inside the
package, and avoid importing private Dhee engine internals.

## Packages

| Package | Description |
| --- | --- |
| [`@dhee_ai/openrouter-documentary-pack`](./openrouter-documentary-pack) | Combined bundle + OpenRouter image/video runners for YouTube-style documentary videos. |
| [`@dhee_ai/youtube-short-bundle`](./youtube-short-bundle) | Dhee bundle for creating a 30-second vertical YouTube Short from a story or idea. |

## Requirements

- Node.js 20 or newer.
- npm 10 or newer.
- Dhee Desktop or a compatible Dhee runtime for executing bundles.

## Development

Validate all workspace packages:

```sh
npm test
```

Validate one package directly:

```sh
npm --workspace @dhee_ai/youtube-short-bundle test
```

Create a local tarball for the YouTube Short bundle:

```sh
npm run pack:youtube-short-bundle
```

Create a local tarball for the OpenRouter documentary pack:

```sh
npm run pack:openrouter-documentary-pack
```

## Package Contract

Each Dhee package should include:

- a package-level `package.json` with a `dhee` marker;
- a package-level `README.md`;
- a package-level `LICENSE`;
- validation coverage for package metadata and required bundle files.

Bundle packages should not depend on private application paths. They should
declare runner dependencies in the bundle manifest and let the host Dhee runtime
provide those runners.

## License

Apache-2.0. See [`LICENSE`](./LICENSE).
