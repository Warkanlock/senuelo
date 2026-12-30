# Threat model

Assume someone has one complete database copy and no application key. They know the schema and obtain every table, including the encrypted records. Give them the mapping from each reference to its group of entries as well. The goals are to protect the contents of a field, the association between its reference and its value, and the position of the entry the application uses.

The specification gives the [conditional security argument](../SPEC.md#8-security-argument-and-limits) and explains how [the decoy count affects the goal](../SPEC.md#105-scope-and-limits). Decoys give the field several possible positions. The protocol claims no added confidentiality over one padded, authenticated ciphertext. The [SQLite tests](../crates/senuelo-sqlite/tests/storage.rs) and [PostgreSQL tests](../crates/senuelo-postgres/tests/database.rs) examine specific stored representations. Storage engine behavior beyond those tests remains an assumption.

## Trust boundary

The application holds one high-entropy master key per epoch outside the database. It handles plaintext, generates decoys and resolves references. Its execution, randomness and key storage are trusted. The database receives only public metadata and protected representations of sensitive fields. The protocol, schema, decoy generator, implementation and every format are public. This is the Kerckhoffs assumption.

In a deployment with [independent databases](implementation-guide.md#independent-data-sources), apply this model to each branch separately. Each worker needs permission to use its own branch key. Finance receives each branch’s invoice subtotal and can add the amounts without either key. An operator with both keys and the corresponding records can recover both branches’ addresses. The model makes no promise about hiding links across databases.

Each successful field write puts a fresh random **code word** on the application row. This public reference grants no authority. The encrypted entries for that write form a **constellation**. A packed record stores them together under one keyed token. The [separate layout](#separate-value-rows) stores each under its own derived ID. In both layouts the observer may know the correspondence between references and entries.

With [1 to 255 decoys](../SPEC.md#10-configurable-records), the public width `w` ranges from 2 to 256 slots. Older fixed-count records have `w = 4`. The observer knows the format and width of each record. Compare histories only when both match at every corresponding write. Varying the count by customer type can disclose that type. Exactly one slot has the real role. The other slots hold synthetic values from the same application domain. All slots use the same encrypted format, fixed stored length and independently sampled nonces.

The application verifies every slot and selects the field by its encrypted role. An authorized read of an honestly committed snapshot returns the exact value for that snapshot, even if a decoy has identical bytes. A read overlapping a rotation can finish on the earlier snapshot.

The observer knows the schema and can have auxiliary information, including likely values, public records and known examples. They receive one copy made after honest operation and may perform computationally bounded offline analysis. They have no master key, application memory, decryption service, interactive queries, write access or live telemetry. Access to public information before the copy is unrestricted.

## What a copy reveals

In the [billing example](implementation-guide.md#share-a-table-of-encrypted-values), two customers share eight encrypted rows. Suppose a reader already knows which four belong to the first customer. This model still asks whether the reader can identify the billing address or tell which of those four rows holds it. The authorized service verifies all four entries and returns only the address.

The **view** is everything the observer receives. **Leakage** is the information the design expressly allows that view to reveal. These differ even when a file contains every stored byte. Exposure of encrypted bytes does not license exposure of their plaintext.

| Profile | View | Allowed leakage |
| --- | --- | --- |
| Logical snapshot | All exported tables, relationships, schema, indexes and exported metadata at one committed state | Schema and versions, public fields and identifiers, protected field presence, counts, row order if exported, stored lengths, constellation width, membership, slot indexes, public epochs and timestamps, and equality of repeated public references. |
| Physical snapshot | One consistent capture of database files, pages, indexes, free space, old row versions, and any accompanying journals and write-ahead logs (WAL) | Logical leakage plus file sizes, page layout, allocation and reuse, transaction boundaries and ordering, retained version links, and the locations, sizes and timing of changes recorded in those files. |

Random public labels and nonces are visible in both views. Model fresh labels by their occurrence and equality pattern when comparing histories. Their actual bytes are sampled in the experiment. Public reference equality differs from equality of underlying values. Two writes of the same value should reveal no equality signal beyond the declared leakage. A row identifier or another public column can still imply that equality.

Physical evidence can span multiple versions even in a single capture. SQLite documents [rollback journals and WAL page frames](https://sqlite.org/fileformat2.html). PostgreSQL documents [old row versions](https://www.postgresql.org/docs/current/routine-vacuuming.html) and [full page images in WAL](https://www.postgresql.org/docs/current/runtime-config-wal.html). The physical goal covers all retained protected versions. An adapter must account for its actual files and retention settings. A successful logical export check alone leaves that goal open.

Neither profile permits protected plaintext, a real-slot marker, a value-dependent equality tag or a key in the clear. Physical layout and update order must be independent of the hidden role given the public history. A database that previously stored these fields in plaintext requires a separate migration and retention assessment.

## Separate value rows

The [separate row layout](../SPEC.md#108-separate-value-rows) removes the direct grouping present inside a packed record. It exposes the shared schema, the policy count, the total number of value rows, fixed sizes and the IDs and encrypted slots themselves. Treat the mapping from rows to groups as known in the experiment. The goal remains to protect the value and its role even with that information.

For example, the only four rows in a table may all belong to one field. A reader who sees two snapshots may group all rows that appeared together. A live query observer sees the requested set. Physical row order, journal entries, backups and timestamps may preserve relationships absent from a logical export. The profile offers no access-pattern hiding or guarantee that an observer will mistake a slot for a business record. Publishing a packed copy of the same slots would let a reader match identical bytes.

## Equal-leakage experiment

Fix a security parameter, profile `P`, public configuration and leakage function `L_P` before choosing histories. A history describes writes, their public contexts, protected values, the decoy policy and retained versions. Specify public scheduling and storage conditions independently of the secrets. Compare histories with identical allowed leakage, including the same public graph up to consistent renaming of fresh labels. For randomized storage layouts, require identical distributions of allowed leakage. Never define leakage after observing the challenge.

1. The observer supplies two valid histories `H_0,H_1` and retains the same auxiliary information in both worlds. Require `L_P(H_0)=L_P(H_1)`.
2. The challenger chooses a fair hidden bit `b`, samples a fresh master key and produces the complete profile view for `H_b` with fresh randomness. The position experiment below conditions this sampling on the selected placement.
3. The observer returns a bit `b̂`. Its advantage is `|Pr[b̂ = b] − 1/2|`, over all random choices. The goal is negligible advantage for every probabilistic polynomial-time observer. A concrete specification must bound advantage for stated workloads and resources.

Apply the experiment to each question independently.

| Goal | Allowed difference between worlds |
| --- | --- |
| Real-slot position | Fix one target write, the real value and the ordered decoy list. Compare two possible positions for the real value. In each case preserve decoy order in the remaining slots and use the honest joint distribution conditioned on that placement. |
| Mapping confidentiality | Hold the public reference graph and set of real values fixed. Exchange which of two compatible protected fields receives which real value. Keep public context fixed. The hidden association runs from a public reference to a protected value. |
| Payload confidentiality | Change the real value within the supported domain. Include histories where two fields have equal values in one world and different values in the other. Generate dependent decoys under the same public policy in each world. |

The honest placement distribution must be uniform given the allowed leakage. Under this requirement the direct position-guessing target is success at most `1/w` plus a negligible term. Apply the target to retained versions as well as current ones. A lookup token, selector record or index belongs in the view whenever it is stored.

This formulation adapts [Bellare and Rogaway’s left-or-right experiment](https://www.cs.ucdavis.edu/~rogaway/classes/227/fall03/book/se.pdf#page=11) and [Curtmola et al.’s separation of search and access patterns](https://www.csd.uoc.gr/~hy590-82/juan-se.pdf). Those works supply definitions. They do not establish a result for Señuelo.

## Plausibility is a separate claim

A plaintext candidate set needs a declared population, public context, sampling policy and treatment of duplicates, missing values and correlations. Each candidate must satisfy the same application constraints. Matching a field’s syntax alone says nothing about conditional frequencies or relationships to public fields.

For a stronger plaintext claim, give an evaluator all candidates in random order and the declared auxiliary information. Require the joint distribution to be invariant under exchanging the real and synthetic roles given that context, or state and justify a bound on the evaluator’s success above `1/w`. This follows the [flatness criterion of Juels and Rivest](https://people.csail.mit.edu/rivest/pubs/JR13.pdf#page=5). An evaluator who already knows the real value can have a different baseline. Without a justified model, plaintext plausibility remains unclaimed. The snapshot experiments expose encrypted slots only.

## Beyond a single copy

| Observation or event | What remains exposed or outside the guarantee |
| --- | --- |
| Live reads | Query timing, repeated lookups, touched rows and pages, sizes, result counts, retries and errors can be visible. A slot-specific fetch can disclose the selected slot. Any claim of hiding that choice during reads requires an identical observable access pattern across choices. |
| Live writes and multiple snapshots | Changes can link old and new code words through the same row. Operation type, frequency, order, affected constellations, deletes and transaction grouping can be visible. No history-hiding guarantee is assumed. |
| Backups, replicas and log archives | Apply the appropriate profile to one capture. Multiple retained copies expose changes over time. Deletion from the current database does not remove prior copies. |
| Modification, omission and rollback | The passive experiment gives no integrity or availability result. Authenticating a stored version cannot establish that it is the newest. Detecting restoration of an entire earlier valid state needs trusted freshness information outside that state. |
| Key or application compromise | Access to the application or master key is outside the model. Assume exposure of every value and mapping recoverable under that key, including retained copies. Rotation alone gives no retrospective protection. |

## Evidence required

Document the public leakage and justify each experiment for the specified construction. For each adapter, inspect logical and physical captures across inserts, replacements, deletions, recovery and backups. Record engine versions, settings, fixture sizes and observed differences. Evaluate plaintext candidates separately on held-out application data under the declared context.

Tests can falsify a claim with a counterexample. Passing a finite suite cannot bound every observer’s advantage or certify an application’s plaintext model.
