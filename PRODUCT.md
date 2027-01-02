# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: a backend developer** deciding how to keep a sensitive field out of reports, exports or queue payloads. Their service must recover the original later, while other systems can work with an ID. They are weighing Señuelo against encrypting one column or using a separate vault. They need to see who can read the value, what it costs and where the protection stops.

**Secondary:**
- Security reviewers who judge the claims against the [threat model](docs/threat-model.md) and [limits](SPEC.md#84-limits).
- Implementers who build a compatible reader or writer from the [specification](SPEC.md) and [test vectors](vectors/v2.json).

## Product Purpose

Señuelo is database field encryption. It puts a random reference on the application row and encrypts the value alongside decoys in a separate table. An authorized worker recovers the value with a key kept outside the database.

It exists so that routine work can carry an ID and leave the sensitive value behind. Support retries a text with order 84, Finance counts the $120 sale, and only the notification worker reads the phone number.

Success during the alpha means developers understand it without help. The [planned test](PRODUCTION_READINESS.md#next-customer-test) gives five backend developers five minutes from the homepage with no coaching. Four of five should recover the value, explain what stays in the export and reproduce the result locally. The test has not been run.

## Positioning

The application recovers a field locally from a reference, with the reference and encrypted rows committed in one database transaction. It needs no separate vault service. The position of the original among its decoys is encrypted too.

State the alternatives fairly. One encrypted column costs less and is often enough. A vault can authorize each lookup in a separate service. Decoys have no proven confidentiality gain over encrypting one padded value.

## Operating Context

- **Evaluation:** a developer runs order 84 in the browser, then gets the same five lines from `node workflow.mjs order`. The browser demo needs no account or setup and sends no text.
- **Adoption:** JavaScript, Python, Rust, C and a shell command, with adapters for SQLite and PostgreSQL. The CLI runs on macOS and Linux.
- **Public surfaces:** the landing page, guides and specification on GitHub Pages, the GitHub README and wiki, and an offline specification kit.
- **Six presets:** pickup alerts, supplier payments, membership checks, credential rotation, deployments and email delivery. Order 84 comes first.
- **Project model:** MIT-licensed. There is no checkout, hosted service or Señuelo account.

## Capabilities and Constraints

- **Status:** alpha. The protocol awaits independent review. Use synthetic data until the protocol and the deployment have been reviewed.
- **Record formats:** v1 always uses three decoys. v2 allows 1 to 255. Tagged libraries at `v1.0.0` support v1, and `main` supports both. Software releases and record formats have separate version numbers.
- **Layouts:** packed records or separate rows. Every read checks the full group and returns only the original. If any entry is missing or fails verification, it returns nothing.
- **Limits to state plainly:** each value holds up to 253 bytes. Searching by the protected value needs a separate index. Counts, sizes and public fields stay visible. Live queries can reveal groups, and restoring an older backup can bring back an old value.
- **The application owns** authorization, key storage and rotation, and backup consistency.
- **Terms:** follow the [glossary](GLOSSARY.md). Keep the application ID, reference, lookup token and key distinct. A reference grants no access. A decoy never receives a message.

## Brand Commitments

- **Name:** Señuelo in prose, `senuelo` in code, paths and package names. It means “decoy”.
- **Language:** English for documentation, examples and identifiers.
- **Headline:** “Keep secrets out of reports and queues.”
- **Lead example:** order 84, the $120 sale and the phone number `+12025550142`.
- **Assets:** the [wave mark](docs/assets/senuelo.svg) and the etched duck pond. The ducks are an analogy, and choosing one never discloses its role. [DESIGN.md](DESIGN.md) holds the visual system.
- **Voice:** calm and exact. Name the person, the job and the value before the mechanism.

## Evidence on Hand

- [Six runnable presets](docs/wiki/Use-cases.md#run-the-six-presets) with fixed expected output, each including a wrong ID and a missing row.
- [Measured time and storage](docs/benchmarks.md) by layout, machine and decoy count.
- [Test vectors](vectors/v2.json), including the [separate row IDs](vectors/rows-v2.json).
- A [PostgreSQL permissions example](README.md#try-separate-postgresql-permissions) with separate writer, reporter and messenger logins.
- A [release review](PRODUCTION_READINESS.md) that records what was and was not checked.
- Ignacio Brasca’s 2018 essay and 2024 paper, credited as [design origins](docs/prior-art.md).

**Absent. Do not invent:** customers, testimonials, case studies, adoption figures, an independent audit or certification, and production performance data. Demand is unknown.

## Product Principles

1. **Show the job before the cryptography.** Start with who needs the value and who does not.
2. **State the limit beside the claim.** Recommend one encrypted column when it is enough.
3. **Let readers check it.** Every published result comes from a program they can run.
4. **Fail closed and say why.** Distinguish a rejected job, a wrong ID and a missing row, and give each a recovery step.
5. **Keep real data out.** Use synthetic values everywhere. Keep sample keys and edits out of URLs, logs and analytics.

## Accessibility & Inclusion

The site targets **WCAG 2.2 AA**. Conformance has not been audited, and screen readers and physical phones remain untested.

Keep the existing requirements: full keyboard use, reduced motion, forced colors, text at 200%, layouts from 320px wide, and readable guides and specification without JavaScript.
