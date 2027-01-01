# Choose decoys for a field

A **decoy** is a fictional value that Señuelo generates or your application supplies alongside the original. For a phone number, the decoys could be other numbers in the same format. Your customer row holds a random **reference**, called a code word in the specification. It carries no phone number and does not count as a decoy.

For v2, [choose 1 to 255 decoys](#choose-a-count). Start by comparing the cost of three. Each additional decoy adds one slot to write and verify. [Generate values](#generate-the-values) when a profile fits, or supply values that meet your field rules. Decoys hide a position and offer [no proven confidentiality gain](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) over encrypting one padded value.

## What a decoy does

Señuelo encrypts each value and its role together in a fixed-size entry called a **slot**. In a database copy, a reader without the key sees equally sized entries. The goal is to hide which one holds the original even when the reader knows the group.

In the [interactive guide](https://blog.ignaciobrasca.com/senuelo/guides.html#sample), each duck represents one value. Pick a duck to inspect its input. Select **Encrypt** to see the slots without their labels, then **Recover** to see where the original landed. The input order and the encrypted slot order can differ.

Only the original goes to the messaging service. A wrong key or a damaged decoy causes the read to fail. The application gets no substitute number. Copying the database triggers no alert. [The specification](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) makes no claim that decoys protect the plaintext better than a single padded, authenticated ciphertext.

## Choose a count

Choose **1 to 255 decoys** for new writes. The [specification](https://blog.ignaciobrasca.com/senuelo/spec/#101-public-header-and-size) defines the range. No evidence establishes an optimal count. The [fixed-count compatibility format](https://blog.ignaciobrasca.com/senuelo/spec/#31-record-layout) always requires three decoys.

With two decoys, the real value has three possible positions. A write chooses one uniformly at random and encrypts each value together with its role. A read authenticates every slot, including those after the real one.

The count is public in both layouts. [Change the count](https://blog.ignaciobrasca.com/senuelo/guides.html#sample) to see how much space each layout takes before indexes and database metadata.

- **Packed record.** Pass the decoy list to the writer. With two decoys the record takes 893 bytes, plus 32 bytes each for the reference and token. Each extra decoy adds 296 bytes.
- **[Separate value rows](Storage.md#separate-value-rows).** Choose a count in the field policy. With two decoys, store one 32-byte reference and three rows. Each extra decoy adds a 296-byte slot and a 32-byte row ID.

In the [packed record measurements](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs), median time to open a record in memory rose from 5.20 µs with three decoys to 11.81 µs with seven. The [full results](https://blog.ignaciobrasca.com/senuelo/spec/#107-measured-costs) include ranges and exclusions.

Pick the same count for fields that should blend together. If only priority orders get seven decoys, their packed record length identifies them. For separate rows, keep the count in the field policy so a reader knows how many row IDs to derive.

[Try two decoys in JavaScript](https://blog.ignaciobrasca.com/senuelo/guides.html#configurable), [use the CLI](Command-line.md#choose-the-count) or [migrate a stored field](Storage.md#migrate-a-fixed-count-record).

## Generate the values

The [one-input phone example](Examples.md#store-each-value-in-its-own-row) uses `encryptAuto(key, field, phone, { profile: "phone" })`. The default count is three. Change the public count with `{ profile: "phone", count: 7 }` and use the same count for recovery. The CLI offers [the same operation](Command-line.md#generate-decoys-automatically).

Choose `opaque` for 32 hexadecimal characters, `email` for fictional addresses at `example.invalid` or `phone` for fictional US numbers. The [profiles](https://blog.ignaciobrasca.com/senuelo/spec/#25-automatic-decoys) draw independently of the input and allow repeats. They do not check your business rules. Keep explicit decoys when values must be unique or reflect a particular population.

**Can someone copy my decoys?** Anyone can copy a literal from source. The [pickup worker example](https://blog.ignaciobrasca.com/senuelo/guides.html#javascript) generates decoys at write time. The generator can be public. Keep the live inputs, their roles and the key out of source and logs. A reader who sees all four plaintexts and recognizes three fakes could identify the real value by elimination.

If a ticket limits seats to rows A and B, choose every decoy from those rows. Your application enforces the field rules. Señuelo checks byte limits and [encrypts the values](How-it-works.md). The fixed addresses in the [SQLite example](Getting-started.md) are for testing only.

## Define the rules for one field

1. List the public facts that constrain the field, such as ticket class and seat availability.
2. Describe how the application selects a value and how often each choice occurs. A preference for aisle seats can affect those frequencies.
3. Apply the same rules and preferences to each decoy. Use the operating system's cryptographic random source for each draw.
4. Check each encoded value against the 253-byte limit. The wire format permits empty values and duplicates. Enforce any stricter field rules before calling `seal`.

## Try the 64-seat example

Run the [seat simulation](https://github.com/Warkanlock/senuelo/blob/main/crates/senuelo/examples/seat.rs) from a checkout of `main`. The simulation packs one assignment and three decoys into one record.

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
    Actual --> Seal["seal_v2"]
    Decoys --> Seal
```

The simulation draws each label independently from all 64 seats and keeps duplicates. Suppose you could see the labels `A2`, `D4`, `A2` and `A2` in slot order with the roles hidden. Under the [simulation rules](https://github.com/Warkanlock/senuelo/blob/main/docs/decoys.md), each slot has a 1 in 4 chance of holding the assignment. The chance that the assignment is `A2` is 3 in 4 because it appears in three slots.

## Check the policy against your application

The example checks that you can recover the assigned seat. To [evaluate plausibility](https://github.com/Warkanlock/senuelo/blob/main/docs/threat-model.md#plausibility-is-a-separate-claim), compare real and synthetic values on an independent sample under the same public conditions. Record label frequencies, duplicate rates and relationships with other fields. Note which conditions you haven't tested.
