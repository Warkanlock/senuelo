# Two of three key recovery

Alpha profile R1. This optional provisioning protocol backs up one uniformly random 32-byte Señuelo master key. Two custodians can restore it when the third is unavailable. Recovery leaves existing fields unchanged. Uppercase requirements follow [the field specification](../SPEC.md#1-scope).

For [independent branch databases](../docs/implementation-guide.md#independent-data-sources), provision a separate backup for each branch key. Each custodian stores one genuine share among encrypted decoys. The share contributes to recovery. The decoys hide its position within that custodian’s record. A normal read still uses the complete branch key.

**Design rationale.** R1 combines the idea of [storing recovery points separately](https://arxiv.org/abs/2409.07490) with [Shamir sharing](#provision). Each custodian holds one point. Two distinct verified points determine the key. Decoys conceal a point’s position within its package and never count toward the threshold. See [North’s billing example](../docs/implementation-guide.md#restore-a-branch-key).

## Trust and scope

A trusted provisioning process has the master key K and three fresh, independent 32-byte wrapping keys. Reject equal keys among all four. Assign one wrapping key to each custodian, numbered 1, 2 and 3. Custodians keep their keys outside their stores, with separate access controls and backups. The dealer MUST relinquish the wrapping keys after distribution. An operator with two keys and both packages can recover K. A running service with K can still read fields by itself.

The caller supplies an authoritative, public scope S of 1 to 1,024 bytes. Give every tenant, store and key epoch a distinct canonical scope. The command takes its exact UTF-8 bytes. The caller MUST pin the complete current manifest independently of the packages, protect its integrity and prevent rollback. A digest in a replaceable manifest provides no provenance. This profile assumes honest provisioning, protected release channels and a trusted combiner. It does not implement identity, approvals, remote key distribution, Byzantine fault tolerance or revocation.

## Binary objects

Concatenate left to right. All integers are unsigned single bytes. Lengths below are exact. Reject trailing bytes. Literal labels are ASCII without terminators.

| Object | Byte offsets, inclusive |
| --- | --- |
| Manifest, 165 bytes | 0..3 hex `534e5201`, 4 decoy count d in 1..255, 5..36 random set ID B, 37..68 key check T, 69..100 digest for holder 1, 101..132 for holder 2, 133..164 for holder 3 |
| Release, 65 secret bytes | 0..31 B, 32 holder x in 1..3, 33..64 share value Y |
| Custodian package | 0..31 code word, followed by exactly d+1 [value rows](../SPEC.md#108-separate-value-rows), each a 32-byte ID and a 296-byte slot. Readers MUST accept any row order. |

A file package groups one holder's rows. A database MAY keep the code word on its own row and store the ID and slot pairs separately as in section 10.8. The package contains no wrapping key. The mapping from custodian to package is public.

## Provision

1. Validate S, d and the four keys. Draw a fresh independent B of 32 bytes using the operating system CSPRNG. Use a fresh sharing even for a second backup of the same K.
2. Compute T with the [lookup function](../SPEC.md#102-derivation-and-lookup) for [configurable records](../SPEC.md#10-configurable-records) using K, code word B and context `"senuelo/recovery/1/check" || d || S`. Reserve both recovery context prefixes for this protocol.
3. Use [Shamir sharing](https://people.cs.pitt.edu/~litman/courses/cs2001/lectures/lecture-02-p612-shamir.pdf#page=2) over GF(256) with reduction polynomial 0x11b, in the polynomial basis with the low bit as the constant term. Use an established library and a CSPRNG. For each byte of K independently, use that byte as the constant and a fresh uniformly random field element as the linear coefficient. Evaluate at x = 1, 2, 3. Concatenate each holder's 32 evaluations in input order to obtain Y.
4. For each holder compute the 65-byte release `B || x || Y`. Put its SHA-256 digest in the manifest at the holder's position. The manifest is public. Only use high-entropy keys. It permits offline checks of a proposed key or share.
5. Seal `x || Y` under that holder's wrapping key using the [separate value rows profile](../SPEC.md#108-separate-value-rows), context `"senuelo/recovery/1/share" || d || B || x || S` and d synthetic alternatives. Each alternative is x followed by 32 fresh random bytes. Persist the code word and every encrypted row for that holder together. Keep the three packages in separate custody.
6. Check delivery and run a recovery drill before retiring any prior set. Discard partial output on failure. Retry with fresh randomness. There is no transaction across custodians.

## Release and restore

1. Each custodian checks authorization and the expected scope, manifest and holder identity independently. Use the manifest policy and holder context to open the complete set of value rows with the local wrapping key in one consistent snapshot. Verify the authenticated value is exactly 33 bytes and begins with x. Prefix B. Check the release digest against the pinned manifest before sending that release over a confidential, authenticated channel.
2. The combiner MUST receive exactly two releases from distinct authorized holders. Validate each length, set ID, holder and digest against the trusted manifest. Do not accept caller-selected thresholds, substitute synthetic entries or search combinations.
3. Combine only the two verified `x || Y` values with a Shamir library compatible with the specified field and encoding to recover the 32 bytes at coordinate zero. Recompute T with the expected S, d and B. Compare digests and key checks in constant time. Return K only after the match. All failures return the same field error with no key or partial share output.
4. Import K into the authorized key manager for the expected epoch. Verify an existing field and retire temporary release files and key copies. Clear transient secret buffers where possible. File removal cannot guarantee erasure of backups, snapshots or storage media.

## Guarantees and limits

The polynomial supplies recovery with one missing custodian. Decoys conceal the genuine share's position within a holder's encrypted record under the [snapshot assumptions](../SPEC.md#81-observer). They contribute no votes, repair capability or claim of extra confidentiality. One damaged row makes that holder unavailable. A second unavailable holder prevents restore. Retain a complete package per holder.

The combiner sees K. Recovery authorization does not govern ordinary reads. Replacing a manifest cannot revoke an old pair of releases. After exposure, [rotate the master key](../SPEC.md#74-rotation), migrate the fields, provision a fresh set and handle backups under the retention policy. Public metadata includes the count, sizes and set membership. No multi-store anonymity or additional security from the number of decoys is claimed.

## Conformance

The [R1 vector](../vectors/recovery.json) uses a public synthetic key, two decoys per custodian and fixed coefficients for reproducibility. All binary fields are lower-case hexadecimal. Each holder's package occupies 1,016 bytes. A reader MUST reproduce the three releases exactly and recover the listed key from each of the three distinct pairs in either order. It MUST reject duplicated releases, a changed scope, a release from another set, an incorrect key check and a package missing any row. A writer MUST draw new randomness on every operation. Never use the fixture inputs for live custody.
