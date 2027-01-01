# Señuelo

[Señuelo](docs/adr/0001-project-name-and-language.md) means “decoy”. The package and command use `senuelo`. These terms follow the [current specification](SPEC.md#11-terminology). In the [billing example](docs/implementation-guide.md#independent-data-sources), Finance can total invoices across two databases. Each branch keeps a reference on the customer row and encrypts the address alongside decoys. To resend an invoice, the authorized worker uses its own branch key, the reference and the original field context to find and verify the complete record.

## Language

**Application ID**

The identifier the application already knows, such as order 84. A queue can carry this ID. It differs from the reference and the derived IDs of encrypted rows.

**Reference (code word)**

A fresh 32-byte public value that replaces the field on the application row. Possession of the reference grants no access. The [original proposal](docs/prior-art.md#from-three-tables-to-a-computed-lookup) called it a code word.

**Key (master key or service key)**

The secret the service keeps outside the database. The service uses it to locate and open the record.

**Field context**

The identity of a particular field, including its owner, logical record and purpose.

**Decoy**

A synthetic alternative that meets the same field rules as the original. The application can [generate](SPEC.md#25-automatic-decoys) or supply [1 to 255 decoys](SPEC.md#10-configurable-records). They give the original several possible positions in the encrypted record. A decoy never becomes a customer or receives a message.

**Lookup token**

The index for a packed record. The service derives it from the key, field context and reference. With separate value rows the service uses this token to derive row IDs and keeps the token out of storage.

**Slot**

One encrypted candidate. Its role as the original or a decoy is also encrypted.

**Constellation**

The **slots** for one write of a protected field. Exactly one holds the real value.

**Record**

The complete representation of a constellation. A [packed record](SPEC.md#101-public-header-and-size) includes a format prefix and a public decoy count. A reader can reconstruct the same record from separate value rows and the field policy. Older [fixed-count records](SPEC.md#95-versioning) always hold three decoys and omit the count byte.

**Record format**

The rules for encoding and reading a field. v1 uses three decoys. v2 allows a configurable count. A [software release](README.md#getting-started) may read more than one format.

**Field policy**

The trusted application settings for a class of fields. With separate rows they specify the layout, wire version, key epoch and public decoy count before lookup.

**Value row**

A row in a shared table that holds a derived ID and one **slot**. The ID carries no visible role. Reads require the [full set of rows](SPEC.md#108-separate-value-rows) for the field, including every decoy.
