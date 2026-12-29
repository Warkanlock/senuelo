# 0003. One record per constellation

Selected for wire format v1 in the alpha specification. See [the specification](../../SPEC.md).

A fixed record lets a reader fetch every slot in one query. Four slots of 296 bytes plus a four-byte header cost 1,188 bytes per field, plus the code word, token and database overhead. We chose three decoys as a concrete interoperability profile. We have no evidence that four slots are optimal. A larger group increases read, write and storage costs. Variable widths expose additional metadata.

The profile uses XChaCha20-Poly1305 because its 24-byte nonce supports independent random generation across writers. AES-GCM would require a different nonce allocation policy and new fixtures. HKDF provides separate labels for encryption and lookup. HMAC indexes a random reference bound to the context. The application supplies the decoys so the protocol never assumes a universal population model. [The seat example](../decoys.md) specifies one model with an explicit distribution.

The MIT license keeps redistribution terms short for embedders. Apache-2.0 would add an explicit patent grant and more distribution terms. This choice covers the new workspace. Its dependencies retain their own licenses.
