# 0013. Generate decoys before sealing

A caller with one real value can select a public count and a [generator](../../SPEC.md#25-automatic-decoys). Generate the candidates independently of the input and pass them to the existing configurable writer. Keep explicit writers for applications that supply their own candidates. A missing list in an existing call still fails.

The generator runs only at write time. It has no access to the key, reference, context or real value. The reader checks the same encrypted slots and uses the same row policy as before. No migration or generator identifier is needed.

An opaque string fits a field that accepts hexadecimal text. Fictional phone numbers and reserved email addresses support the contact examples without deriving candidate values from customer data. These generators sample with replacement. A domain that requires uniqueness, validity against a registry or a realistic population needs its own model. [Decoy selection](../decoys.md) describes that distinction.
