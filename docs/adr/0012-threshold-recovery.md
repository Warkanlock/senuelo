# 0012. Recover one master key with two custodians

Selected for the optional [R1 profile](../../protocol/recovery.md). The field formats and database transactions stay unchanged.

[Polynomial Methods for Ensuring Data Integrity in Financial Systems](https://arxiv.org/abs/2409.07490) uses redundant evaluations to recover missing observations. Its numerical interpolation example does not define key custody. Use [Shamir secret sharing](https://people.cs.pitt.edu/~litman/courses/cs2001/lectures/lecture-02-p612-shamir.pdf) for uniformly random master keys. Keep the threshold at two of three so a single unavailable custodian does not block recovery. The decoy count remains independent.

A v2 field needs every encrypted row. Splitting one field across three holders would lose availability on the first missing row. Give each holder a complete v2 field containing exactly one share. A trusted dealer handles all wrapping keys at provisioning. Only the custodians need them at release. The combiner receives the released shares and verifies the recovered key against an independently pinned manifest. The extra keys, protected channels and manifest lifecycle are costs of this choice.

Keep the sharing dependency in a separate Rust crate. An application that needs two approvals for each read needs a different key service. A backup ceremony cannot enforce that policy after a process has loaded its key.
