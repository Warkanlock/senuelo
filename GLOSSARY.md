# Señuelo

An application keeps a reference to a field and recovers the value when an authorized operation needs it.

## Language

**Code word**

The public reference held by an application in place of a protected field.

**Field context**

The identity of a particular field, including its owner, logical record and purpose.

**Decoy**

An alternative value supplied by the application alongside the real value.

**Slot**

One encrypted candidate, including its role as the real value or a **decoy**.

**Constellation**

The **slots** for one write of a protected field. Exactly one holds the real value.

**Record**

The complete representation of a **constellation**, including its version and any public count.

**Field policy**

The public choice of storage layout and **decoy** count for a class of protected fields.

**Value row**

A member of a shared collection that holds one **slot**. A value row has no independent business identity.
