# 0011. Store v2 slots in a shared value table

Selected for the optional alpha storage profile. [ADR 0010](0010-configurable-decoys.md) still governs the wire format and the default tables.

A packed record explicitly groups the slots in a logical dump. Renaming the table preserves that grouping. Giving synthetic entries business identities could trigger jobs or change account totals. Use a shared table of encrypted values with a distinct keyed identifier per slot. The authorized application knows a public count per field policy, so it can fetch the complete set without a directory.

The cost is an indexed row per slot and a requirement to retain the policy for old data. Access patterns and physical layout can still reveal membership. Reassemble the existing v2 bytes and use the same whole-record verifier. Keep the [snapshot and rollback rules](0008-storage-consistency.md).
