# Reconstructing the 2018 prototype

Phase 1 · Approved · [Review](audit-2018.md) · [Reproduction procedure](reproduction-2018.md)

The central question is how much of the paper’s relational design the archived Python program demonstrates. Start with one ordinary operation. If someone supplies a record, what does the paper say gets stored, what does the program actually write, and what evidence documents a later read?

## Sources and their roles

1. **Published paper.** Ignacio Brasca, Facultad Regional Rosario, Universidad Tecnológica Nacional. [*Cifrado de información mediante generación de claves señuelos temporales*](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1790), pp. 1778–1784 in the [CoNaIISI 2018 proceedings](https://hdl.handle.net/20.500.12272/3774). The article spans PDF pages 1790–1796. The [catalogue](https://repositoriosdigitales.sicyt.gob.ar/vufind/Record/RIAUTN_7fa32eef4d49a862d7febef845e45358) dates the conference in Mar del Plata to November 29 and 30, 2018. edUTecNe published the volume in 2019, ISBN 978-987-4998-15-6. Use the printed page numbers for citations.
2. **Author’s manuscript.** Compare [Ignacio Brasca’s October 30, 2018 upload](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) with the published text. The upload links to the prototype. Check terminology, mathematical notation and figure captions against the rendered pages. Record differences between editions explicitly.
3. **Prototype.** Use [commit `70f68e09f4aa0d1fe3580190694d1bd256dcf590`](https://github.com/Warkanlock/CifradoInformaci-nBrasca/tree/70f68e09f4aa0d1fe3580190694d1bd256dcf590) from September 16, 2018. Keep this snapshot fixed. Consult the [commit history](https://github.com/Warkanlock/CifradoInformaci-nBrasca/commits/70f68e09f4aa0d1fe3580190694d1bd256dcf590/) only to resolve questions about revisions.

The UTN file `CONAIISI 2018 v1.pdf` has 2,446 pages and 145,532,105 bytes. Three downloads produced the same SHA-256 digest, `9dd05672192b92acd8add370033a9b07664641fa390500ce96fb81ee5a1637f5`.

The prototype snapshot contains three files. The byte counts come from the Git tree.

| File | Bytes | What to check |
| --- | ---: | --- |
| [`README.md`](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/README.md) | 563 | Identify what the repository says the prototype does. |
| [`Desktop/Python Test/cifrado_informacion_metodotemporal-brasca.py`](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py) | 2,513 | Record the expected runtime, dependencies, inputs, outputs and storage operations. Cite line ranges. |
| [`Desktop/Python Test/informacion_resultado_lorem.txt`](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/informacion_resultado_lorem.txt) | 20,306 | Identify what this file represents and whether the source documents its origin. Treat its role as unverified until then. |

## Reconstruction sequence

1. **Define the vocabulary.** Start with *palabra código*, *señuelo*, *constelación* and *clave principal*. For each term, record the Spanish passage, a working English translation and the object it names. Keep database identifiers and cryptographic keys separate unless a source explicitly equates them.
2. **Trace a normal write and read on paper.** Draw each documented transition from input to code word, table entry and authorized read. Label the roles that the manuscript assigns to the clock, the seed and S∆. Give every arrow a page or figure reference. Leave unspecified steps blank.
3. **Read the Python source independently.** Record inputs, return values, file operations and any database calls. Compare the code shown in the manuscript with the pinned file. Record each difference with a figure and a line range. Keep comments separate from executable behavior.
4. **Establish the sample’s provenance.** Find a source reference that links the text file to a documented input or output. Compare encoding, line boundaries and record format only where the sources specify them. A filename alone cannot establish that the sample is a test vector.
5. **Specify a functional check before running anything.** Write down a synthetic input, the expected observable result and its source. Use an isolated, disposable directory with no external database or network access. Record the interpreter version, dependencies, invocation, exit status and output sizes. If a dependency, input or expected result is unknown, record the gap. Keep any compatibility edits separate from the archived files.
6. **Reconcile the evidence.** For each claim, distinguish what the paper describes, what the source implements and what a run reproduces. Inventory any explicit statements about authentication, key lifecycle, formats, attacker assumptions and decoy indistinguishability. Quote their stated scope. Use “unspecified in the reviewed sources” when evidence is missing.

## Evidence for the review

| Question | Evidence required |
| --- | --- |
| Does the program perform a relational write? | A source line identifying the operation and a separate observation of the resulting stored state for a runtime claim. |
| Can the original program read a stored record back? | A documented read path and a comparison of synthetic input with the returned record. Record any transformations the paper permits. |
| Does the sample correspond to a published example? | A source connecting the two artifacts and a comparison against the fields that the example specifies. |
| What did the paper claim about decoys? | The original passage, its assumptions and any cited argument or experiment. A successful read demonstrates only functional behavior. |

The requested timestamp-based key recovery and effective key-space measurement are outside this review. It will make no claims about attack success rates, recovery cost or cryptographic strength.

## Phase 1 handoff

The review belongs in `docs/audit-2018.md`. Include the source versions, glossary, annotated data flow, evidence table, reproduction record and unresolved questions. Report checks attempted, passed, failed and blocked separately. Each numerical result needs its unit, input and collection method.

Stop for author review before Phase 2. The author approved the name Señuelo and selected Rust as the preferred implementation language. The specification, implementation, benchmarks and publication remain separate decisions.
