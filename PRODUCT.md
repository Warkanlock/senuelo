# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Backend developers evaluating how to keep a sensitive field out of a shared database record. A reader should be able to follow a single value through a write and a read without knowing the example application.

Security reviewers and implementers can follow the [threat model](docs/threat-model.md), [specification](SPEC.md) and [test vectors](vectors/v2.json).

## Product Purpose

Señuelo is a field encryption library. An application can keep a random reference in a business record while storing the encrypted value elsewhere. Developers can encrypt a sample email, inspect each stored row, recover the address with an application key and copy a runnable example for their language.

The [planned user test](PRODUCTION_READINESS.md#next-customer-test) gives five backend developers five minutes to inspect a row, recover the email, explain the database view and run the example. The target is four completions. The test has not run.

## Positioning

Señuelo encrypts the original value alongside fictional values called decoys. The reader needs the key, reference, field context and configured decoy count. A successful read returns only the original. The application controls access and manages its own keys.

## Operating Context

The browser example uses synthetic data and a temporary key. The guides cover JavaScript, Python, Rust, the command line, C, SQLite and PostgreSQL. Install instructions distinguish the source revision, library tag, CLI version and record format.

The [field explorer](site/src/lab.tsx) covers six background jobs. Keep those longer exercises available from the homepage and guides. The MIT-licensed project has no hosted account or checkout.

## Capabilities and Constraints

- The separate-row layout stores one encrypted row per value. The packed layout stores a single record. Name the layout used by an example.
- Current source supports v1 and v2. The fixed-count v1 format uses three decoys. The configurable v2 format allows 1 to 255.
- A reference locates data. It grants no permission. A failed check must not return a value.
- The project is in alpha. Describe what the example demonstrates and link to the documented limitations. Do not claim independent validation, extra security from decoys or suitability for production data.
- Each value holds up to 253 bytes. Searching by the value requires an index. Counts and sizes remain visible. Queries can reveal groups and a full restore can bring back old values.
- The application owns access control, key management, rotation and backup consistency. Use [glossary terms](GLOSSARY.md) to distinguish the application ID, reference, lookup token and key.

## Brand Commitments

Keep the name Señuelo and its existing palette. Use plain language and name each action, input and result. Explain any identifier where it first appears.

## Evidence on Hand

- [Origins and changes since Figure 5 of the original essay](docs/prior-art.md#from-three-tables-to-a-computed-lookup)
- [Email demo](site/src/email-demo.tsx) and [runnable examples](site/src/interfaces.ts)
- [Six job presets](docs/wiki/Use-cases.md#run-the-six-presets) and [measured time and storage](docs/benchmarks.md)
- [SQLite tutorial](docs/wiki/Getting-started.md) and [PostgreSQL permissions example](crates/senuelo-postgres/examples/permissions.rs)
- [Specification](SPEC.md), [limits](docs/threat-model.md) and [release readiness](PRODUCTION_READINESS.md)

Do not invent customers, testimonials, adoption figures, audit results or production performance data.

## Product Principles

- Let a developer check a claim with a working example.
- Distinguish what a database stores from what an authorized application returns.
- Use fictional data. Keep edits, references and temporary keys out of links, logs and downloadable examples.
- Explain the operational cost and limitations wherever a reader makes a deployment decision.

## Accessibility & Inclusion

Target WCAG 2.2 AA. Check 320 px layouts and 200% text. Full conformance and assistive technology testing remain unverified. The public site supports keyboard use, reduced motion, forced colors, enlarged text and narrow screens. Keep the main explanation, source examples and document links readable without JavaScript.
