# Changelog

## [Unreleased]

### Breaking changes

- Require the last nonblank CLI output line to contain the JSON result.
  Send trailing progress to stderr. Earlier successes can no longer hide
  a malformed result. Parse just the final line to avoid allocating a list
  of every progress message.
- Fail validation on errors and on warnings with `deny-warnings: true`,
  even if a custom CLI claims success. Only successful requested builds
  publish archive outputs. Consume `diagnostics-json` on failures.

### Fixed

- Enforce the 16 MiB per-stream CLI output limit before retaining data,
  stop capture on overflow and assemble each stream once.
- Escape links, images and HTML in job summaries. Structured diagnostics
  and annotations keep their original content.

## [6.0.0] - 2026-12-16

### Security

- Keep download credentials out of CLI and archive extraction environments.
  Escape log line breaks and reject multiline PATH entries.

### Breaking changes

- Use Bundle CLI 0.6.0 with Core 0.5.0 and Cedar 4.15.0. Rebuild and re-sign
  format 2 archives before deploying REST 0.5.0. Use single-line paths and
  run custom validation binaries without GitHub credentials.

## [5.0.0] - 2026-12-16

### Breaking changes

- Default to Bundle CLI 0.5.0 with Core 0.4.1 and Cedar 4.15.0. Pin a reviewed
  v5 commit and rebuild and re-sign archives before deploying REST 0.4.0.

### Changed

- Pin the Bundle release source, setup-node and rust-toolchain to reviewed commits.

## [4.0.0] - 2026-11-25

### Breaking changes

- Default to Bundle CLI 0.4.0 and verify its published native binaries. Pin
  workflows to v4, then rebuild and re-sign archives for REST 0.3.0.

### Security

- Enforce the 128 MiB release download limit while streaming, including responses
  without a Content-Length header. Oversized transfers stop before extraction.

### Fixed

- Extract verified ZIP releases on Windows using the two-path .NET ZIP API
  supported by Windows PowerShell.

## [3.0.0] - 2026-10-03

### Breaking changes

- Default to Bundle CLI 0.3.0, Core 0.3.0, and Cedar 4.13.0. Rebuild and re-sign
  archives for consumers requiring these exact generator versions. Manifest
  format 2 and label syntax are unchanged; see [MIGRATION.md](MIGRATION.md).

### Changed

- Refresh Rust toolchain action pins and the artifact-upload example. Verify
  Bundle 0.3.0 release source, native archives, and published downloads on all platforms.

## [2.0.0] - 2026-09-06

### Breaking changes

- Default to Bundle CLI 0.1.0, declared resource-type/attribute ownership, and
  format 2 bundles. Migrate label rules, rebuild archives, and re-sign them.
- Reject path-prefixed checksum aliases; require exact flat asset filenames.
- Verify the immutable Bundle 0.1.0 release source, native archive installer, and
  actual published downloads on all four runner platforms. See
  [MIGRATION.md](MIGRATION.md).
