<img src="docs/assets/senuelo.svg" alt="" width="80" height="80">

# senuelo

**Decoy-based field protection for relational databases.**

Señuelo is a protocol in development for protecting individual database fields. An application would store an opaque code word in a row and keep the encrypted value among decoys. Only an application with the master key should be able to resolve the reference.

[Architecture](docs/architecture.md) · [Development](CONTRIBUTING.md) · [Citation](CITATION.cff)

## One field, two customers

Two customers share a billing email. The application needs the address to send invoices. Someone reading the customer table should learn neither the address nor the fact that the customers share it.

| Customer | Email supplied to the application | Reference stored in the customer row |
| --- | --- | --- |
| 42 | `billing@example.org` | `k9Tx…` |
| 87 | `billing@example.org` | `Vm7q…` |

The design calls for a fresh code word on each write. The example abbreviates the references and shows the input for comparison. The customer table would store only the ID and reference.

## What the decoys add

The harder case is a copy of **every table**, including the one containing the protected values. The design goal is to make the real entry indistinguishable from the decoys that surround it. We call that group a *constellation*.

A static copy and a live query trace expose different information. The protocol will need to specify what each reveals and provide evidence for its guarantees.

## Implementation status

The planned Rust library will target SQLite first and PostgreSQL second. The protocol, storage format and public API are still under design. There is no production release.

Contributors can run the [workspace checks](CONTRIBUTING.md#local-checks) today.
