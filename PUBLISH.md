# Publishing dsh-search-mix

## First release

- [v0.1.0 on npm](https://www.npmjs.com/package/dsh-search-mix/v/0.1.0) published 2026-12-27 at 03:34 UTC.
- Minimum DSH version: 0.2.2-rc.5. Tested with 0.2.2-rc.5 and 0.3.0-rc.4.
- 20 tests passed; the 14-file tarball was verified against the public npm registry integrity. Its configuration UI and search provider selection were checked in isolated profiles, leaving the fetch provider unchanged.
- The npm package was installed by explicit version into a clean DSH 0.3.0-rc.4 profile; the installed manifest and composed profile were verified.
- No live third-party search API calls were made in release verification.

## Install the published package

```sh
dsh plugin --profile <profile> add dsh-search-mix@0.1.0
```

Unversioned installs may skip releases younger than 24 hours. See the README for provider selection and configuration; use a separate profile when testing.

## Community catalog submission

The public repository has the `dsh-plugin` topic and a `dsh.bundle` manifest. The [catalog submission PR #27011](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/27011) adds one YAML entry, using [the prepared entry](market/awesome-dsh-plugin-entry.yml). It is not a claim of catalog acceptance or official review.

The plugin queries selected sources concurrently (two slots by default), moving to the next source only when a source fails or returns no pages. It interleaves and deduplicates results, without promising to fill a unique-result quota or modifying the fetch provider.

After the catalog PR merges, the generated community catalog must refresh. Discover requires enabling the experimental index feature and adding an index source to the relevant DSH profile; it is not a default global index. A community index is published at `https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json`.

## Optional self-hosted index

[`market/index.json`](market/index.json) is a format-1 npm-backed index. Its release timestamp comes from the registry's `time["0.1.0"]` and its DSH engine requirement matches package.json. To use it, host the JSON over HTTPS and add its URL to a profile's Discover index sources. This repository does not host that optional index separately.

## Future releases

1. Update version and changelog; run `npm ci`, `npm test`, and `npm pack --dry-run`.
2. Inspect actual package contents for accidental private files or secrets.
3. Authenticate to npm and publish the intended version; complete security verification and verify the actual public version and integrity before announcing it.
4. Install the exact version in a clean profile. Verify localized configuration, persistence and search provider selection; use safe test inputs and distinguish mock searches from live provider checks.
5. Update the optional index using the registry's actual release timestamp, minimum supported DSH version, and the current description.
