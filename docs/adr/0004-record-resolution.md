# 0004. Resolve a record through one lookup

Accepted for the 1.0.0 release. Protocol v1 stays unchanged.

Both SQL adapters used to call `lookup` to fetch a record, then `open` to authenticate it. The latter computed the same token again. Passing a caller-supplied token into the verifier would make every adapter responsible for keeping the context, reference, and token together.

Use `MasterKey::resolve_with` for synchronous stores. The core derives the token once, calls a fetch function once, and verifies the returned record with that token. The function receives only the token and returns one fixed-size record or the common error. A fetch can borrow the caller's transaction. SQL, retry policy, and transaction ownership stay with the caller.

A fixed-size result can require one 1,188-byte copy from a driver. The simpler contract lets a store report short or oversized rows before verification. Callers that already have the bytes can still call `open`. The C interface, record layout, and fixtures keep their existing v1 definitions.
