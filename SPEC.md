# Señuelo field protection specification

**Alpha specification · Configurable decoys**

Señuelo lets an application use a sensitive field by reference. Support can request a pickup text for order 84 without ever receiving the phone number.

**Architecture example (informative).** At checkout, the writer saves a fresh public 32-byte reference on the order. The reference is independent of the number. In the same transaction the writer saves the encrypted number and its decoys in a second table. A report can read the order ID and amount alone.

The messaging service checks permission for order 84. It computes a lookup token from the reference, the [field context](#23-field-context) and a key held outside the database. The token locates a packed record. For separate rows, the service also uses the configured count to derive the row IDs. Neither layout needs a directory linking references to entries. The application controls [who can read each table and use the key](docs/implementation-guide.md#separate-postgresql-permissions).

**Why decoys?** A single encrypted field has one possible location. Señuelo places the real value at random among [generated](#25-automatic-decoys) or application-supplied alternatives. It encrypts each value and its role together. A [snapshot reader](#81-observer) may know all the alternatives and which rows belong together. The [position-hiding goal](#83-security-argument) concerns which row or slot contains the real value. Encryption protects the contents. The protocol claims [no additional plaintext confidentiality](#84-limits) from decoys.

**Start with the [configurable format](#10-configurable-records).** Choose 1 to 255 decoys. Keep one [packed record](#101-public-header-and-size) or use [separate value rows](#108-separate-value-rows). The service checks every slot before releasing the value. A missing or altered decoy fails the read.

**Implementers.** The [current vectors](#106-conformance) cover both layouts. The [billing guide](docs/implementation-guide.md#independent-data-sources) shows how to use independent branch keys. The [worked examples](#92-worked-example) also cover fixed-count compatibility. The alpha specification awaits independent review. The [wire identifier](#95-versioning) and software release are separate.

**Design origins.** The [code word proposal](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) inspired the reference on the application row. Work on [recovering missing data across stores](https://arxiv.org/abs/2409.07490) informed the optional [key recovery profile](protocol/recovery.md). The [design foundations](docs/prior-art.md#design-foundations) distinguish those ideas from the algorithms specified here.

**Contents**

1. [Scope](#1-scope) covers the vocabulary, conformance language and operations.
2. [Inputs and domain](#2-inputs-and-domain) specifies octets, field identity and randomness.
3. [Binary objects](#3-binary-objects) gives the record, slot and plaintext layouts.
4. [Derivation and lookup](#4-derivation-and-lookup) specifies keys, tokens and authenticated data.
5. [Write](#5-write) defines candidate placement and record creation.
6. [Read and failures](#6-read-and-failures) defines verification, resolution and rejection.
7. [Storage and lifecycle](#7-storage-and-lifecycle) covers database transactions, key custody and rotation.
8. [Security argument and limits](#8-security-argument-and-limits) states the observer, leakage and assumptions.
9. [Conformance](#9-conformance) provides test vectors, an example, rejection cases and a checklist.
10. [Configurable records](#10-configurable-records) defines configurable counts, byte layouts, migration, test vectors, measured costs and [separate value rows](#108-separate-value-rows).

Sections 1 through 9 specify shared operations and fixed-count compatibility. Section 10 gives the exact parameters for configurable records. A reader selects one format before lookup and never retries another on failure.

## 1. Scope

The unit of protection is one application field at one logical identity. The application authorizes each operation, chooses the key, constructs the field context and either supplies decoys or selects a [generation policy](#25-automatic-decoys). The core transforms byte strings. Storage retrieves whole records, either directly or by collecting every slot. A deployment can implement these responsibilities in the same process.

**Decoy count.** Let `d` be the public number of decoys and `n = d + 1` the slot count. The packed record carries `d` in its header. A separate-row reader takes `d` from the field policy. For compatibility, the fixed-count format always uses three decoys and carries no count byte. No count is optimal for every application.

Kerckhoffs's principle applies. The [snapshot model](#81-observer) assumes the observer knows the protocol, implementation, schema, context, decoy policy and every stored byte.

**What stays private.** The master key is the only persistent cryptographic secret for a key epoch. The application protects [derived keys](#73-key-management), candidate plaintexts and the real slot's position during processing. The [worked example](#92-worked-example) shows these values for a synthetic record so implementers can check their results. Never publish them for an application record.

### 1.1 Terminology

| Term | Meaning |
| --- | --- |
| **Field** | A bounded byte string belonging to a logical identity. The real field value is `V`. |
| **Context** | Public bytes `C` identifying the authorized tenant, logical record and field. |
| **Master key** | Secret `K` held by the application outside the database. |
| **Epoch** | Public application identifier for a key generation. It helps a reader select `K`. |
| **Candidate** | Either `V` or one value in the ordered decoy list `D`. |
| **Decoy** | A synthetic value supplied or generated alongside the real value. It satisfies the same field rules as `V` and has the decoy role. |
| **Code word** | The random public reference `W` on the application row. It carries no authority and is separate from the encrypted candidates. |
| **Token** | The deterministic, keyed binary index `T` for `K`, `C` and `W`. |
| **Frame** | A 256-byte plaintext encoding of one role, length, candidate and padding. |
| **Slot** | A nonce, encrypted frame and authentication tag at public index `i`. |
| **Constellation** | The slots for one write of a field. Exactly one frame has the real role. |
| **Record** | The binary representation `R` of a constellation, including its version header. |

**Example.** For a free-text field, the application supplies `real-value` as the value to recover and `fake-value-1`, `fake-value-2` and `fake-value-3` as decoys. If [placement](#52-placement) selects slot 2, the order before encryption is `fake-value-1`, `fake-value-2`, `real-value`, `fake-value-3`. A successful `Open` returns only `real-value`. The labels here illustrate the roles. The protocol never looks for a prefix or a similarity between strings.

### 1.2 Conformance language

MUST, MUST NOT, SHOULD and MAY have the meanings defined by [RFC 2119](https://datatracker.ietf.org/doc/html/rfc2119) and [RFC 8174](https://datatracker.ietf.org/doc/html/rfc8174) when written in uppercase.

The object layouts, algorithm results, validation rules and requirements for each applicable role are normative. Examples, counterexamples, rationale and the security argument are informative. Examples cannot override a layout or relax a rejection rule.

Algorithms specify observable results and required processing constraints. Implementations MAY combine steps, use different names or reuse memory if they preserve the specified bytes, failure behavior, access pattern and secret-independent selection. An optimized implementation is subject to the same [conformance tests](#9-conformance).

### 1.3 Operations

| Operation | Inputs | Successful result |
| --- | --- | --- |
| [GenerateKey](#73-key-management) | Operating system randomness | `K` |
| [Seal](#53-seal) | `K`, `C`, `V`, `D` and fresh randomness | `(W, T, R)` |
| [Lookup](#43-lookup) | `K`, `C`, `W` | `T` |
| [Open](#61-open) | `K`, `C`, `W`, `R` | `V` |
| [Resolve](#62-resolve) | `K`, `C`, `W` and a record fetch operation | `V` |

These signatures describe packed records. [Separate value rows](#108-separate-value-rows) use the same record bytes with an application-supplied count and a batch fetch by row ID. Each operation can instead return [Failure](#63-failure-behavior). For every successful `Seal(K, C, V, D)` returning `(W, T, R)`, a conforming reader with unchanged inputs satisfies the following identities.

```text
Lookup(K, C, W)         = T
Open(K, C, W, R)        = V
Resolve(K, C, W, fetch) = V    when fetch(T) returns exactly R
```

Select the format from trusted policy before lookup. The prefix `P` is implicit in each operation below. The three outputs of `Seal` are separate binary objects. The protocol defines no combined file, RPC envelope, network transport, authorization mechanism or search by plaintext. The [relational profile](#71-relational-profile) specifies how to persist those objects.

## 2. Inputs and domain

### 2.1 Notation

A byte is an octet. Byte offsets and array indexes start at zero. Numbers are decimal unless marked as hexadecimal. In byte sequences such as `01 00 13`, each pair of hexadecimal digits represents one byte. Spaces have no encoded representation. Quoted protocol labels stand for their exact ASCII bytes without a terminator.

```text
len(X)       number of bytes in X
X[a:b]       bytes at indexes a through b - 1, with 0 <= a <= b <= len(X)
X[i]         byte at index i interpreted as an unsigned integer
X || Y       concatenate X and Y with no separator
Bytes(n)     a string of exactly n bytes
Zero(n)      n zero bytes, including the empty string when n = 0
uint8(n)     one byte encoding an integer from 0 to 255
uint16(n)    two bytes encoding an integer from 0 to 65535, most significant first
```

A range written as “through” includes both endpoints. A slice excludes its right endpoint. Arithmetic in pseudocode uses mathematical integers. Implementations MUST check bounds before converting lengths to a narrower type or using them as offsets.

### 2.2 Input validation

Validate the inputs required by the requested operation. Every length in the table counts bytes. Values outside the stated domain MUST fail.

| Object | Permitted length or count | Interpretation |
| --- | ---: | --- |
| `K` | 32 bytes | Uniformly sampled master key |
| `C` | 1 to 65,535 bytes | Authoritative [field context](#23-field-context) |
| `V` | 0 to 253 bytes | Real value |
| `D` | 1 to 255 entries | Ordered decoys `D[0]` through `D[d-1]`. Exactly 3 for fixed-count records |
| Each `D[i]` | 0 to 253 bytes | One decoy |
| `W` | 32 bytes | Code word |
| `T` | 32 bytes | Full lookup token |
| `R` | `len(H) + 296 × n` bytes | One complete [record](#31-record-layout) for the selected format |

The protocol performs no text conversion, normalization, compression, trimming or implicit termination. An embedded zero byte is data. A successful empty result has length zero and is distinct from a missing field and from Failure. How an application represents absence is outside this specification.

The application MUST apply the same domain constraints to all candidates. For example, if the field accepts any valid email address, the decoys can have unrelated names and domains. Equal values, including a decoy identical to `V`, are permitted. Implementations MUST preserve candidate bytes and decoy order. The encrypted role identifies the field even when every value is identical. The [limits on plausibility](#84-limits) apply independently of format validation.

**Example.** A field consisting of the three bytes `41 00 42` has length three. An interface accepting only zero-terminated strings cannot represent this field without an explicit length.

### 2.3 Field context

`C` MUST unambiguously identify the authorized tenant, logical record and field across reads. The application constructs it from trusted identity information and supplies the same bytes to the writer and reader. An identity taken solely from the stored row cannot independently authenticate that row's identity.

Use a fixed schema or length-prefix each variable-width component so there is only one possible decoding. If the application encodes text, the character encoding and normalization policy belong to that schema. A change to the context changes the [lookup input](#43-lookup). To migrate a field, read it under the original context and seal it again under the new one.

**Example.** An application with canonical decimal IDs and a fixed field name can encode `tenant/8/customer/42/email` as 26 ASCII bytes. The token input includes the two-byte prefix `00 1a` immediately before those bytes.

**Counterexample.** Concatenating variable-width decimal IDs without a delimiter encodes tenant `1` and customer `23` the same way as tenant `12` and customer `3`. A single length prefix on the entire context does not repair the ambiguity inside it.

### 2.4 Randomness

All protocol random draws MUST come from an operating system cryptographically secure pseudorandom number generator. A failed or incomplete draw MUST abort the operation. Time may appear as public application metadata. Clocks MUST NOT supply any part of a key, code word, position or nonce.

| Draw | Bytes | Frequency |
| --- | ---: | --- |
| Master key `K` | 32 | Once per independent key generation |
| Code word `W` | 32 | Once per write attempt |
| Position byte `b` | 1 | Repeat until [placement](#52-placement) accepts a draw |
| Nonces `N[0]` through `N[n-1]` | n × 24 | Once per write attempt, in slot order |

The raw draws are independent and uniform. For three decoys, an implementation MAY partition a single 129-byte random output into `W`, `b` and four nonces using disjoint slices in that order. Decoy generation uses separate draws. Never derive `W` from an identifier, the field contents, an earlier code word or a sequence number.

Fixed random inputs belong only in a [test harness](#91-test-vectors). They MUST NOT be exposed through a production write interface.

### 2.5 Automatic decoys

A writer MAY accept just one candidate, the real value, with a public policy for generating decoys. The key and trusted context are still required. `Spawn(profile, d)` is an optional application helper before [configurable sealing](#10-configurable-records). Its only inputs are the profile and count. Interfaces with defaults use `opaque` and three decoys. Callers MUST select a policy compatible with the field rules in §2.2. The helper does not infer the domain, inspect the real value or validate business rules.

1. Validate the profile and integer count (1 through 255). For separate rows use the field policy's count. Reject unknown profiles, invalid counts and random source failures with Failure. Do not fall back to automatic generation after an invalid explicit list.
2. Generate `d` independent ASCII strings in order using [fresh randomness](#24-randomness). Sample with replacement. Repeats, including matches with the real value, MUST be retained. Draws MAY be batched using disjoint bytes.
3. Pass the resulting list unchanged to the existing writer. Return only the usual sealed output. Persist no generator metadata, plaintext list, seed or position. Readers never regenerate decoys. All slots MUST verify as usual. A generation error MUST leave no partial field.

| Profile | Rule for one decoy |
| --- | --- |
| `opaque` | Encode 16 random bytes in order as 32 lowercase hexadecimal ASCII characters, including leading zeroes. Use for fields that accept arbitrary strings of this form. |
| `email` | Append `@example.invalid` to a fresh opaque string. The suffix uses the [reserved .invalid domain](https://www.rfc-editor.org/rfc/rfc2606.html#section-2). |
| `phone` | Draw one byte until it is below 200. Append its remainder modulo 100 as two decimal digits to `+120255501`. This selects a [fictional number](https://www.nanpa.com/numbering/555-line-numbers) with two accepted byte values per suffix. |

**Conformance examples.** Bytes `000102030405060708090a0b0c0d0e0f` produce the text `000102030405060708090a0b0c0d0e0f` for `opaque` or `000102030405060708090a0b0c0d0e0f@example.invalid` for `email`. For three phone decoys, bytes `c8 ff 00 63 c7` discard the first two draws and produce `+12025550100`, `+12025550199`, `+12025550199`. Fixed draws are for tests only.

These profiles supply syntactically simple alternatives. Anyone seeing the plaintext candidates may recognize them. Use explicit decoys when the application needs a population model, uniqueness or other constraints. The [security limits](#84-limits) and existing wire formats are unchanged.

## 3. Binary objects

### 3.1 Record layout

A record starts with the four-byte prefix `P`. The first three bytes are ASCII `SNL`. The fourth is a binary format identifier. Use exactly one row of this table. Byte sequences are hexadecimal.

| Format | Prefix `P` | Full header `H` | Slots | Record bytes |
| --- | --- | --- | ---: | ---: |
| [Configurable](#101-public-header-and-size) | `53 4e 4c 02` | `P \|\| uint8(d)` | `d + 1` | `5 + 296 × (d + 1)` |
| Fixed-count compatibility | `53 4e 4c 01` | `P` | 4 | 1,188 |

```text
CodeWord = Bytes(32)
Token    = Bytes(32)
Record   = H || Slot[0] || ... || Slot[n-1]
Slot[i]  = N[i] || X[i] || U[i]
N[i]     = Bytes(24)
X[i]     = Bytes(256)
U[i]     = Bytes(16)
```

Readers MUST reject an incorrect length, incorrect magic prefix, unknown format or trailing data. Reject a zero count. No native structure padding, text wrappers, base64 or hexadecimal encoding appears in these binary objects.

### 3.2 Slot layout

For `0 <= i < n`, set `s = len(H) + 296*i`. The slot is `R[s:s+296]`. The offsets below are relative to the slot. Upper bounds are exclusive.

| Slice | Field | Bytes |
| --- | --- | ---: |
| `[0:24]` | Nonce `N[i]` | 24 |
| `[24:280]` | Ciphertext `X[i]` | 256 |
| `[280:296]` | Authentication tag `U[i]` | 16 |

The nonces MUST be pairwise distinct within the record. With three decoys, configurable slot offsets are 5, 301, 597 and 893. Fixed-count offsets are 4, 300, 596 and 892.

### 3.3 Plaintext frame

Each slot protects exactly one 256-byte frame `F`. Let `m` be the unsigned integer encoded in `F[1:3]`.

| Slice | Length | Valid contents |
| --- | ---: | --- |
| `F[0:1]` | 1 | `01` for the real field or `00` for a decoy |
| `F[1:3]` | 2 | `uint16(m)` with `0 <= m <= 253` |
| `F[3:3+m]` | `m` | Candidate bytes, unchanged |
| `F[3+m:256]` | `253 - m` | All bytes zero |

A valid constellation contains exactly one real role and `d` decoy roles. All frames, including decoys, MUST pass every check. A syntactically valid frame is insufficient without [authentication](#61-open).

**Examples.** An empty real value gives `01 00 00` followed by 253 zero bytes. A decoy containing `41 00 42` gives `00 00 03 41 00 42` followed by 250 zero bytes. A 253-byte real field begins with `01 00 fd` and occupies the remainder of the frame without padding.

**Counterexamples.** A frame beginning with `02 00 00` has an unknown role. A frame beginning with `01 00 fe` claims 254 bytes. In a frame beginning with `00 00 00`, any nonzero byte after offset 2 violates the padding rule.

## 4. Derivation and lookup

### 4.1 Primitives

Señuelo fixes a single set of primitives. No algorithm negotiation or optional tag length appears in the record.

| Purpose | Construction | Parameters |
| --- | --- | --- |
| Derive subkeys | [HKDF with SHA-256](https://datatracker.ietf.org/doc/html/rfc5869#section-2) | 32-byte salt, 32-byte input key material, two separate 32-byte expansions plus one for [separate rows](#108-separate-value-rows) when used |
| Index a record | [HMAC with SHA-256](https://datatracker.ietf.org/doc/html/rfc2104#section-2) | 32-byte key and full 32-byte output |
| Protect a slot | [XChaCha20-Poly1305-IETF](https://doc.libsodium.org/secret-key_cryptography/aead/chacha20-poly1305/xchacha20-poly1305_construction) | 32-byte key, 24-byte nonce, 38-byte associated data for configurable records or 37 bytes for fixed-count records, 256-byte frame, 16-byte tag |

The extended-nonce construction is described in [draft-irtf-cfrg-xchacha-03, section 2](https://datatracker.ietf.org/doc/html/draft-irtf-cfrg-xchacha-03#section-2). It uses the [RFC 8439 authenticated encryption construction](https://datatracker.ietf.org/doc/html/rfc8439#section-2.8) internally. Use an established implementation of the 24-byte nonce variant. An API requiring a 12-byte caller nonce is incompatible with this profile.

### 4.2 Derive

`Derive(K, W)` accepts a validated master key and code word. It produces the lookup key `L` and slot key `E`. The salt is the code word. Both expansions start from the same pseudorandom key `PRK` and use different ASCII labels.

```text
PRK = HKDF-Extract(salt=W, IKM=K)
L   = HKDF-Expand(PRK, info=lookup_label, length=32)
E   = HKDF-Expand(PRK, info=slot_label, length=32)
```

| Prefix byte 3 | `lookup_label` (17 bytes) | `slot_label` (16 bytes) |
| --- | --- | --- |
| `02` | `senuelo/v2/lookup` | `senuelo/v2/slots` |
| `01` | `senuelo/v1/lookup` | `senuelo/v1/slots` |

The spelling in the labels is lowercase ASCII `senuelo`. Implementations MUST NOT append a zero terminator, expand one 64-byte stream and split it, or reuse one result for both purposes. An implementation MAY defer the expansion of `E` until a record is available. None of `PRK`, `L` and `E` belongs in the stored objects.

### 4.3 Lookup

`Lookup(K, C, W)` returns `T`. Validate the three inputs as specified in [input validation](#22-input-validation), then obtain `L` by [Derive](#42-derive). Compute the following inside the trusted application.

```text
M = P || W || uint16(len(C)) || C
T = HMAC-SHA-256(key=L, message=M)
```

The length of `M` is `38 + len(C)`. Bytes 0 through 3 are the prefix without the count, 4 through 35 are the code word, and 36 through 37 encode the context length. Context starts at offset 38. The index uses all 32 output bytes. Do not truncate, rehash or hex-encode the token before binding it as the binary equality key.

Neither the field value nor a decoy enters the lookup message. Repeated lookups for the same `K`, `C` and `W` produce the same token. A successful lookup calculation does not establish that the record exists or authenticates.

### 4.4 Associated data

For slot `i`, where `0 <= i < n`, define `AssociatedData(H, T, i)` as follows.

```text
A[i] = H || T || uint8(i)
```

Authenticate the entire header, including the count byte when present. The final byte is the zero-based slot index. The associated data is authenticated but occupies no extra space in the record. A reader MUST reconstruct it with the locally derived token and the public position of the slot being checked. The role byte is inside the encrypted frame.

## 5. Write

### 5.1 Frame

`Frame(role, value)` encodes a validated candidate using the [plaintext layout](#33-plaintext-frame).

1. Require `role` to be 0 or 1.
2. Set `m = len(value)`. Require `m <= 253`.
3. Return `uint8(role) || uint16(m) || value || Zero(253 - m)`.

A writer reusing storage MUST initialize the entire frame, including all padding. Bytes outside the current input length cannot carry through from an earlier write.

### 5.2 Placement

Draw an independent byte `b`. Repeat while `b >= 256 - (256 mod n)`. Set `j = b mod n` from the accepted draw. When `n = 256`, accept every byte. Calculate the threshold in a type that can represent 256.

For the three-decoy example, every draw is accepted. The index of the real slot is `j = b mod 4`, equivalently the low two bits of `b`. Each possible index has exactly 64 preimages among the 256 byte values. Place the decoys in their original order in the remaining positions.

| `j` | Slot 0 | Slot 1 | Slot 2 | Slot 3 |
| ---: | --- | --- | --- | --- |
| 0 | `V` | `D[0]` | `D[1]` | `D[2]` |
| 1 | `D[0]` | `V` | `D[1]` | `D[2]` |
| 2 | `D[0]` | `D[1]` | `V` | `D[2]` |
| 3 | `D[0]` | `D[1]` | `D[2]` | `V` |

The table specifies the result. A fixed-access implementation can start with one real frame followed by the `d` decoy frames. For each `i` from 0 through `n - 2`, conditionally exchange the complete frames at `i` and `i + 1` when `i < j` using constant-time selection. Process every pair in that order. Assign nonces by final slot position. Neither `b` nor `j` is written separately.

### 5.3 Seal

`Seal(K, C, V, D)` produces a fresh code word, token and authenticated record.

1. Require valid [inputs](#22-input-validation), including the count for the selected format. Set `d = len(D)`, `n = d + 1` and form `H` as in [section 3.1](#31-record-layout).
2. Obtain `W`, the accepted `b` and `N[0]` through `N[n-1]` as specified in [randomness](#24-randomness). If any two nonces are equal, return Failure.
3. Compute `T = Lookup(K, C, W)` and obtain `E` from [Derive](#42-derive).
4. Form one `Frame(1, V)` and `d` decoy frames `Frame(0, D[i])`. Apply [placement](#52-placement) to obtain frames `F[0]` through `F[n-1]`.
5. Initialize `R` with `H`.
6. For each `i` from 0 through `n-1`, perform the following steps in order.
   1. Set `A[i] = AssociatedData(H, T, i)`.
   2. Encrypt `F[i]` with XChaCha20-Poly1305-IETF under `E` with nonce `N[i]` and associated data `A[i]`. Obtain ciphertext `X[i]` and tag `U[i]`.
   3. Append `N[i] || X[i] || U[i]` to `R`.
7. If all steps succeed, return `(W, T, R)`. Any failure discards the incomplete result.

For a combined AEAD interface, the 272-byte encrypted output already contains `X[i] || U[i]`. Prefix the nonce once. A detached interface returns the same ciphertext and tag separately.

The writer MAY reuse a caller-owned buffer for the record. Given identical test inputs and random draws, an in-place writer MUST produce the same objects as any other writer. Buffer ownership and zeroing guarantees on error belong to the interface. No interface may expose an incomplete write as a successful record.

A successful `Seal` completes the byte transformation. Persistence requires a separate [atomic transaction](#72-transactions).

## 6. Read and failures

### 6.1 Open

`Open(K, C, W, R)` recovers the original value from a record already available to the caller. It does not query storage. The implementation MUST use a library with constant-time tag verification.

1. Validate `K`, `C` and `W`. Validate the [selected header and exact length](#31-record-layout) before allocating buffers. Set `n` from the validated slot count.
2. Compute `T = Lookup(K, C, W)` and obtain `E` from [Derive](#42-derive).
3. Parse all `n` [slots](#32-slot-layout). Set `valid` to whether the nonces are pairwise distinct.
4. For each `i` from 0 through `n-1`, authenticate and decrypt `X[i]` with tag `U[i]` under `E`, nonce `N[i]` and `AssociatedData(H, T, i)`. Accumulate all results into `valid`. A failed tag makes the final outcome Failure. No bytes from a failed decryption can be accepted as a frame.
5. Check every authenticated [frame](#33-plaintext-frame) for a valid role, length and zero padding. Accumulate any invalid result into `valid`. The length check must precede any length-dependent slice.
6. Scan all candidates, require exactly one real role and select the entire 256-byte frame for that role. Reject the record if `valid` is false or the role count differs from one.
7. Decode the value length `m` from the selected frame. Only now return its bytes at `[3:3+m]`.

The implementation MUST NOT terminate early on a secret role, fetch a particular slot by role or use the recovered position as a memory index. A fixed scan can count real roles and conditionally copy each full frame into a private buffer. A failed decryption can participate with an inert dummy frame while the operation retains its failure flag. The success path releases only `V` and its length.

**Counterexample.** A reader that finds a valid real frame in slot 0 and returns immediately would accept the value even if the last slot's tag failed. This violates whole-record verification.

### 6.2 Resolve

For packed storage, `Resolve(K, C, W, fetch)` combines lookup, one logical record fetch and verification. For [separate rows](#108-separate-value-rows), derive the entire ID set from the field policy and token. Invoke the fetch operation once with that set, reconstruct the record and apply the same verification.

1. Validate the key, context and code word. Invalid inputs fail before invoking `fetch`.
2. Derive the lookup token with [Lookup](#43-lookup).
3. Invoke `fetch(T)` once, using the complete binary token. Require exactly one whole `R`. An absent, ambiguous, incomplete or unavailable result is Failure.
4. Return the result of [Open](#61-open) for `K`, `C`, `W` and the retrieved `R`. The verifier MAY reuse the token and key material derived for this operation.

The packed fetch interface receives the token and returns a complete record or Failure. It never needs the key or candidate position. An application may first need a separate query to read `W` and the epoch. The [transaction rules](#72-transactions) describe the required relationship between those reads. One logical fetch makes no claim about the number of database pages, network packets or storage operations involved.

### 6.3 Failure behavior

Every failed operation returns a single public outcome, **Failure**. The mapping to an exception, status code or result type is language-specific. Untrusted callers MUST NOT receive partial plaintext, the failing slot, a candidate-specific status or an explanation distinguishing the conditions below.

| Condition | Required behavior |
| --- | --- |
| Invalid input or unsupported record version | Reject. Never truncate or silently convert the input. |
| Random source or primitive failure | Discard the result. Do not substitute a clock, counter or fixed value. |
| Repeated nonce in a record | Reject the complete operation. |
| Missing, ambiguous or unavailable lookup | Return Failure without releasing a field. |
| Failed tag, bad frame or incorrect role count | Reject the entire record, including all otherwise valid slots. |
| Transaction conflict or failed mutation | Roll back the transaction as described in [storage](#72-transactions). |
| Resource exhaustion | Fail closed. An incomplete result is unusable. |

Do not log master or derived keys, tokens, plaintext, decoys or candidate-specific results. Services MUST address response timing, transport and resource channels separately. A single public error value cannot equalize execution time or conceal database activity.

## 7. Storage and lifecycle

### 7.1 Relational profile

The application stores `W` on its own row. In the packed layout, one row in `senuelo_records_v2` holds `(T, R)`. With three decoys, the reference, token and record occupy `32 + 32 + 1,189 = 1,253` bytes before database overhead. The [implementation guide](docs/implementation-guide.md) gives example schemas and transactions.

| Location | Column | Constraint |
| --- | --- | --- |
| Application relation | Reference | Exactly 32 binary bytes for a protected field, unique within the reference namespace |
| Application relation | Epoch | Public identifier for the master key generation, if more than one is in use |
| `senuelo_records_v2` | `token` | Non-null 32-byte binary primary key |
| `senuelo_records_v2` | `record` | Non-null binary value of exactly `5 + 296 × (d + 1)` bytes, from 597 to 75,781 |

The [separate-row layout](#108-separate-value-rows) stores each slot under its own derived ID and reconstructs `R` during reads. For fixed-count compatibility, `senuelo_records` holds the same size token and a record of exactly 1,188 bytes. Use the [migration procedure](#104-read-and-migration) to move existing fields.

Use binary parameters and enforce binary types and lengths. Packed storage MUST enforce uniqueness on the token alone across the entire protected relation. A composite key permitting the same token with different records fails this requirement. The application owns code word uniqueness. Creating an absent table does not establish the constraints of an existing table.

The application MUST NOT persist keys, candidate plaintexts, real-slot markers, candidate lengths or decoy-only metadata alongside the protected data. Keep plaintext out of database logs, temporary tables, migrations and error reports. A deployment migrating from plaintext must assess the earlier copies separately.

### 7.2 Transactions

A committed protected field pairs one application reference with one recoverable record. For [separate rows](#108-separate-value-rows), apply the following transaction and rotation rules to the complete ID set wherever they refer to a token and record pair. A transaction-aware adapter MUST let the application change both relations in one transaction. Roll back the whole transaction on a failed operation. Do not publish the results of a failed or incomplete transaction.

**Insert.** Seal the field, insert the token and record, and store the reference and applicable epoch atomically. A code word or token collision MUST abort the transaction. Never overwrite an existing pair on conflict. A retry starts a new transaction with entirely fresh write randomness.

**Read.** Authorize the request, read the reference and epoch, select the corresponding key and invoke [Resolve](#62-resolve) with the authoritative context. When a read can overlap a replacement or rotation, use one consistent snapshot for both queries. A reader that started before a rotation may finish with the previous field version. Keep the previous key available until such readers finish.

**Example.** One [SQLite read transaction](https://www.sqlite.org/isolation.html) or a [PostgreSQL repeatable-read transaction](https://www.postgresql.org/docs/16/transaction-iso.html#XACT-REPEATABLE-READ) can supply this snapshot. PostgreSQL read-committed transactions can observe different snapshots on successive statements.

**Replace.** Verify the current record, seal the new value with fresh inputs, insert the new pair, conditionally replace the original reference and applicable epoch, and remove the old pair. Each mutation must affect exactly one intended row. A stale comparison or ambiguous token is a failed operation. The [rotation procedure](#74-rotation) uses this sequence.

**Delete.** Remove the application reference and corresponding token-record pair atomically. A missing or ambiguous target must not cause a multi-row deletion. Deleting a committed record does not erase earlier snapshots.

### 7.3 Key management

`GenerateKey()` returns 32 independent uniform bytes from the operating system random source or Failure. For persistent use, provision one key per epoch, retain it outside the database in a key manager, restrict access to authorized code and maintain separately protected backups. Restore the same bytes after a restart. A newly generated key under a reused epoch cannot recover an earlier field.

Handle `PRK`, `L`, `E` and any derived row address key as transient secrets. Implementations SHOULD erase transient secret buffers when practical. Language runtimes can retain copies. Include replicas, backups and recovery environments in the retention policy.

Human passwords MUST NOT be used as master keys. The protocol has no password-to-key operation. A future password provisioning profile would need its own parameters, salt encoding and recovery policy. [Argon2id guidance](https://datatracker.ietf.org/doc/html/rfc9106#section-4) is background for such a profile.

The optional [two of three key recovery profile](protocol/recovery.md) specifies offline backup and restore. Its three custodian keys belong to the backup system. Field operations still take one master key per epoch.

### 7.4 Rotation

To move protected fields from key `K1` to an independent key `K2`, provision a new public epoch and retain both keys during the transition. The public epoch selects a key. The application stores the epoch outside `R`.

For each field still under the old epoch, execute the following steps in one transaction.

1. Read the current reference `W1` and epoch. Resolve and verify the value under `K1` with its original context.
2. Generate the number of fresh decoys required by the destination policy. Seal the value under `K2` to obtain `(W2, T2, R2)`.
3. Insert `(T2, R2)`. Replace `W1` and the epoch only if the original reference and epoch still match.
4. Remove the old pair using `Lookup(K1, C, W1)`. Commit only after every mutation succeeds.

After a failure, roll back. On resumption, check the committed epoch and retry only unconverted rows. If the outcome of a commit is uncertain, establish the committed state before retrying. Never reinsert a previously generated pair as a blind retry.

Retire the old key only after accounting for active readers, writers, clients, replicas and required backups. Remove retired key material from memory, key storage and recoverable backups according to the retention policy. Loss of the last usable copy prevents normal recovery. Rotation cannot revoke access to data already copied with its key.

### 7.5 Independent databases

A deployment MAY assign a separate database and independently generated master key to each branch. Authorize the branch and field before selecting the database, key epoch, format and layout. Construct `C` from that trusted identity. Keep the application row and all of its encrypted data in the same local transaction. A failure MUST NOT trigger a search across other branches or keys.

**Example.** North and South both have customer 42. Their contexts are `branch/north/customer/42/billing-email` and `branch/south/customer/42/billing-email`. Finance can add invoice totals of $120 and $80 without either key. Each branch worker can recover its own billing address. A process with both keys can recover both addresses given the corresponding data. Enforce separation through key permissions and database access.

An authorized reader of a replica needs access to the same key generation as the writer. The protocol provides no cross-database transaction, global reporting snapshot or automatic key distribution. [Recovery](protocol/recovery.md) restores an individual key independently of database routing.

## 8. Security argument and limits

This section is informative. It summarizes the assumptions and scope of the [threat model](docs/threat-model.md). The [prior art](docs/prior-art.md) explains the choice of goals.

### 8.1 Observer

The observer receives one committed database snapshot after honest operation. It knows the schema, algorithms and public inputs. It can have auxiliary information, including likely field values and known examples. It performs computationally bounded offline analysis without access to the master key, trusted process memory, live queries or a decryption service.

Fix the snapshot profile, public configuration, leakage function and auxiliary information before selecting histories. The observer presents two valid histories with equal allowed leakage. A challenger selects one by a fair coin, samples fresh keys and randomness according to this specification, and provides the resulting snapshot. The observer guesses which history was used. The distinguishing goal is negligible advantage over one half.

The [equal-leakage experiment](docs/threat-model.md#equal-leakage-experiment) treats three questions separately.

| Question | What changes between the two histories |
| --- | --- |
| Slot position | The real position of a target field, with honest placement conditioned on that position |
| Mapping | Which protected value belongs to which of two compatible public references |
| Payload | The value of a protected field, including whether two protected values are equal |

Mapping here concerns the association between a reference and a **plaintext value**. The observer can already know which encrypted record goes with each reference. The protocol makes no general promise to hide that database join.

### 8.2 Leakage

| Observation | Information that may remain visible |
| --- | --- |
| Logical snapshot | Schema, versions, public identifiers and fields, contexts, epochs, timestamps, protected field presence, counts, widths, membership, order, slot indexes and repeated references |
| Physical snapshot | Logical leakage plus sizes and locations of pages, allocation, reuse, transaction boundaries, ordering, retained versions, journals and recorded change timing |
| Live operation | Accessed rows, tokens, lookup repetition, result sizes, timing, frequency, failures and retries |
| Multiple captures | Which rows changed, links between versions, replacements and deletion history |

Both snapshot views include the stored binary objects and public nonces. Fresh random labels are compared by occurrence and equality pattern when matching histories. Two equal values do not force identical references. Other public fields or known facts can still reveal that the values agree.

Only the first two profiles concern the single-copy experiment. Physical protection additionally depends on storage behavior and historical contents. A database export test cannot establish what survives in free pages, journals or prior backups.

### 8.3 Security argument

Assume independent uniform draws, HKDF outputs computationally indistinguishable from independent keys for distinct public salts and labels, HMAC as a pseudorandom function, and nonce-respecting confidentiality and ciphertext integrity for the AEAD.

For `q` record draws in one history, the union bound on a repeated code word is `q(q - 1) / 2^257`. At `q <= 2^32` this bound is below `2^-193`. For `n` slots there are `n(n - 1) / 2` nonce pairs. The probability of a duplicate within a write is at most `n(n - 1) / 2^193`, or `6 / 2^192` for four slots. These are sampling bounds. They do not measure the strength of the complete system.

1. Condition on distinct code words. Replace the lookup and slot keys and any separate address key per code word by independent random keys. The change in the observer's success is bounded by the corresponding multi-user HKDF distinguishing advantage.
2. Replace lookup outputs with consistent random labels under each lookup key. For separate rows also replace the address outputs with consistent random labels under each address key. The cost is bounded by the corresponding HMAC pseudorandom-function advantage.
3. For each record, replace the `n` plaintext frames by equal-length zero strings under the same public associated data and distinct nonces. The cost is bounded by the sum of the `n`-query AEAD confidentiality advantages over the records.
4. In this final experiment a simulator can sample the public labels and nonces and encrypt zeros. Given equal leakage, the hidden role, values and lengths no longer affect this view.

The total gap is bounded by the sum of those terms and the sampling bounds for both histories. The final position-guessing probability is `1/n` for a uniformly placed field. The argument extends to physical files only when the extra metadata can be simulated from the declared leakage. It supplies no engine-specific certification.

Authentication binds each slot to the header, derived token and position. The token incorporates the context and code word. Absent a token or key collision, accepting a fresh modified authenticated slot would require an AEAD forgery under the stated assumptions. A complete earlier valid state can still verify.

### 8.4 Limits

- **Freshness.** Señuelo cannot detect restoration of a complete earlier state. A freshness guarantee requires trusted state independent of the restored copy.
- **Access patterns.** Whole-record retrieval avoids a slot-specific query. It provides neither oblivious access nor history hiding.
- **Plaintext plausibility.** The test with encrypted slots does not show that decrypted decoys resemble real values. A separate population model must account for public information, dependencies, duplicates and selection bias. See the [plaintext experiment](docs/threat-model.md#plausibility-is-a-separate-claim).
- **Added protection.** This specification makes no claim that decoys provide more confidentiality than one padded, authenticated ciphertext.
- **Compromise and availability.** Key or application compromise, coercion resistance, intrusion detection and recovery of missing records lie outside the scope of the snapshot model.

## 9. Conformance

### 9.1 Test vectors

**Public test data.** Use these fixed keys, code words, placement bytes and nonces only to reproduce the test cases. Never use them to protect application data.

**Current format.** Implement the [configurable cases](vectors/v2.json) and, for separate storage, the [row IDs](vectors/rows-v2.json). Follow [section 10.6](#106-conformance) for the input encodings and acceptance checks. The first [worked example](#92-worked-example) traces a rejected draw and the next accepted position.

**Fixed-count compatibility.** The [compatibility vector file](vectors/v1.json) supplies fixed inputs and expected bytes. A separate implementation generated the expected records using Python cryptography 46.0.5, HMAC-SHA-256 and PyNaCl 1.6.2.

The JSON object contains the integer `version` equal to 1, an array `cases` and an array `reject`. Each byte string uses two lowercase hexadecimal digits per byte. The empty string represents zero bytes. The test harness decodes the hexadecimal before performing protocol operations.

| Case field | Interpretation |
| --- | --- |
| `name` | Test identifier |
| `key`, `context`, `value` | `K`, `C` and `V` |
| `decoys` | Three synthetic inputs in caller order |
| `code` | Fixed code word draw `W` |
| `position_byte` | Integer `b` from 0 through 255, before taking the low two bits |
| `nonces` | Four 24-byte draws, in slot order |
| `token` | Expected `T` |
| `record` | Expected complete `R`, including the header |

For each case, compute `Lookup` and compare all 32 bytes. In a test-only writer, substitute the fixed draws for randomness and compare `W`, `T` and all 1,188 bytes of `R`. Independently supply the fixture record to `Open` and compare the exact returned value, including its length. A round trip through a writer and reader with the same encoding error could otherwise appear to pass.

| Case | Position byte | Real slot | What the case checks |
| --- | ---: | ---: | --- |
| `email` | 170 | 2 | Ordered placement and a 26-byte context |
| `binary` | 255 | 3 | Two-byte context starting with zero, 253-byte value and an empty decoy |
| `empty` | 4 | 0 | Empty real value and an identical empty decoy |
| `repeat` | 1 | 1 | All four candidate byte strings identical |

### 9.2 Worked example

**Configurable record.** In the `retry` case, encode `shipping/retry/pickup` and `503176` as ASCII. Use the two decoys and all fixed draws from the [fixture](vectors/v2.json). With three slots, the threshold in [placement](#52-placement) is 255. Discard draw 255. Accept 254 and compute `254 mod 3 = 2`. Preserve decoy order at indexes 0 and 1.

The header is `53 4e 4c 02 02`. The slots begin at offsets 5, 301 and 597. Compare all 893 record bytes and the 32-byte token to the fixture. Including the 32-byte reference gives 957 bytes. In separate rows the same field occupies `32 + 3 × (32 + 296) = 1,016` bytes. Fetch all three IDs, reconstruct the record and verify every slot. Only then return the six ASCII bytes `503176`.

**Fixed-count compatibility.** This example uses the public `email` fixture. The key material, placement and nonces below are public test data. Never use them to protect application data.

**Inputs.** The real value in this test is `billing@example.org`. The three invented addresses are `orders@example.org`, `support@example.org` and `sales@example.org`, in that order. They share a domain for this fixture only. Encode the context `tenant/8/customer/42/email` and the four addresses as ASCII. Use the following hex bytes and the decimal position byte 170.

```text
K = 000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f
W = 202122232425262728292a2b2c2d2e2f303132333435363738393a3b3c3d3e3f
C = 74656e616e742f382f637573746f6d65722f34322f656d61696c
V = 62696c6c696e67406578616d706c652e6f7267
N0 = 404142434445464748494a4b4c4d4e4f5051525354555657
N1 = 58595a5b5c5d5e5f606162636465666768696a6b6c6d6e6f
N2 = 707172737475767778797a7b7c7d7e7f8081828384858687
N3 = 88898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f
```

**Lookup.** The [key schedule](#42-derive) produces `L` and `E`. The [token message](#43-lookup) `M` contains the 4-byte header, 32-byte code word, the two bytes `00 1a` and 26 bytes of context. Its total length is 64 bytes.

```text
L = 8be3589a90b2f1bb8fc420d9348e40b8419c37e2d1dfc18cf706894ee3ee0598
E = d01071b9c1b96985be9d0420175080aaed1b40c1e152fbb39055c8b73d9a330c
M = 534e4c01202122232425262728292a2b2c2d2e2f303132333435363738393a3b3c3d3e3f001a74656e616e742f382f637573746f6d65722f34322f656d61696c
T = 0b2c2c84bf8b727fa9012257ecc8c88fe2779e4c7d1a09aed9bf992c7fe121d3
```

**Placement.** The low two bits of `aa` in hexadecimal select slot 2. Construct each frame by concatenating its three-byte prefix, the indicated ASCII address and the stated number of zero bytes.

| Slot | Role | Address | Prefix in hex | Zero bytes |
| ---: | --- | --- | --- | ---: |
| 0 | Decoy 1 | `orders@example.org` | `00 00 12` | 235 |
| 1 | Decoy 2 | `support@example.org` | `00 00 13` | 234 |
| 2 | Real value | `billing@example.org` | `01 00 13` | 234 |
| 3 | Decoy 3 | `sales@example.org` | `00 00 11` | 236 |

**Encryption.** For slot 2, the associated data ends with `02`. The detached tag occupies record offsets 876 through 891. The SHA-256 digest below covers the complete binary record including its header. It is a test checkpoint and occupies no bytes in the record.

```text
A2 = 534e4c010b2c2c84bf8b727fa9012257ecc8c88fe2779e4c7d1a09aed9bf992c7fe121d302
U2 = 57d06e79a121c9beb1fc9ec82864dba4
SHA256(R) = 362920e6bed606bacc642682f096bc825ccc84a1413d0572bc4a6d1cfe92f097
```

| Slot | First 16 ciphertext bytes | Complete authentication tag |
| ---: | --- | --- |
| 0 | `d8f019b5f425c0c1c3b90f77294160fc` | `c38984f24b766e55e1288d8c3588efdb` |
| 1 | `23e946340664f9afff33eb2c69e0aec4` | `5fd8960e6799a1ee79d3abc7e5b327a8` |
| 2 | `8caf97b64f2236e07968240616091b31` | `57d06e79a121c9beb1fc9ec82864dba4` |
| 3 | `c9aa1afc7399c86ebda859bd39b061d8` | `40a62774005e1105f3069c235cf56be5` |

**Read.** Derive `T` again from `K`, `C` and `W`. Fetch the complete fixture record. After all four slots authenticate and validate, the selected frame begins with `01 00 13`. Its value occupies `F[3:22]`. The output is exactly the 19 bytes of `billing@example.org` with no newline or terminator.

### 9.3 Rejection cases

For the configurable format, run the [negative cases](#106-conformance) and [row checks](#108-separate-value-rows). For the fixed-count format, apply each entry in `reject` independently to a fresh copy of every case. Each invocation of `Open` MUST produce Failure without returning any plaintext. For a byte flip, toggle its low bit. The changed context and changed key below are concrete examples of different valid inputs.

| Manifest entry | Test operation |
| --- | --- |
| `flip header byte 3` | Flip `R[3]`. |
| `truncate final byte` | Supply `R[0:1187]`. |
| `append zero byte` | Supply `R` followed by one zero byte. |
| `swap slots 0 and 1` | Exchange `R[4:300]` and `R[300:596]` as complete slots. |
| `flip final byte of each slot independently` | Run four separate trials at offsets 299, 595, 891 and 1,187. |
| `change context` | Use the ASCII bytes of `other` for `C`. |
| `change key` | Use 32 copies of hexadecimal `63` for `K`. |
| `change code word` | Flip the first byte of `W`. |

This yields 11 invalid reads per case, 44 in total. The manifest tests the external read interface. The independent frame checks below exercise conditions that a corrupted tag alone cannot reach.

### 9.4 Conformance checklist

An independent implementation MUST reproduce the [vectors](#91-test-vectors) and reject the [invalid reads](#93-rejection-cases). An interface wrapping an existing core can run the fixed-draw writer tests inside that core. Production interfaces must retain their normal random generation. An implementation offering only a subset of operations should identify the supported operations and avoid claiming coverage of the rest.

The following checks organize the evidence for the requirements above.

| Area | Check |
| --- | --- |
| [Input validation](#22-input-validation) | Accept 1 through 255 decoys. Reject 0 and 256. For fixed-count compatibility require exactly three. Accept context lengths 1 and 65,535. Reject 0 and 65,536. Accept 0 and 253 bytes in each candidate position. Reject 254. Preserve embedded zero bytes. |
| [Frame validation](#33-plaintext-frame) | Test the frame decoder separately with unsupported roles, lengths 254 and 65,535, nonzero padding, no real role and multiple real roles. Reject an invalid decoy even if the real frame is valid. |
| [Write](#53-seal) | Check every supported position, rejected draws, caller order and distinct nonces. Simulate random-source failure and duplicate draws in the test harness. An in-place writer must agree byte for byte with the ordinary writer under identical draws. |
| [Read](#61-open) | Authenticate all slots before releasing any field. Check failure on each tag. Verify that no operation selects a memory address by the recovered role. |
| [Resolution](#62-resolve) | For packed storage, confirm one fetch under the expected token. For separate rows, check one batch fetch of the entire ID set. Check that an invalid context length causes zero fetches. Test missing and ambiguous results. |
| [Relational storage](#71-relational-profile) | Verify uniqueness, binary types and lengths. Check collision rollback, stale updates, missing deletes and a read overlapping rotation. |
| [Key lifecycle](#73-key-management) | Recover a field after a restart. Exercise a failed rotation, resume it and confirm that readers use the correct key for each committed epoch. |

Passing these tests establishes agreement on the cases exercised. It cannot establish constant-time execution, the quality of an application’s decoy distribution or the absence of physical leakage.

### 9.5 Versioning

The four-byte prefix identifies the wire format. A software release can support multiple formats. Readers MUST reject unknown prefixes. Select the format before lookup. The prefix and derivation labels affect the token, while the public count is absent from its input.

**Changing the count.** The fixed-count layout has four slots and no count byte. Appending another slot produces an invalid length. Even at three decoys the configurable layout changes the header, derivation labels and authenticated inputs. [Migrate](#104-read-and-migration) by opening and sealing again. A new wire format requires a distinct prefix, labels and test vectors.

## 10. Configurable records

Generate or supply **1 through 255 decoys per write**. Use a consistent count across records that should look alike. Zero would leave only one possible location. The upper bound keeps each slot index within a byte and bounds resource use. Neither bound is a security recommendation.

Sections 1 through 9 define the shared operations. This section fixes their parameters for prefix `53 4e 4c 02` and specifies both storage layouts. The [fixed-count layout](#31-record-layout) remains available to read and migrate existing fields.

### 10.1 Public header and size

Let `d` be the unsigned decoy count and `n = d + 1` the number of slots. Compute lengths in an integer type capable of representing 75,781. Slot indexes are zero based.

| Offset | Length | Meaning |
| ---: | ---: | --- |
| 0 | 4 | Version prefix `P = 53 4e 4c 02` in hexadecimal |
| 4 | 1 | `uint8(d)`, from 1 through 255 inclusive |
| 5 | 296 × n | Slots in ascending index order |

The header is `H = P || uint8(d)`. Slot `i` starts at `5 + 296*i`. Each [slot](#32-slot-layout) contains its own 24-byte nonce, 256-byte ciphertext and 16-byte tag. Nonces MUST be distinct within the record. A record is exactly `5 + 296*n` bytes, from 597 to 75,781 inclusive. Add 64 bytes for the reference and lookup token. Readers MUST reject zero, a different prefix, a length mismatch or trailing bytes before allocating slot buffers. Structural validation alone never authenticates the count.

### 10.2 Derivation and lookup

Use [HKDF-SHA-256](#41-primitives) with the same independent uniform master key K and a fresh 32-byte code word W as salt. Labels are ASCII without a terminator. The context C is the same authoritative field identity as in [section 2.3](#23-field-context).

```text
PRK = HKDF-Extract(salt = W, IKM = K)
L   = HKDF-Expand(PRK, "senuelo/v2/lookup", 32)
E   = HKDF-Expand(PRK, "senuelo/v2/slots", 32)
T   = HMAC-SHA-256(L, P || W || uint16(len(C)) || C)
AAD(i) = H || T || uint8(i)
```

The length of C is big-endian. Lookup uses only the version prefix, so the worker can derive T before it knows the count. Every slot authenticates the full five-byte header, including the count.

### 10.3 Write

Apply [Seal](#53-seal) with the five-byte header above. Validate `d` before casting or drawing randomness. Reject repeated nonces. When `n = 256`, every position byte is valid. Use the full header in each slot’s associated data. The in-place operation requires exactly the calculated size and clears the entire caller buffer on failure.

### 10.4 Read and migration

Validate the prefix, count and exact length. Derive T and E. Apply [Open](#61-open) across **all n slots** using the offsets and AAD above. Reject any repeated nonce, failed authentication, malformed frame or real role count other than one. Return only the original field. Packed storage fetches one record under T. [Separate rows](#108-separate-value-rows) require every ID for the policy count. Use the same public Failure for every rejection.

When the record is already present, a multi-version reader dispatches by the exact four-byte prefix. A version-specific reader MUST reject all other versions. Never retry another parser, key schedule or version after failure. Before a database lookup, obtain the wire version from the application's trusted configuration or authorized row. A deployment with known fixed-count history may assign those rows prefix `53 4e 4c 01` in trusted configuration. An unknown or malformed version fails.

Applications MUST bind the version choice to the authorized field when their policy requires a particular version. Dispatch alone cannot prevent replay of a still-valid record.

Keep `senuelo_records` intact. Create `senuelo_records_v2` with the [packed constraints](#71-relational-profile). Assign existing fixed-count rows a public format identifier of 1. Configure new writes explicitly with identifier 2.

1. Authorize the field. Read and verify the fixed-count record in a consistent snapshot.
2. Seal with the destination policy, fresh decoys and a fresh reference. Insert the new pair.
3. Replace the application reference and format conditional on their previous values and epoch. Retire the old pair. Commit all changes together or roll back on any failure.

Keep readers and keys for remaining fixed-count fields and backups. Changing the count also requires a fresh write. Never edit the header in place.

### 10.5 Scope and limits

The [snapshot goals](#81-observer) compare histories with the same public count per record. Different counts reveal different sizes and can identify field classes. The position draw accepts an exact multiple of n equally likely byte values, so each slot has the same probability. A random position guess has probability 1/n. This says nothing about the probability of reading the plaintext. No confidentiality improvement over one padded authenticated value is claimed.

Each added decoy costs one additional authenticated slot per successful read and write. It adds 296 bytes to a packed record or 328 bytes including the ID in [separate value rows](#108-separate-value-rows). Bound requests and choose counts by policy. Never let an unauthenticated count trigger unbounded work.

### 10.6 Conformance

The [configurable vectors](vectors/v2.json) contain a numeric `version` and a `cases` array. Decode `key`, `code`, `context`, `value`, each entry in `decoys` and `nonces`, `token` and `record` from hexadecimal. In a test harness, substitute the supplied code word, nonces in slot order and successive unsigned bytes from `position_bytes` for the random draws. The final byte is the first accepted draw. Implementations MUST reproduce the lookup token and record byte for byte and open the supplied record to `value`. Production callers MUST NOT control these draws.

Test strict version rejection, zero and excess counts, truncated and extended records, a changed count with a matching new length, wrong contexts and a modified tag in any slot. A dual reader MUST also pass the [fixed-count vectors](vectors/v1.json) unchanged.

### 10.7 Measured costs

Sizes are exact. Stored bytes include the record, 32-byte reference and 32-byte token. They exclude application metadata and database overhead. With three decoys, the count byte adds one byte to the fixed-count record. Increasing the count from three to seven adds 1,184 bytes per field and doubles the number of slots processed.

These timings are informative. The Rust implementation sealed and opened a 19-byte field in memory with a 26-byte context on one thread of an Apple M6. Each cell gives the median and range of nine run medians in microseconds. Each run interleaved nine batches of 128 operations per configuration. The test excludes key setup, decoy generation and SQL.

| Format | Decoys | Record (B) | Stored (B) | Seal (µs) | Open (µs) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Configurable | 1 | 597 | 661 | 5.96 (4.73 to 10.98) | 2.74 (2.58 to 6.81) |
| Configurable | 3 | 1,189 | 1,253 | 8.08 (6.74 to 20.15) | 5.20 (4.52 to 11.27) |
| Configurable | 7 | 2,373 | 2,437 | 13.78 (10.64 to 33.16) | 11.81 (8.54 to 18.66) |
| Configurable | 15 | 4,741 | 4,805 | 24.17 (18.48 to 48.46) | 22.50 (17.61 to 43.01) |
| Configurable | 31 | 9,477 | 9,541 | 47.14 (36.53 to 118.11) | 45.95 (36.07 to 76.17) |
| Configurable | 63 | 18,949 | 19,013 | 81.84 (68.91 to 227.17) | 87.24 (68.70 to 177.95) |
| Configurable | 127 | 37,893 | 37,957 | 175.52 (137.51 to 435.65) | 176.90 (141.44 to 436.87) |
| Configurable | 255 | 75,781 | 75,845 | 347.56 (281.09 to 794.60) | 372.65 (281.67 to 843.54) |
| Fixed-count | 3 | 1,188 | 1,252 | 6.51 (4.81 to 18.21) | 6.05 (4.40 to 13.12) |

The host was busy. At three decoys the ranges overlap for both operations, so the measurements establish no speed advantage for either format. Use the [interactive comparison](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs) to inspect individual counts. Measure the complete storage path before choosing a count for a latency budget.

### 10.8 Separate value rows

This optional alpha profile distributes one record across multiple rows in a shared table. It preserves every encrypted slot byte. A reader MAY support the [packed layout](#71-relational-profile) alone. Implementations of this profile MUST follow the rules below.

**Policy.** Use a trusted field policy to select the separate layout, version 2, key epoch and public count `d` from 1 to 255 before lookup. Require exactly `d` decoys per write. A policy can cover many fields. If policies change, retain the old policy and bind the choice to the authorized field until migration and backup retirement finish. Never probe counts or layouts on failure.

**Addresses.** Use the code word `W`, context `C`, prefix `P`, pseudorandom key `PRK` and token `T` from [section 10.2](#102-derivation-and-lookup). Derive a separate address key with [HKDF-SHA-256](https://www.rfc-editor.org/rfc/rfc5869.html#section-3.2). The label contains only the quoted ASCII bytes. For each zero-based slot index `i` from 0 through `d`, compute the full 32-byte HMAC-SHA-256 output.

```text
Arow  = HKDF-Expand(PRK, "senuelo/v2/rows/1", 32)
ID(i) = HMAC-SHA-256(Arow, T || uint8(d) || uint8(i))
row   = (ID(i), R[5 + 296*i : 5 + 296*(i + 1)])
```

The HMAC message is exactly 34 bytes. The slice excludes its upper endpoint. Reject duplicate IDs. Derive IDs in the trusted application. Never give a database the master key or address key.

**Write.** Run [Seal](#103-write) with a fresh reference. Persist the unique 32-byte reference on the application row. In a shared relation store only a unique 32-byte binary ID and its complete 296-byte binary slot per row. Do not persist a token, slot index, role, shared group identifier, directory or packed copy alongside those rows. Use a unique constraint on the ID alone. Reject every conflict. Store all rows and the application reference in one transaction. On failure roll back the entire transaction. A retry MUST use fresh write randomness.

**Read.** After authorization, read the reference and fetch all `d + 1` IDs in one consistent snapshot. Require exactly one correctly sized slot for each requested ID. Reject missing, unexpected, duplicate or malformed results. Bound the returned row count and byte lengths before allocating. In the application, restore the header `P || uint8(d)` and append the slots in derived index order regardless of database return order. Apply [Open](#104-read-and-migration) unchanged. Release only the original field after every slot passes. Use [Failure](#63-failure-behavior) for every rejection. Never return a partial result.

**Lifecycle.** Follow [section 7.2](#72-transactions) with the entire ID set replacing the single token and record pair. Verify the existing field before retiring it. Guard changes with the previous reference and policy, require exactly one deletion per expected ID and roll back on any mismatch. For a policy or layout change, open and reseal with fresh randomness. Copying the same slots across layouts lets an observer match their bytes.

**Observation and cost.** The schema, policy, number of rows and lengths are public. A logical copy contains no explicit group or role column. A table holding only one field gives away its group. Physical proximity, transaction history, query logs, repeated reads, prior copies and other metadata can also identify groups. Assume the observer knows membership as in [section 8.1](#81-observer). This profile makes no claim of hidden membership, access patterns, plausible business rows or extra plaintext confidentiality. Each protected field occupies `32 + 328*(d+1)` bytes before database and policy metadata, compared with `69 + 296*(d+1)` packed. Each read still authenticates every slot.

**Conformance.** Use the existing [configurable cases](vectors/v2.json) with the [row ID vectors](vectors/rows-v2.json). Reversing the query results must recover the original record byte for byte. Missing or duplicate rows, invalid lengths, exchanged slot bytes, a wrong policy or changes to any tag must release no value.

### 10.9 SQLite layout measurements

These measurements are informative. Both layouts performed a complete transaction per field on one connection to an in-memory SQLite 3.54.1 database on an Apple M6. Each pair used the same key, fields, counts and synthetic inputs, with fresh write randomness. Each read fetched the application reference and verified the entire field. Writes include sealing and both inserts. Deletes include verification and a guarded reference deletion. No durable I/O, key provisioning or decoy generation was timed.

| Decoys | Fields | Layout | Write (µs) | Read (µs) | Delete (µs) | Database (KiB) |
| ---: | ---: | --- | ---: | ---: | ---: | ---: |
| 1 | 512 | Packed | 9.15 | 3.42 | 7.47 | 468 |
| 1 | 512 | Separate | 9.61 | 6.23 | 8.79 | 456 |
| 3 | 512 | Packed | 12.42 | 6.89 | 10.67 | 2,404 |
| 3 | 512 | Separate | 15.12 | 9.84 | 14.34 | 856 |
| 7 | 512 | Packed | 15.82 | 12.44 | 18.80 | 2,400 |
| 7 | 512 | Separate | 24.50 | 16.15 | 24.98 | 1,636 |
| 31 | 256 | Packed | 49.72 | 43.31 | 49.53 | 3,260 |
| 31 | 256 | Separate | 88.00 | 63.81 | 109.81 | 3,192 |
| 255 | 32 | Packed | 281.89 | 304.88 | 314.41 | 2,464 |
| 255 | 32 | Separate | 731.89 | 530.21 | 716.88 | 3,172 |

Each figure is the median of five runs with alternating layout order. Each run measured a mean per write and delete and the median of seven read pass means after one warm-up pass. The last column measures the full database after insertion, including the application table, indexes and unused space inside 4 KiB pages. Compare layouts within a count. The number of fields changes for the largest counts. Database allocation depends on page size and storage engine. These times do not predict networked or durable performance.
