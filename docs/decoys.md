# A decoy model for 64 seats

The [seat example](../crates/senuelo/examples/seat.rs) simulates one assignment on a seating chart with rows A through H and columns 1 through 8. Each draw starts with all 64 seats available. No booking persists between draws. The public context identifies the simulation, draw and field. It gives no information about the chosen seat.

Run the example from the repository root.

```sh
cargo run --locked -p senuelo --example seat
```

## Sampling the field and its decoys

The application calls the same function four times. The first result is the assignment and the other three are decoys. Every call uses a fresh byte from the operating system. Each remainder modulo 64 has exactly four possible input bytes. For a uniform byte this gives every seat probability 1/64. Integer division by 8 selects the row and the remainder modulo 8 selects the column. Each label occupies two ASCII bytes.

The draws are independent and use replacement. Keep duplicates, including a decoy that matches the assignment. The example seals all four candidates and checks that opening the record returns the assigned seat.

## Why the positions are exchangeable

Consider an observer who sees the four seat labels in slot order, with no role markers. Assume independent uniform draws and the independent uniform placement specified by [version 1](../SPEC.md#5-write).

Fix any ordered tuple of four labels, including tuples with repeats. For each possible position of the assignment, obtaining this tuple requires four specified independent draws. Its conditional probability is therefore $1/64^4$ for every position. Swapping positions leaves the distribution unchanged. Observing the tuple leaves each position with probability $1/4$ of holding the assignment.

Guessing the assigned label is a different question. If a label appears in three positions, the probability that it is the assignment is $3/4$ given that tuple.

## Where the model stops

An occupied seat list, ticket class, seating preference or public link to another passenger can change the distribution. A venue enforcing unique bookings would need a model conditioned on availability. Matching the two-byte format would not establish exchangeability there.

The calculation applies only to this declared population and observation. The round trip checks functional behavior. It cannot validate a different application’s decoy distribution or establish the security of a database snapshot.
