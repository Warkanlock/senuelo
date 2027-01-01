# Why use decoys?

For application choices, start with [Choosing decoys](wiki/Choosing-decoys.md). This page uses a seat assignment to explain the [64-seat model](#a-decoy-model-for-64-seats). It assumes independent draws with replacement. [Check where that assumption stops](#where-the-model-stops) before applying it to real bookings.

A booking worker needs a seat assignment to print a ticket. A queue can carry just the booking ID. The booking row holds a random reference, and the worker keeps its key outside the database.

The reference keeps the seat out of the booking row. **Decoys give the real seat several possible positions in the encrypted record.** Suppose the app assigns `B3` and supplies `C4`, `A2` and `D5` as decoys. Only `B3` reserves a seat.

1. Señuelo chooses a random position for `B3`. It encrypts each seat label together with its role in an equal-size entry.
2. A [database copy](threat-model.md#what-a-copy-reveals) shows four encrypted entries. Even if someone knows which entries belong to the booking, the copy carries no visible label for the assigned seat.
3. After authorization, the worker uses the key, booking context and reference to fetch the complete record. It verifies every entry and returns `B3`. A missing or damaged entry causes the read to fail, even if it held a decoy.

Choose decoys when you want to hide **which entry the app uses**. The protocol has no alert mechanism. A wrong key [fails the read](../SPEC.md#63-failure-behavior). For confidentiality alone, [one padded, authenticated ciphertext](../SPEC.md#1-scope) is simpler. Adding decoys increases [storage and processing costs](benchmarks.md#decoy-counts) without a claim of stronger encryption.

For new fields, choose [1 to 255 decoys](../SPEC.md#10-configurable-records). Three is an example. The count is public, so use a common count for fields that should look alike. With [separate rows](implementation-guide.md#share-a-table-of-encrypted-values), keep the count in the field policy. The worker derives an ID for each row and fetches the entire set.

## Automatic decoys

Give the writer one real value, a trusted field context and a key. Choose a profile and a public count for the field. Each write draws fresh decoys independently of the input. The reader uses the existing record format. For separate rows the reader also needs the configured count.

| Profile | Generated value | When to choose it |
| --- | --- | --- |
| `opaque` | 32 lowercase hexadecimal characters | A field that accepts arbitrary strings of this form |
| `email` | A random hexadecimal name at `example.invalid` | An address field that accepts a [reserved domain](https://www.rfc-editor.org/rfc/rfc2606.html#section-2) |
| `phone` | `+12025550100` through `+12025550199` | A phone field that accepts [fictional US numbers](https://www.nanpa.com/numbering/555-line-numbers) |

The default in JavaScript, Python and the CLI is three opaque decoys. Rust and C accept an explicit count and profile. The generators sample with replacement. The phone profile has 100 possibilities, so 101 decoys necessarily include repeats. A decoy can match the original. The encrypted role determines which value the service returns.

| Interface | Write one value with three generated phone decoys |
| --- | --- |
| [JavaScript rows](../site/src/sdk/README.md#generate-decoys-when-writing) | `encryptAuto(key, field, value, { profile: "phone" })` |
| JavaScript packed | `sealAutoV2(key, field, value, { profile: "phone" })` |
| [Rust packed](../crates/senuelo/examples/automatic.rs) | `key.seal_auto_v2(field, value, DecoyProfile::Phone, 3)?` |
| Rust rows | `Policy::new(3)?.seal_auto(&key, field, value, DecoyProfile::Phone)?` |
| [CLI](../cmd/senuelo/README.md#encrypt-one-value) | `senuelo spawn key shop/15/phone field 3 phone < value` |
| [Python](../bindings/python/README.md) | `api.seal_auto_v2(key, field, value, profile="phone")` |
| [C](../crates/senuelo-ffi/README.md) | `senuelo_v2_seal_auto` with `SENUELO_V2_PROFILE_PHONE` and count 3 |

To generate only the list, call `spawnDecoys({ profile: "email", count: 5 })` in JavaScript or `DecoyProfile::Email.spawn(5)?` in Rust. Keep the list out of logs and storage. For normal writes, let the writer handle it.

These [profiles](../SPEC.md#25-automatic-decoys) do not validate the input or model a customer population. A person who can see plaintext might recognize every generated address. If the application needs unique, available seats or realistic local phone numbers, use its own sampler and the explicit writer.

## A decoy model for 64 seats

Would the alternatives look plausible if someone saw the seat **labels** with the roles removed? That is a [different test](threat-model.md#plausibility-is-a-separate-claim) from inspecting an encrypted database copy. Here is a small case where we can calculate the answer.

The [seat example](../crates/senuelo/examples/seat.rs) uses three decoys. It simulates one assignment on a seating chart with rows A through H and columns 1 through 8. Each draw starts with all 64 seats available. No booking persists between draws. The public context identifies the simulation, draw and field. It gives no information about the chosen seat.

Run the example from the repository root.

```sh
cargo run --locked -p senuelo --example seat
```

## Sampling the field and its decoys

The application calls the same function four times. The first result is the assignment and the other three are decoys. Every call uses a fresh byte from the operating system. Each remainder modulo 64 has exactly four possible input bytes. For a uniform byte this gives every seat probability 1/64. Integer division by 8 selects the row and the remainder modulo 8 selects the column. Each label occupies two ASCII bytes.

The draws are independent and use replacement. Keep duplicates, including a decoy that matches the assignment. The example seals all four candidates and checks that opening the record returns the assigned seat.

## Why the positions are exchangeable

Consider an observer who sees the four seat labels in slot order, with no role markers. Assume independent uniform draws and an independent [uniform choice of the real position](../SPEC.md#52-placement).

Fix any ordered tuple of four labels, including tuples with repeats. For each possible position of the assignment, obtaining this tuple requires four specified independent draws. Its conditional probability is therefore $1/64^4$ for every position. Swapping positions leaves the distribution unchanged. Observing the tuple leaves each position with probability $1/4$ of holding the assignment.

For example, given `A2`, `D4`, `A2`, `A2`, each position has probability $1/4$ of being the assignment. The probability that the assigned label is `A2` is $3/4$ because it appears three times.

## Where the model stops

An occupied seat list, ticket class, seating preference or public link to another passenger can change the distribution. A venue enforcing unique bookings would need a model conditioned on availability. Matching the two-byte format would not establish exchangeability there.

The calculation applies only to this declared population and observation. The round trip checks functional behavior. It cannot validate a different application’s decoy distribution or establish the security of a database snapshot.
