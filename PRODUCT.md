# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Backend developers evaluating how to keep a sensitive field out of a shared database record. A reader should be able to follow a single value through a write and a read without knowing the example application.

## Product Purpose

Señuelo is a field encryption library. An application can keep a random reference in a business record while storing the encrypted value elsewhere. Developers can encrypt a sample email, inspect each stored row, recover the address with an application key and copy a runnable example for their language.

## Positioning

Señuelo encrypts the original value alongside fictional values called decoys. The reader needs the key, reference, field context and configured decoy count. A successful read returns only the original. The application controls access and manages its own keys.

## Operating Context

The browser example uses synthetic data and a temporary key. The guides cover JavaScript, Python, Rust, the command line, C, SQLite and PostgreSQL. Install instructions distinguish the source revision, library tag, CLI version and record format.

## Capabilities and Constraints

- The separate-row layout stores one encrypted row per value. The packed layout stores a single record. Name the layout used by an example.
- Current source supports v1 and v2. The fixed-count v1 format uses three decoys. The configurable v2 format allows 1 to 255.
- A reference locates data. It grants no permission. A failed check must not return a value.
- The project is in alpha. Describe what the example demonstrates and link to the documented limitations. Do not claim independent validation, extra security from decoys or suitability for production data.

## Brand Commitments

Keep the name Señuelo and its existing palette. Use plain language and name each action, input and result. Explain any identifier where it first appears.

## Evidence on Hand

- [Origins and changes since Figure 5 of the original essay](docs/prior-art.md#from-three-tables-to-a-computed-lookup)
- [JavaScript example](site/phone.mjs) and [browser demo](site/src/demo.ts)
- [SQLite tutorial](docs/wiki/Getting-started.md) and [PostgreSQL permissions example](crates/senuelo-postgres/examples/permissions.rs)
- [Specification](SPEC.md), [limits](docs/threat-model.md) and [release readiness](PRODUCTION_READINESS.md)

## Product Principles

- Let a developer check a claim with a working example.
- Distinguish what a database stores from what an authorized application returns.
- Use fictional data. Keep edits, references and temporary keys out of links, logs and downloadable examples.
- Explain the operational cost and limitations wherever a reader makes a deployment decision.

## Accessibility & Inclusion

The public site supports keyboard use, reduced motion, forced colors, enlarged text and narrow screens. Keep the main explanation, source examples and document links readable without JavaScript.
