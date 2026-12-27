# Action migration guide

## Unreleased CLI result validation

Custom CLI wrappers must write the complete JSON result as the last
nonblank stdout line. Send later logs to stderr. Return consistent errors
and warnings, and use `deny-warnings: false` only if warnings are acceptable.
Read archive outputs only after a successful build. Invalid results retain
structured diagnostics when available.

## Upgrading to v6

Pin the reviewed v6 release commit. Rebuild from format 2 source manifests
with Bundle CLI 0.6.0 and re-sign your archives before deploying REST 0.5.0.
The verifier checks Core 0.5.0 and Cedar 4.15.0. Action v5 keeps CLI 0.5.0.

Use single-line binary directory paths. The download token, `GITHUB_TOKEN`
and `GH_TOKEN` are omitted from the CLI and extractor environments. Move
authenticated setup steps outside custom validation executables.

## Upgrading to v5

Pin the action to the reviewed v5 release commit. Rebuild from format 2
source manifests and re-sign the archives before deploying REST 0.4.0.
The server checks Bundle 0.5.0, Core 0.4.1 and Cedar 4.15.0 exactly.
Action v4 continues to select Bundle CLI 0.4.0 by default.

## Upgrading to v4

Pin workflows to a reviewed v4 commit. The default Bundle CLI is now 0.4.0
with Core 0.4.0 and Cedar 4.15.0. Rebuild and re-sign existing policy archives
with these generator versions before deploying REST 0.3.0. Format 2 source
manifests and declared label targets can be reused.

## Action v3 migration

Action v3.0.0 defaults to Bundle CLI 0.3.0, Core 0.3.0, and Cedar 4.13.0.
Update workflow pins from v2 to a reviewed v3 commit. Existing v2 and v2.0.0
tags retain their CLI 0.1.0 default.

Rebuild and re-sign archives before using them with the updated REST server.
Archive generator versions must match the server's Bundle/Core/Cedar versions
exactly. Do not edit signed archives. Format 2 and declared label targets remain
unchanged. Cedar JSON consumers must accept array-valued `attr` for nested
`has` expressions. Invalid action applications remain validation errors even
though Cedar 4.13 classifies them as warnings; `deny-warnings` is not required
to reject them.

CI builds the immutable Bundle 0.3.0 release revision, tests native packaging,
and downloads the actual published CLI assets with checksum verification on
Linux x64/ARM64, macOS ARM64, and Windows x64. The v3 major release makes the
archive-compatibility change explicit; the existing v2 and v2.0.0 contracts
remain fixed.

## Previous action v2 migration

Action v2 defaults to Bundle CLI 0.1.0 and the coordinated Core 0.1.0 contract.
Upgrade Core, Bundle, REST, and downstream consumers together. Early releases
prioritize correctness and uniform contracts over compatibility.

Use a reviewed immutable action commit in protected workflows. `@v2` identifies
the new major release; `@v2.0.0` identifies this exact version.

### Labels and archives

Replace label rules with declared targets:

```json
{
  "target": {"resource_type": "App::Host", "attribute": "labels"},
  "field": "name",
  "patterns": [{"name": "prod", "regex": "^prod"}]
}
```

Each exact resource type and attribute tuple has one owner. Different types may
reuse attribute names. Core enforces scope during both application and sanitation;
policies must constrain resource types before trusting labels. Set bundle/module
manifests to format 2, rebuild archives, and re-sign. Old syntax and format 1 fail
validation clearly. Do not use old archives with the new CLI.

Checksum manifests now require flat, exact asset filenames. Path-prefixed legacy
aliases are rejected. Duplicate entries, checksum mismatches, unsupported runners,
and malformed CLI responses remain errors; warning policy is unchanged.

### Release verification

CI builds the immutable Bundle 0.1.0 release revision on Linux x64/ARM64, macOS
ARM64, and Windows x64. It runs validation/build scenarios and verifies native
archive packaging through the production installer using a local HTTP fixture.
A separate matrix downloads the actual published CLI assets, verifies checksums,
executes validation, and checks reuse of the installed binary on every platform.
For local development, build the same release source and supply `binary-path`.

Publish Core and Bundle 0.1.0 before action v2.

The default download uses the Bundle CLI 0.3.0 release assets. For local
development, pass `binary-path` pointing to a CLI built from the pinned release
revision. Core 0.3.0 keeps the strict HTTP JSON contract unchanged.
