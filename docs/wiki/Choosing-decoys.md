# Choose decoys for a field

**Can I choose how many decoys to use?** The model allows other group sizes. [Wire format v1](https://blog.ignaciobrasca.com/senuelo/spec/#31-record-layout) requires exactly three decoys and one real value. Four slots give every reader a 1,188-byte record to check. Three is an interoperability choice. No evidence establishes an optimal count. More, fewer or configurable decoys require a [new wire version](https://blog.ignaciobrasca.com/senuelo/spec/#95-versioning).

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
