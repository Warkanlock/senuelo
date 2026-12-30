# Implementation guide

An invoice job needs a customer ID to schedule delivery. Only the mail worker needs the address. Put the ID on the queue, a random reference on the customer’s billing row and the encrypted address in a separate table. The reporting service can count invoices without the key.

Follow one billing email through a write, a restart, a read and a key rotation. The SQL packs the address and three decoys into one record. The [alpha specification](../SPEC.md#1-scope) also supports [separate value rows](#share-a-table-of-encrypted-values). For older data, see [Migrate fixed-count records](#migrate-fixed-count-records).

## Decide whether this fits

Choose this workflow when you can find the customer by ID and want to keep a recoverable field out of routine queries and messages. Searching by email would require a separate index and a new assessment of what that index reveals.

**Why decoys?** With one encrypted address, anyone who finds the record knows exactly which entry the worker uses. With three decoys, there are four possible positions. Señuelo picks one at random and encrypts the role with each address. The worker verifies all four and releases only the billing address. A [database copy](threat-model.md#what-a-copy-reveals) can reveal which record belongs to the customer without marking the real entry.

If one padded, authenticated ciphertext meets your needs, use it. The extra entries cost space and work. The [security model](../SPEC.md#8-security-argument-and-limits) claims no additional plaintext confidentiality. Anyone with the key and the same inputs as the worker can recover the address.

## Divide the work

| Component | Responsibility |
| --- | --- |
| Application | Authorize each operation, construct the context, select the key epoch, validate all four values and manage the transaction. |
| Protocol implementation | Generate fresh randomness, seal the four values, derive the lookup token and authenticate the entire record before returning one value. |
| Storage adapter | Bind binary parameters, insert a token and record, fetch the whole record by token and remove exactly one matching row. |
| Key owner | Provision keys outside the database, control access, test recovery and retire old keys. |

The reference is public. Possession of it grants no access to the field. The application still decides who can request the email.

## Separate PostgreSQL permissions

Try the same division of work with a pickup number. The [PostgreSQL example](https://blog.ignaciobrasca.com/senuelo/guides.html#permissions) starts a disposable local database with Docker. Three processes connect with separate logins.

| Process | Allowed operations | Checks |
| --- | --- | --- |
| Writer | Insert order 84 and four encrypted rows together. | PostgreSQL denies reads from both tables. |
| Reporter | Read the order ID and $120 amount without a key. | PostgreSQL denies access to the reference and encrypted rows. |
| Messenger | Read the ID, reference and encrypted rows. Recover the number for order 84. | PostgreSQL denies amount reads and deletes. The same reference fails for order 85. |

The script passes a temporary key to the writer and messenger. Both could recover the number given the stored data. Use distinct credentials in deployment and [restrict access to keys](../SPEC.md#73-key-management). The column grants apply to every order. Your service still needs to authorize each job before it reads the reference.

## Independent data sources

A retailer closes the day with one US$120 invoice at North and one US$80 invoice at South. Both branches use local customer ID 42. Finance needs the US$200 total. Only a branch worker resending a receipt needs that customer’s billing email.

Keep invoice amounts readable in each branch database. Sum them locally and send Finance the branch identifier and subtotal. The address and its decoys live in a separate table. They never create invoice rows or change the total.

1. Give each branch a separate [master key](../SPEC.md#73-key-management) for each epoch. Keep keys in an external key manager. Restrict each worker to the keys for its branch. The current APIs require key bytes in the trusted process. The application handles provisioning and access control.
2. Authorize the request before selecting a database and key. Resolve the branch through trusted settings. Bind the branch, customer and field in the context, for example `branch/north/customer/42/billing-email`. Reject unknown branches and epochs. Never try the other branch’s key after an error.
3. Store the reference and all encrypted entries for one field in a single local transaction. Read them together in one snapshot. SQLite and PostgreSQL each support this pattern. Neither adapter coordinates transactions across independent stores.
4. Verify that the North key cannot open the South record even with the correct South context and reference. Repeat in the opposite direction. Test rotation and recovery for each branch independently.

[Run the two-branch example](https://github.com/Warkanlock/senuelo/wiki/Use-cases#report-across-two-databases) to check both key swaps with two SQLite databases. The example uses [separate rows](#share-a-table-of-encrypted-values) and keeps both keys in one process for the checks. In deployment, anyone with both keys and the corresponding data could read both branches’ addresses. Each branch needs its own access policy.

[Separate databases and keys](../SPEC.md#75-independent-databases) let each branch control access. Decoys hide which encrypted entry holds the address in a database copy without the key. The optional [R1 profile](../protocol/recovery.md) splits a backup of one key among three custodians. Normal reads still use a complete key. Replicas need the original key to recover values. Copying a reference can link the copies.

## Restore a branch key

North needs to resend its $120 invoice after losing the billing key. The original reference and encrypted email survived. Finance can still calculate $200. South cannot use its own key to help North read the address.

1. **Before the outage**, back up North’s key with the [recovery profile](../protocol/recovery.md). Give each custodian an independently protected package. Pin the current manifest separately and protect it against rollback.
2. **During recovery**, require each custodian to verify its complete package. A missing row makes the first package unusable, even if that row held a decoy. Two distinct releases from the remaining stores suffice.
3. **Before resuming billing**, verify the restored key against the pinned manifest and open the existing address using North’s original context. A missing customer record still requires a database backup.

Run the [SQLite drill](https://blog.ignaciobrasca.com/senuelo/guides.html#recovery) from the root of a [source checkout](https://github.com/Warkanlock/senuelo). The example uses one process and temporary keys. It checks that a repeated release fails before recovering the address with custodians 2 and 3. It sends no email.

```sh
cargo run --locked -p senuelo-recovery --example stores
```

The [idea behind this recovery plan](https://arxiv.org/abs/2409.07490) is to keep enough distinct points to reconstruct a missing value. In this application, Shamir shares provide those points. Every decoy remains inside its custodian’s encrypted package.

## Define the field

Choose **1 to 255 decoys** per field policy. The count is public. A uniform count avoids distinguishing fields by this choice within a class. Each extra decoy adds one slot to authenticate. It costs 296 bytes in a packed record or 328 bytes with its ID in [separate value rows](#share-a-table-of-encrypted-values). [Compare the measured costs](../SPEC.md#107-measured-costs).

The SQL walkthrough uses one database with a packed record for each billing contact. Set the billing policy to **three decoys**. An authorized request identifies tenant 8 and customer 42. Encode both as positive decimal integers without leading zeros. The context includes the field name and has no trailing newline.

| Input | Bytes or text |
| --- | --- |
| Public context | `tenant/8/customer/42/email` |
| Context in hex, 26 bytes | `74656e616e742f382f637573746f6d65722f34322f656d61696c` |
| Real value, 19 bytes | `billing@example.org` |
| Decoy 1 | `orders@example.org` |
| Decoy 2 | `support@example.org` |
| Decoy 3 | `sales@example.org` |

The service reconstructs the same bytes on every read. Never accept an arbitrary context from the client or rely solely on identifiers returned by the database. Keep the rule stable across deployments. Changing the field name in the context requires opening the old record and sealing a new one.

The [input limits](../SPEC.md#2-inputs-and-domain) count bytes after encoding. Context occupies 1 to 65,535 bytes. Each candidate occupies 0 to 253 bytes. Reject oversized inputs before writing. Truncating a UTF-8 address can change its meaning. Empty and repeated values work at the protocol level. An address validator can impose stricter rules on all four candidates.

Only the billing address is the intended recipient. The three fictional addresses make the walkthrough reproducible. They never create customers or mail jobs. Anyone reading the example can recognize its decoys. A public generator can instead draw fresh alternatives at write time. Keep the actual draws and their roles out of logs.

For a different field, identify the population, the public information that constrains it and how often values repeat. Sample three alternatives under that policy with operating system randomness. A valid address format alone establishes no probability that a person would choose that address. See the [threat model](threat-model.md) for the separate question of plaintext plausibility.

## Prepare storage

Each tenant and customer pair has at most one billing contact. The `email_ref` column holds the code word. The separate record table has no customer ID. The application derives the lookup token locally.

For three decoys the [packed record](../SPEC.md#101-public-header-and-size) occupies 5 + 4 × 296 = 1,189 bytes. The 32-byte reference and 32-byte token bring the total to **1,253 bytes per field** before identifiers, epoch, indexes and storage overhead.

Choose one migration for an empty schema. If an adapter already created `senuelo_records_v2`, compare its definition with the one below. The shared table accepts every supported count and checks the prefix, count and length. The application enforces the billing policy and authenticates the contents. Creating a missing table does not repair an existing one.

### SQLite

Use SQLite 3.37 or later for strict tables.

```sql
CREATE TABLE billing_contacts (
    tenant_id INTEGER NOT NULL CHECK (tenant_id > 0),
    customer_id INTEGER NOT NULL CHECK (customer_id > 0),
    email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32),
    epoch INTEGER NOT NULL CHECK (epoch > 0),
    PRIMARY KEY (tenant_id, customer_id)
) STRICT, WITHOUT ROWID;

CREATE TABLE senuelo_records_v2 (
    token BLOB PRIMARY KEY NOT NULL CHECK (length(token) = 32),
    record BLOB NOT NULL CHECK (
        length(record) BETWEEN 597 AND 75781
        AND substr(record, 1, 4) = X'534E4C02'
        AND (length(record) - 5) % 296 = 0
        AND hex(substr(record, 5, 1)) = printf('%02X', (length(record) - 5) / 296 - 1)
    )
) STRICT, WITHOUT ROWID;
```

### PostgreSQL

Use a trusted schema for both the migration and every session that runs the queries. Keep untrusted writers out of the schema search path.

```sql
CREATE TABLE billing_contacts (
    tenant_id BIGINT NOT NULL CHECK (tenant_id > 0),
    customer_id BIGINT NOT NULL CHECK (customer_id > 0),
    email_ref BYTEA NOT NULL UNIQUE CHECK (octet_length(email_ref) = 32),
    epoch INTEGER NOT NULL CHECK (epoch > 0),
    PRIMARY KEY (tenant_id, customer_id)
);

CREATE TABLE senuelo_records_v2 (
    token BYTEA PRIMARY KEY CHECK (octet_length(token) = 32),
    record BYTEA NOT NULL CHECK (
        octet_length(record) BETWEEN 597 AND 75781
        AND substring(record FROM 1 FOR 4) = decode('534e4c02', 'hex')
        AND octet_length(record) = 5 + 296 * (1 + get_byte(record, 4))
    )
);
```

Check that each unique constraint applies to its binary column alone, immediately and across all rows. A composite key containing the epoch would allow duplicates across epochs. This example has one reference namespace. If several fields share a namespace, enforce uniqueness across all their references.

## Provision once and restart

On first setup, generate a uniform 32-byte master key with the operating system random source. Store it under public epoch 1 in an external key manager. Keep a separate recoverable backup. The database receives the epoch. Passwords, timestamps and fixture keys have no role in provisioning.

On restart, load the trusted mapping from supported epochs to key handles. Verify access to the active write key and any keys still needed for reads. If a key is missing, stop the affected operation and restore access. Generating a replacement under the same epoch leaves existing records unreadable.

## Write the email

Use the [write procedure](../SPEC.md#103-write) with the active key, the exact context and the four addresses above. The result is a fresh code word `W`, a token `T` and a record `R`. Each write uses fresh randomness, even for the same email.

Run the following statements separately on one connection inside one transaction. Parameters restart at 1 for each statement. Use PostgreSQL placeholders as shown and replace `$1`, `$2` and so on with `?1`, `?2` for SQLite. Bind the binary objects as bytes, without hex encoding.

```sql
BEGIN;
-- Bind T, R.
INSERT INTO senuelo_records_v2 (token, record) VALUES ($1, $2);
-- Bind 8, 42, W, 1.
INSERT INTO billing_contacts (tenant_id, customer_id, email_ref, epoch)
VALUES ($1, $2, $3, $4);
COMMIT;
```

Check that each insert affects one row before continuing. Roll back the transaction on any error. A duplicate token aborts a PostgreSQL transaction. SQLite can leave earlier statements pending. Never overwrite an existing token. After a reference or token collision, start a new transaction with entirely fresh draws. A duplicate customer ID calls for an explicit replacement decision.

## Read after a restart

Authorize the request for tenant 8, customer 42 and the email field. Start a short read transaction on one connection. Use `BEGIN` in SQLite or `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` in PostgreSQL. The two queries need the same snapshot if a rotation commits between them.

```sql
-- Bind 8, 42.
SELECT email_ref, epoch FROM billing_contacts
WHERE tenant_id = $1 AND customer_id = $2;
```

Require exactly one row and a 32-byte reference. Select the key from the trusted epoch mapping. Rebuild the context and [derive the token](../SPEC.md#102-derivation-and-lookup) from that key, context and reference. Use all 32 bytes in the second query.

```sql
-- Bind the derived token.
SELECT record FROM senuelo_records_v2 WHERE token = $1;
```

Require exactly one 1,189-byte record with the expected prefix and count of three. Follow the [read procedure](../SPEC.md#104-read-and-migration) to authenticate all four slots and validate the frames. Commit the read transaction before returning the 19 bytes of `billing@example.org`. Roll back on failure and return one generic error without partial output.

A reader with an older snapshot can finish using the prior key. A new transaction sees the committed replacement. This protects consistency during rotation. Restoring an older valid snapshot can still return an earlier address.

## Replace, rotate or delete

Use one write transaction per contact. In SQLite, start with `BEGIN IMMEDIATE` before reading. In PostgreSQL, use `BEGIN` and append `FOR UPDATE` to the contact query to lock that row. Read and verify the current record within this transaction. Keep the original reference, epoch and token for the conditional change.

For rotation, provision an independent key for epoch 2 and direct new writes there. Skip contacts already at the target epoch. Seal the verified address with fresh decoys under the new key. For an address change, validate the replacement instead and use the active write epoch.

```sql
-- Bind new token, new record.
INSERT INTO senuelo_records_v2 (token, record) VALUES ($1, $2);
-- Bind new reference, new epoch, 8, 42, old reference, old epoch.
UPDATE billing_contacts SET email_ref = $1, epoch = $2
WHERE tenant_id = $3 AND customer_id = $4
  AND email_ref = $5 AND epoch = $6;
-- Bind old token.
DELETE FROM senuelo_records_v2 WHERE token = $1;
```

For deletion, run the following pair in place of the three replacement statements.

```sql
-- Bind 8, 42, old reference, old epoch.
DELETE FROM billing_contacts
WHERE tenant_id = $1 AND customer_id = $2
  AND email_ref = $3 AND epoch = $4;
-- Bind old token.
DELETE FROM senuelo_records_v2 WHERE token = $1;
```

Require one affected row per statement. Stop immediately and roll back if any count differs. Commit only after all checks pass. If the connection drops during commit, read the current state in a new transaction before deciding whether to retry. Resume rotation from verified rows still at the old epoch.

Retain both keys while readers, replicas or required backups depend on them. Test restoration with each required epoch. Follow the [key lifecycle](../SPEC.md#7-storage-and-lifecycle) for retirement. Deleting a contact cannot remove its earlier copies from snapshots.

## Migrate an existing field

For an offline migration, pause writes and take a consistent inventory of the source rows. Read each value through the trusted application. Seal it before sending any data to the new tables. Keep plaintext out of SQL scripts, staging tables, query logs and progress reports.

Reconcile the source IDs with committed contacts. Open each destination record in the application and compare its bytes with the source before switching readers. Resume writes only after the checks pass. Account separately for old database files, logs, replicas and backups that held plaintext. The [snapshot argument](../SPEC.md#8-security-argument-and-limits) does not cover those copies.

## Test the integration

1. Decode the [packed test vectors](../vectors/v2.json) from hex. Use the supplied random draws in a test harness only. Compare each token and record byte for byte. The `binary` case uses the same count as the billing policy and produces a 1,189-byte record.
2. Open all four supplied records independently of the writer. Check the `retry` case with two decoys. The first position byte, 255, must be discarded. The next byte, 254, selects index 2. Test [rejection cases](../SPEC.md#106-conformance) including a modified count, a truncated record and a damaged tag in a decoy.
3. Restart the application and recover the email with the stored epoch. Check that a different authorized customer context cannot open the same record. Verify that a failure releases no bytes.
4. Force a duplicate token, a duplicate reference and a failed conditional update. After rollback, check both tables for unchanged rows and unexpected inserts.
5. Pause a reader after its first query. Commit a rotation from a second connection, then finish the read and start a new one. Use WAL mode for this overlapping SQLite test. Verify the old and new references under their respective epochs.
6. Restore a disposable backup with the corresponding keys and repeat the authorized reads. Check database exports for synthetic plaintext and key material. A clean export alone cannot establish confidentiality.

## Troubleshoot an operation

| Observation inside the trusted service | Check first |
| --- | --- |
| A field fails after restart | Confirm the key handle for its epoch and compare the context encoding with the application contract. |
| Reads fail only during rotation | Check transaction isolation, connection reuse and the lifetime of old keys. |
| A write affects zero rows | Roll back. Check uniqueness constraints and reread the current reference before a conditional retry. |
| A fixture matches locally but fails across languages | Check binary parameter binding, byte counts, big-endian lengths and whether a string conversion added a terminator. |

## Operational checklist

- Check schema constraints after each migration and test rollback on both inserts.
- Count failures, rollbacks and remaining contacts per epoch. Investigate changes without recording individual candidates.
- Disable logging of bound parameters. Keep keys, plaintext, tokens and slot-specific outcomes out of logs and traces.
- Review observable query timing and repeated lookups separately from the snapshot model.
- Test recovery from each retained backup before retiring a key it may need.

## Migrate fixed-count records

A legacy record always holds three decoys in 1,188 bytes. A current packed record with three decoys takes 1,189 bytes and uses different key derivation labels. Changing its header cannot migrate the record.

1. Deploy readers for both formats first. Add a public format column to the application row, defaulting to `1` for legacy records. Write `2` explicitly for current records. The format selects the parser and key derivation labels. The epoch selects the master key.
2. Keep `senuelo_records` and its 1,188-byte constraint intact. Create only the `senuelo_records_v2` table from [the migration](#prepare-storage) if the contacts table already exists. Set the decoy count in the trusted field policy.
3. Authorize the operation. Read the format, epoch and reference together in one write transaction. Choose the corresponding lookup and table. Reject unknown formats. Authenticate the full record. Never retry another format on failure.
4. Seal the recovered value with fresh decoys and a new reference. Insert the token and packed record. Update the application row only if the old format, epoch and reference still match. Retire the old protected row. Require exactly one affected row for each change. Roll back on any failure.
5. Verify both sets of [conformance fixtures](../SPEC.md#106-conformance) and test recovery from old and new backups. Retain the matching readers and keys until those backups expire. Once a current record exists, a legacy-only application cannot read all fields.

## Share a table of encrypted values

The [optional separate layout](../SPEC.md#108-separate-value-rows) lets multiple fields share a table without a group column. Two customers with three decoys per email produce two billing rows and eight encrypted value rows. The worker derives four row IDs for the first customer. None of the IDs identifies the role. The worker must verify the complete set before using the address.

| Data | Packed record | Separate rows |
| --- | --- | --- |
| Each customer | One random 32-byte reference | One random 32-byte reference |
| Lookup | One 32-byte token | Four derived 32-byte IDs |
| Each storage row | Token and 1,189-byte record | ID and 296-byte slot |
| Count | In the record header | From trusted field policy |
| Roles | Encrypted in the slots | Encrypted in the slots |

Select the policy before accessing storage. Keep the layout and public count stable for the field class. The application derives the token while processing the field. Store only the ID and encrypted slot in each value row. Never store the token, the slot index or a packed copy alongside these rows. In SQLite create a shared table once.

```sql
CREATE TABLE field_values (
    id BLOB PRIMARY KEY NOT NULL CHECK (length(id) = 32),
    slot BLOB NOT NULL CHECK (length(slot) = 296)
) STRICT, WITHOUT ROWID;
```

In PostgreSQL use `BYTEA` for each column, `octet_length` for both bounds and an immediate primary key on `id` alone. The application specifies the trusted schema. SQLite's [WITHOUT ROWID](https://www.sqlite.org/withoutrowid.html) option uses the declared primary key. Neither engine promises to conceal insertion order.

1. Authorize the field and seal with exactly the policy count. In one transaction insert the unique code word on the application row and insert every ID and slot pair. Roll back on a conflict. Never persist a second list of IDs with the reference.
2. Read the reference in a consistent snapshot. The worker uses the key, context, reference and policy to derive all four IDs. Query for all four in one batch. Keep every match, including duplicates. Bound returned slot sizes and reject a fifth row.
3. Require one correctly sized slot per expected ID. Reject missing, duplicate and unexpected rows. Rebuild the five-byte header from the policy and append the slots in derived order. A successful verification releases only the billing address. Even a missing decoy prevents delivery. Return the same error for every failure.
4. For rotation or a change of layout, authenticate the old value, seal afresh, guard the reference change and retire the old data atomically. Roll back if any expected row is missing. Restore a backup with the corresponding policy and key.

**Check the integration.** Return the four rows in reverse order and verify that the worker recovers the same address. Then remove one row from the result and repeat. Expect no address and no mail. Repeat with one row from the other customer in its place.

Choose packed records when explicit grouping is acceptable and you want a single indexed row. Separate rows change what an export states directly. Small datasets, file layout and observed queries can still reveal membership. Use [the measured comparison](../SPEC.md#109-sqlite-layout-measurements) to size a trial.
