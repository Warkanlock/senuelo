# Señuelo

These terms follow the [current specification](SPEC.md#11-terminology). An application stores a reference in place of a sensitive value. An authorized service can recover the value with the key, the reference, the original field context and the encrypted record.

## Language

**Reference (code word)**

A fresh 32-byte public value that replaces the field on the application row. Possession of the reference grants no access.

**Key (master key)**

The secret the service keeps outside the database. The service uses it to locate and open the record.

**Field context**

The identity of a particular field, including its owner, logical record and purpose.

**Decoy**

A synthetic alternative that meets the same field rules as the original. The application supplies three in v1 and 1 to 255 in v2.

**Lookup token**

The index for a packed record. The service derives it from the key, field context and reference.

**Slot**

One encrypted candidate. Its role as the original or a decoy is also encrypted.

**Constellation**

The **slots** for one write of a protected field. Exactly one holds the real value.

**Record**

The complete representation of a constellation. A packed record includes a version header and, in v2, a public decoy count. A v2 reader can also reconstruct the record from separate value rows and the field policy.

**Field policy**

The public choice of storage layout and **decoy** count for a class of protected fields.

**Value row**

A member of a shared collection that holds one **slot**. A value row has no independent business identity.
