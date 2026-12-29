# Choose decoys for a field

**Can I choose how many decoys to use?** The model allows other group sizes. [Wire format v1](https://blog.ignaciobrasca.com/senuelo/spec/#31-record-layout) requires exactly three decoys and one real value. Four slots give every reader a 1,188-byte record to check. Three is an interoperability choice. No evidence establishes an optimal count. [Wire format v2](https://blog.ignaciobrasca.com/senuelo/spec/#10-wire-format-v2) accepts **1 to 255 decoys**. Choose the count by passing that many alternatives to the writer.

## Choose a count

With two decoys, the real value has three possible positions. A write chooses one uniformly at random, then encrypts every value and its role separately. All three slots live together in a single 893-byte record. A read authenticates every slot, including those after the real one. Anyone holding that record can see how many slots it contains.

Every added decoy costs 296 bytes. At three decoys v2 stores 1,253 bytes including the reference and token. At seven it stores 2,437 bytes. In the [in-memory measurements](https://blog.ignaciobrasca.com/senuelo/#decoy-costs), median read time rose from 5.20 to 11.81 µs between these counts. The [full results](https://blog.ignaciobrasca.com/senuelo/spec/#107-measured-costs) include ranges and exclusions.

Pick the same count for fields that should blend together. If only priority orders get seven decoys, the record length identifies those orders. A larger group gives more possible positions. It does not establish stronger confidentiality.

[Try two decoys in JavaScript](https://blog.ignaciobrasca.com/senuelo/guides.html#configurable), [use the CLI](Command-line.md#choose-the-count) or [migrate a stored field](Storage.md#upgrade-a-field-to-v2).

## Generate the values

**Can someone copy my decoys?** Anyone can copy a literal from source. The [pickup worker example](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) generates decoys at write time. The generator can be public. Keep the live inputs, their roles and the key out of source and logs. A reader who sees all four plaintexts and recognizes three fakes could identify the real value by elimination.

If a ticket limits seats to rows A and B, choose all three decoys from those rows. Apply the field rules in your application before you call `seal`, which checks byte limits and [encrypts all four values](How-it-works.md). The fixed addresses in the [SQLite example](Getting-started.md) are for testing only.

## Define the rules for one field

1. List the public facts that constrain the field, such as ticket class and seat availability.
2. Describe how the application selects a value and how often each choice occurs. A preference for aisle seats can affect those frequencies.
3. Apply the same rules and preferences to the three decoys. Use the operating system's cryptographic random source for each draw.
4. Check each encoded value against the 253-byte limit. The wire format permits empty values and duplicates. Enforce any stricter field rules before calling `seal`.

## Try the 64-seat example

Run the [seat simulation](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/seat.rs) from a `v1.0.0` or `main` checkout.

```sh
cargo run --locked -p senuelo --example seat
```

```text
Verified one synthetic seat assignment.
```

```mermaid
flowchart TB
    Seats["Rows A to H, seats 1 to 8"] --> Draw["Draw with replacement"]
    Draw -->|"first draw"| Actual["Assignment"]
    Draw -->|"next 3 draws"| Decoys["Decoys"]
    Actual --> Seal["seal"]
    Decoys --> Seal
```

The simulation draws each label independently from all 64 seats and keeps duplicates. Suppose you could see the labels `A2`, `D4`, `A2` and `A2` in slot order with the roles hidden. Under the [simulation rules](https://github.com/Warkanlock/senuelo/blob/main/docs/decoys.md), each slot has a 1 in 4 chance of holding the assignment. The chance that the assignment is `A2` is 3 in 4 because it appears in three slots.

## Check the policy against your application

The example checks that you can recover the assigned seat. To [evaluate plausibility](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md#plausibility-is-a-separate-claim), compare real and synthetic values on an independent sample under the same public conditions. Record label frequencies, duplicate rates and relationships with other fields. Note which conditions you haven't tested.
