# Implementation guide

Follow a billing email from a write through a restart, a read and a key rotation. The service knows the tenant and customer IDs before it needs the address. It can count invoices without opening any email records. Searching by email would require a separate index and a new assessment of what that index reveals.

Use synthetic data while evaluating the [alpha specification](../SPEC.md#1-scope). The specification defines the v1 bytes. The schema and transaction choices below describe one integration.

## Divide the work

| Component | Responsibility |
| --- | --- |
| Application | Authorize each operation, construct the context, select the key epoch, validate all four values and manage the transaction. |
| Protocol implementation | Generate fresh randomness, seal the four values, derive the lookup token and authenticate the entire record before returning one value. |
| Storage adapter | Bind binary parameters, insert a token and record, fetch the whole record by token and remove exactly one matching row. |
| Key owner | Provision keys outside the database, control access, test recovery and retire old keys. |

The reference is public. Possession of it grants no access to the field. The application still decides who can request the email.

## Define the field

**Can I choose the number of decoys?** You choose how to generate them. Wire format v1 fixes the count at exactly three per field. Every v1 reader expects four slots in 1,188 bytes. Changing the count requires a [new wire version](../SPEC.md#95-versioning). Changing the database column size alone cannot change the format.

The [public test vectors](../vectors/v1.json) include fixed keys for tests only. Use the `email` case as a checkpoint. In this example an authorized request identifies tenant 8 and customer 42. Encode both as positive decimal integers without leading zeros. The fixed path includes the field name and has no trailing newline.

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

Only the billing address is the intended recipient. The app invents the other three addresses and never sends mail to them. The shared domain is a convenience for this test. An app that accepts addresses across domains can also supply decoys across domains.

For a different field, identify the population, the public information that constrains it and how often values repeat. Sample three alternatives under that policy with operating system randomness. A valid address format alone establishes no probability that a person would choose that address. See the [threat model](threat-model.md) for the separate question of plaintext plausibility.

## Prepare storage

Each tenant and customer pair has at most one billing contact. The `email_ref` column holds the code word. The separate record table has no customer ID. The application derives the lookup token locally. The three [binary objects](../SPEC.md#3-binary-objects) occupy 32 + 32 + 1,188 = 1,252 bytes before identifiers, epoch, indexes and storage overhead.

Choose one migration for an empty schema. If an adapter already created `senuelo_records`, compare the existing table with the definition before relying on it. Creating a missing table does not repair an existing one.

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

CREATE TABLE senuelo_records (
    token BLOB PRIMARY KEY NOT NULL CHECK (length(token) = 32),
    record BLOB NOT NULL CHECK (length(record) = 1188)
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

CREATE TABLE senuelo_records (
    token BYTEA PRIMARY KEY CHECK (octet_length(token) = 32),
    record BYTEA NOT NULL CHECK (octet_length(record) = 1188)
);
```

Check that each unique constraint applies to its binary column alone, immediately and across all rows. A composite key containing the epoch would allow duplicates across epochs. This example has one reference namespace. If several fields share a namespace, enforce uniqueness across all their references.

## Provision once and restart

On first setup, generate a uniform 32-byte master key with the operating system random source. Store it under public epoch 1 in an external key manager. Keep a separate recoverable backup. The database receives the epoch. Passwords, timestamps and fixture keys have no role in provisioning.

On restart, load the trusted mapping from supported epochs to key handles. Verify access to the active write key and any keys still needed for reads. If a key is missing, stop the affected operation and restore access. Generating a replacement under the same epoch leaves existing records unreadable.

## Write the email

Use the [write procedure](../SPEC.md#5-write) with the active key, the exact context and the four addresses above. The result is a fresh code word `W`, a token `T` and a record `R`. A normal run produces different bytes from the deterministic fixture.

Run the following statements separately on one connection inside one transaction. Parameters restart at 1 for each statement. Use PostgreSQL placeholders as shown and replace `$1`, `$2` and so on with `?1`, `?2` for SQLite. Bind the binary objects as bytes, without hex encoding.

```sql
BEGIN;
-- Bind T, R.
INSERT INTO senuelo_records (token, record) VALUES ($1, $2);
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

Require exactly one row and a 32-byte reference. Select the key from the trusted epoch mapping. Rebuild the context and [derive the token](../SPEC.md#4-derivation-and-lookup) from that key, context and reference. Use all 32 bytes in the second query.

```sql
-- Bind the derived token.
SELECT record FROM senuelo_records WHERE token = $1;
```

Require one complete 1,188-byte record. Follow the [read procedure](../SPEC.md#6-read-and-failures) to authenticate all four slots and validate the frames. Commit the read transaction before returning the 19 bytes of `billing@example.org`. Roll back on failure and return one generic error without partial output.

A reader with an older snapshot can finish using the prior key. A new transaction sees the committed replacement. This protects consistency during rotation. Restoring an older valid snapshot can still return an earlier address.

## Replace, rotate or delete

Use one write transaction per contact. In SQLite, start with `BEGIN IMMEDIATE` before reading. In PostgreSQL, use `BEGIN` and append `FOR UPDATE` to the contact query to lock that row. Read and verify the current record within this transaction. Keep the original reference, epoch and token for the conditional change.

For rotation, provision an independent key for epoch 2 and direct new writes there. Skip contacts already at the target epoch. Seal the verified address with fresh decoys under the new key. For an address change, validate the replacement instead and use the active write epoch.

```sql
-- Bind new token, new record.
INSERT INTO senuelo_records (token, record) VALUES ($1, $2);
-- Bind new reference, new epoch, 8, 42, old reference, old epoch.
UPDATE billing_contacts SET email_ref = $1, epoch = $2
WHERE tenant_id = $3 AND customer_id = $4
  AND email_ref = $5 AND epoch = $6;
-- Bind old token.
DELETE FROM senuelo_records WHERE token = $1;
```

For deletion, run the following pair in place of the three replacement statements.

```sql
-- Bind 8, 42, old reference, old epoch.
DELETE FROM billing_contacts
WHERE tenant_id = $1 AND customer_id = $2
  AND email_ref = $3 AND epoch = $4;
-- Bind old token.
DELETE FROM senuelo_records WHERE token = $1;
```

Require one affected row per statement. Stop immediately and roll back if any count differs. Commit only after all checks pass. If the connection drops during commit, read the current state in a new transaction before deciding whether to retry. Resume rotation from verified rows still at the old epoch.

Retain both keys while readers, replicas or required backups depend on them. Test restoration with each required epoch. Follow the [key lifecycle](../SPEC.md#7-storage-and-lifecycle) for retirement. Deleting a contact cannot remove its earlier copies from snapshots.

## Migrate an existing field

For an offline migration, pause writes and take a consistent inventory of the source rows. Read each value through the trusted application. Seal it before sending any data to the new tables. Keep plaintext out of SQL scripts, staging tables, query logs and progress reports.

Reconcile the source IDs with committed contacts. Open each destination record in the application and compare its bytes with the source before switching readers. Resume writes only after the checks pass. Account separately for old database files, logs, replicas and backups that held plaintext. The [snapshot argument](../SPEC.md#8-security-argument-and-limits) does not cover those copies.

## Test the integration

1. Decode the [public test vectors](../vectors/v1.json) from hex. For the `email` case, the context length prefix is `00 1a`. The position byte is 170, so the value occupies slot 2. Inject the supplied draws in a test harness only. Compare the entire token and record with the fixture.
2. Open the supplied record independently of the writer. Repeat for `binary`, `empty` and `repeat`. Run every rejection case against a fresh copy. Follow the [conformance rules](../SPEC.md#9-conformance) even if a local round trip passes.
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
