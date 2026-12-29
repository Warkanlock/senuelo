# Choose decoys for a field

Your application supplies three synthetic alternatives each time it calls `seal`. Señuelo checks the byte limits and [encrypts all four values](How-it-works.md). Only your application knows which values make sense together.

The [SQLite example](Getting-started.md) uses fixed addresses so you can follow the code. Use synthetic data while you evaluate a new policy.

## Define the rules for one field

1. Describe how the real value arises. For a seat assignment, specify which seats are available and how the application chooses one.
2. Identify the public facts that constrain that choice. A ticket class may limit a passenger to particular rows.
3. Apply the same rules to each candidate. Check the encoded length of each value against the 253-byte limit. Decide when an empty value or a duplicate is valid.
4. Generate three alternatives under those rules. Use the operating system's cryptographic random source for random draws. Keep the alternatives inside the application until you call `seal`.

## Try the 64-seat example

Run the [seat simulation](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/seat.rs) from the repository root.

```sh
cargo run --locked -p senuelo --example seat
```

The example prints this line after it recovers the assigned seat.

```text
Verified one synthetic seat assignment.
```

Every draw starts with rows A through H and seats 1 through 8 available. The example calls the same function four times. The first draw is the assignment. The other three are decoys. Each draw is independent, so the example keeps duplicates.

Consider the labels `A2`, `D4`, `A2`, and `A2` in slot order. Suppose you could see the labels without their roles. In this [simulation](https://github.com/Warkanlock/senuelo/blob/main/docs/decoys.md), each position has a 1 in 4 chance of holding the assignment. The assigned label has a 3 in 4 chance of being `A2` because it appears three times.

## Check the policy against your application

If a venue reserves rows A and B for a particular ticket class, drawing from all 64 seats no longer fits that class. Even within those rows, customers may choose aisle seats more often. Account for both availability and preferences.

Use a separate evaluation sample to compare the real and synthetic values under the same public conditions. Check frequencies, duplicate rates, and relationships to other fields. Record which conditions you tested and which remain unknown.

A successful round trip confirms that you recovered the assigned seat. It cannot establish that your decoys are plausible. The [threat model](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md#plausibility-is-a-separate-claim) describes the evidence needed for that claim.
