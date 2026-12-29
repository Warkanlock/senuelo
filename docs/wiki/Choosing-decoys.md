# Choose decoys for a field

The application supplies three synthetic alternatives to `seal`. The core enforces byte limits and [encrypts all four values](How-it-works.md). The application defines which alternatives fit the field. The fixed email addresses in the [SQLite example](Getting-started.md) serve as test inputs.

## Define the rules for one field

1. Identify the public information that constrains the real value, such as ticket class and available seats.
2. Define how the application selects among valid values. Account for preferences that affect observed frequencies.
3. Apply the same constraints to the three alternatives. Use the operating system's cryptographic random source for random draws.
4. Check each encoded length against the 253-byte limit. The wire format permits empty values and duplicates. Enforce any stricter field rules before calling `seal`.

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

Each draw uses all 64 labels. Consider a hypothetical view of `A2`, `D4`, `A2` and `A2` in slot order with the roles hidden. Under the [simulation rules](https://github.com/Warkanlock/senuelo/blob/main/docs/decoys.md), each slot has a 1 in 4 chance of holding the assignment. The assigned label has a 3 in 4 chance of being `A2` because it occurs three times.

## Check the policy against your application

If a ticket class restricts seats to rows A and B, draw alternatives only from those rows. Check whether aisle preferences affect seat frequencies.

Use an independent sample to compare real and synthetic values under the same public conditions. Record label frequencies, duplicate rates, relationships with other fields and any untested conditions. A round trip checks recovery. The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md#plausibility-is-a-separate-claim) describes the evidence needed to evaluate plausibility.
