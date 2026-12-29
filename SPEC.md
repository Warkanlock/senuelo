# Señuelo field protection specification

**Alpha specification.** This draft defines wire format v1 for interoperability testing. The version byte identifies the record layout. Specification maturity and software releases are tracked separately. The words MUST, MUST NOT, SHOULD and MAY follow [BCP 14](https://www.rfc-editor.org/rfc/rfc8174). An implementation change cannot redefine these bytes.

## 1. Scope

An application replaces a field with a **code word**, an opaque public reference. A **constellation** is one protected record containing four slots. One slot contains the field. The other three contain **decoys**, synthetic fields supplied by the application. A **token** is the deterministic lookup index for a code word in its context.

Kerckhoffs's principle applies. The only persistent secret is a 32-byte master key outside the database. Algorithms, schema, decoy policy, context and reference bytes are public. See the [threat model](docs/threat-model.md) for the observer and the [prior art](docs/prior-art.md) for the limits of each goal.

## 2. Inputs and domain

All lengths count octets. Indexes start at zero. Concatenation uses `||`. Integers use unsigned big-endian encoding. Quoted labels are exact ASCII with no terminator. No field undergoes Unicode normalization, compression or implicit conversion.

- The master key K MUST be sampled uniformly with an operating system CSPRNG.
- Context C is 1 to 65,535 public bytes from an authoritative application source. It MUST unambiguously identify the tenant, logical record and field across reads. Use a fixed schema or length-prefix components. A value supplied solely by the stored row cannot independently authenticate that row's identity.
- The input is one real value and three ordered decoys, each 0 to 253 bytes. Empty and repeated values are permitted. The caller MUST apply the same domain constraints to all four. The API never guesses an application distribution.
- Clocks MUST NOT contribute to keys, placement, code words or nonces. All random draws MUST use the operating system CSPRNG and abort on failure.

## 3. Binary objects

A code word W is 32 fresh uniform bytes. A token T is 32 bytes. Both are opaque binary strings. A record R is exactly 1,188 bytes. There is no base64, text encoding or native structure padding on the wire.

| Record offset | Length | Meaning |
| ---: | ---: | --- |
| 0 | 4 | Header H, hexadecimal `53 4e 4c 01` |
| 4 | 296 | Slot 0 |
| 300 | 296 | Slot 1 |
| 596 | 296 | Slot 2 |
| 892 | 296 | Slot 3 |

Slot i starts at offset `4 + 296*i`. Relative offsets 0 through 23 hold a 24-byte nonce. Offsets 24 through 279 hold 256 ciphertext bytes. Offsets 280 through 295 hold the full 16-byte authentication tag.

| Plaintext offset | Length | Meaning |
| ---: | ---: | --- |
| 0 | 1 | Role, 1 for the real field or 0 for a decoy |
| 1 | 2 | Value length n |
| 3 | n | Exact value |
| 3 + n | 253 − n | All zero bytes |

Unknown versions, trailing bytes, repeated nonces within one record, other roles, invalid lengths, nonzero padding and any real-slot count other than one MUST be rejected.

## 4. Derivation and lookup

Use [HKDF-SHA-256, RFC 5869 sections 2.2 and 2.3](https://www.rfc-editor.org/rfc/rfc5869#section-2) and [HMAC-SHA-256](https://www.rfc-editor.org/rfc/rfc2104). The salt is the code word. Two different labels separate the purposes.

```text
PRK = HKDF-Extract(salt=W, IKM=K)
L   = HKDF-Expand(PRK, info="senuelo/v1/lookup", L=32)
E   = HKDF-Expand(PRK, info="senuelo/v1/slots",  L=32)
T   = HMAC-SHA-256(L, H || W || uint16(len(C)) || C)
```

Compute T inside the trusted application. The lookup uses the entire token as an equality key. The store MUST return the entire R in a single logical read. There is no slot-specific query. T does not take the field value as input.

## 5. Write

1. Sample W. Draw one uniform byte and take its low two bits as the real position j. Each position has 64 preimages. Assign decoys in caller order to the remaining positions in increasing index order.
2. Derive T and E. Draw four independent 24-byte nonces in slot order. Abort the write on an internal duplicate.
3. For each i in increasing order, form the 256-byte plaintext above. Set associated data to `H || T || uint8(i)`. Encrypt with [XChaCha20-Poly1305-IETF](https://doc.libsodium.org/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction) using E, the slot nonce and that associated data. Append nonce, ciphertext and tag to H in order. The construction is [draft-irtf-cfrg-xchacha-03 section 2](https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-xchacha-03), using the [RFC 8439 AEAD](https://www.rfc-editor.org/rfc/rfc8439#section-2.8) internally. XChaCha is an established library construction documented in a draft.
4. Return W, T and R. Store W on the application row and insert the pair (T, R) into a separate relation atomically. Enforce uniqueness for T and for W within the application's reference namespace. A collision MUST abort the transaction. A retry starts with entirely fresh randomness. Never upsert over a conflicting token.

Generated reference randomness is independent of the record. For q draws the probability of a code word collision is at most q(q−1)/2^257 by the union bound. For q at most 2^32 this is below 2^-193. The probability of a repeated nonce among four draws is at most 6/2^192 per write. These are sampling bounds only.

## 6. Read and failures

Derive T and E from K, C and W. Retrieve R by T. Verify its framing and authenticate every slot with the associated data in section 5. Validate all four plaintexts and require one real role. Release only its value after complete verification. Implementations MUST avoid early return based on a secret role, use a library with constant-time tag checks, and avoid indexing memory or a database by the recovered position. Scan all four candidates and select the full padded buffer before truncation. The caller learns the output length.

Expose one failure to an untrusted caller for a missing row, invalid context, unavailable record, authentication error or malformed value. Never return partial plaintext or reveal the failing slot. Do not log key material, plaintext, tokens or candidate-specific results. Equal error values do not equalize database, transport or process timing. Services MUST address those channels separately. Resource failures MUST fail closed.

## 7. Storage and lifecycle

The relational profile uses `senuelo_records(token, record)`. Use a unique non-null 32-byte binary token as primary key and one non-null 1,188-byte binary record. Enforce lengths and binary types. Do not persist roles, plaintext, slot lengths, keys or decoy-only metadata. Use bound binary parameters. A transaction-aware adapter must let callers insert or delete the protected row in the same transaction as the application reference. Read by T only. No application plaintext should ever enter database logs, temporary tables or migrations.

A key owner generates K once, stores it in an external key manager, limits access to the trusted application and backs it up separately. This version takes no passwords. Human passwords MUST NOT be used as keys. A password provisioning profile would require a separate specification with [Argon2id parameters](https://www.rfc-editor.org/rfc/rfc9106#section-4), salt and recovery policy.

Rotate by provisioning an independent K2 and a public application epoch. For each row in a transaction, verify under its current epoch, sample fresh decoys, seal under K2, insert the new pair, replace W and the epoch conditionally on the original reference, and remove the old pair. Roll back on any failure. Retry only unconverted rows. Keep both keys until all clients, replicas and required backups are accounted for. Remove retired keys from memory, key storage and recoverable backups according to the retention policy. Losing a key prevents normal recovery. Deleting a row alone cannot erase historical snapshots. An implementation SHOULD erase transient secret buffers when practical.

## 8. Security argument and limits

Fix two histories with equal leakage in the [snapshot experiment](docs/threat-model.md). Give the observer even the association of application rows to constellations. Assume independent uniform randomness, HKDF outputs computationally indistinguishable from independent keys at distinct public salts and labels, HMAC a PRF, and nonce-respecting AEAD confidentiality and ciphertext integrity. These are assumptions about the libraries and their use. No new hardness assumption about decoys is needed.

Condition on distinct code words. Replace the two derived keys per code word by independent random keys, then replace keyed lookup outputs by consistent random labels. The cost is bounded by the corresponding multi-user HKDF and PRF distinguishing advantages. For each of q records with four distinct nonces, replace the encrypted plaintexts with equal-length zero strings under the same public associated data. This costs at most the sum of q four-query AEAD confidentiality advantages. The resulting view depends only on leakage and public randomness. In particular the role bit, order of the candidates, values and lengths no longer affect that view. A simulator can sample labels and encrypt zeros in this last experiment. The total distinguishing gap is bounded by those terms plus the sampling bounds in section 5, applied to both histories. Physical metadata must be simulatable from the declared leakage for this argument to extend to physical files. This is a conditional argument, not a certification of an engine.

Position guessing in that final view succeeds with probability 1/4. The same argument protects mapping and value equality in a snapshot, conditional on equal public information. Authentication binds the context through T, record position and header. Returning a fresh modified authenticated slot requires an AEAD forgery under these assumptions, absent a token or key collision. Replaying a complete earlier valid state remains possible. This protocol offers no freshness guarantee.

The envelope hides a slot's role in the stated experiment. This alone does not establish that decoys add confidentiality over ordinary padded authenticated encryption. A plausible plaintext claim requires the independent population evidence in the threat model. Four equally formatted encrypted slots cannot supply that evidence. Queries reveal the token accessed, timing, frequency and result size. Updates, repeated observations, transaction locality, foreign keys and logs can link versions. There is no ORAM, coercion resistance, intrusion alarm or protection after key compromise.

## 9. Conformance

[The v1 fixtures](vectors/v1.json) encode every octet string as lowercase hexadecimal. Arrays follow slot order. For fixtures only, replace the random draws with the provided code word, position byte and four nonces. Never expose this facility in the production interface. Implementations MUST reproduce the lookup token and complete record exactly, open the original bytes and reject the specified invalid cases. Compare all bytes independently of the implementation under test. Version changes require a new header, labels and fixtures.
