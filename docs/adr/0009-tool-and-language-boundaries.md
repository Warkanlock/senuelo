# 0009. Separate the command, libraries and protocol in one repository

Accepted for main.

## Context

A developer evaluating the tool needs a command they can run. A service needs a library.
An independent implementation needs the byte layout and examples with known results.
The [age command](https://age-encryption.org/) links to a
[separate specification](https://age-encryption.org/v1).
[mkcert](https://mkcert.dev/) shows a command and its output before installation details.
[typage](https://github.com/FiloSottile/typage) documents installation and use for its runtime.
We adopt those entry points and keep one review and test pipeline.

## Decision

- Keep the normative [specification](../../SPEC.md) and [vectors](../../vectors/v1.json)
  at their existing paths. The [protocol guide](../../protocol/) packages them without a Rust dependency.
- Keep one implementation of the primitives in the Rust core. The database crates, C ABI
  and new Unix command depend on it. A Python binding calls the C ABI. Each entry point
  owns its installation instructions, runnable example and errors.
- The command operates on one synthetic field for interoperability checks.
  `senuelo keygen KEYFILE` creates a new owner-only 32-byte key.
  `senuelo seal KEYFILE CONTEXT DIR DECOY1 DECOY2 DECOY3` reads the value from
  standard input and each decoy from a file. It writes raw `code`, `token` and
  `record` files to a new owner-only directory.
  `senuelo open KEYFILE CONTEXT DIR` checks the token and authenticates the
  record before writing the original bytes to standard output. Context is public UTF-8.
  Refuse overwrites. Report failures without printing inputs.
- The directory exposes the association between code and record. Use synthetic data.
  Applications must separate these values as described in the specification.
  The directory is a local convention. It adds no wire format.

## Consequences

One change can update documentation, examples and tests together. Python needs a
matching native library. Separate repositories would allow independent releases
but would require cross-repository compatibility checks for each change.
The command and binding ship from main until a release includes them.
The v1 profile, existing Rust paths and C ABI stay unchanged.
