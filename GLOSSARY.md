# Señuelo

These terms follow the [current specification](SPEC.md#11-terminology). In the [billing example](docs/implementation-guide.md), the customer row holds a reference. The encrypted record holds the address and its decoys. An authorized worker uses the key, reference and original field context to find and verify the whole record before returning the address.

## Language

**Reference (code word)**

A fresh 32-byte public value that replaces the field on the application row. Possession of the reference grants no access.

**Key (master key)**

The secret the service keeps outside the database. The service uses it to locate and open the record.

**Field context**

The identity of a particular field, including its owner, logical record and purpose.

**Decoy**

A synthetic alternative that meets the same field rules as the original. The application supplies three in v1 and 1 to 255 in v2. Each fills one of the possible positions for the original. A decoy never becomes a customer or receives a message.

**Lookup token**

The index for a packed record. The service derives it from the key, field context and reference. With separate value rows the service uses this token to derive row IDs and keeps the token out of storage.

**Slot**

One encrypted candidate. Its role as the original or a decoy is also encrypted.

**Constellation**

The **slots** for one write of a protected field. Exactly one holds the real value.

**Record**

The complete representation of a constellation. A packed record includes a version header and, in v2, a public decoy count. A v2 reader can also reconstruct the record from separate value rows and the field policy.

**Field policy**

The trusted application settings for a class of fields. With separate rows they specify the layout, wire version, key epoch and public decoy count before lookup.

**Value row**

A row in a shared table that holds a derived ID and one **slot**. The ID carries no visible role. Reads require the [full set of rows](SPEC.md#108-separate-value-rows) for the field, including every decoy.
