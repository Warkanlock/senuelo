# What the 2018 prototype demonstrated

**Señuelo · Phase 1 · Functional review**

The paper describes a way to replace a sensitive field with a code word and keep the original in a separate relation. Three artifacts survive. The paper shows the database design, the Python file defines four functions, and a text file records an example session. **Running the published Python file does not reproduce that session.** It accepts the input and exits before displaying a code word.

This distinction matters for the project history. We can cite the three-table design as a proposal and the transcript as an example. We cannot cite a working storage round trip or a reproducible performance result from this snapshot.

[Reproduction procedure](reproduction-2018.md) · [Approved plan](reconstruction-plan-2018.md) · [Original repository](https://github.com/Warkanlock/CifradoInformaci-nBrasca/tree/70f68e09f4aa0d1fe3580190694d1bd256dcf590)

## Evidence and scope

Ignacio Brasca, [*Cifrado de información mediante generación de claves señuelos temporales*](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1790), CoNaIISI 2018, Mar del Plata, pp. 1778–1784. The [catalogue](https://repositoriosdigitales.sicyt.gob.ar/vufind/Record/RIAUTN_7fa32eef4d49a862d7febef845e45358) dates the meeting to November 29 and 30, 2018. edUTecNe published the [selected proceedings](https://hdl.handle.net/20.500.12272/3774) in 2019, ISBN 978-987-4998-15-6. Page numbers below refer to printed pages. Add 12 for the PDF viewer.

The [author’s October 30 upload](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) and the proceedings agree on the title, author, six main sections, five figures and Figure 4’s repository link. The first nine references appear in the same order. The indexed upload ends during the bibliography. The proceedings list twelve references. Complete textual identity remains unverified.

We reviewed the seven printed pages and the three files at [`70f68e09f4aa`](https://github.com/Warkanlock/CifradoInformaci-nBrasca/tree/70f68e09f4aa0d1fe3580190694d1bd256dcf590), dated September 16, 2018. The [source revision](https://github.com/Warkanlock/CifradoInformaci-nBrasca/commit/4ee66b5a8adb2f069acd7943b9adad05b4c9fa59) already contains the final Python blob. The [next commit](https://github.com/Warkanlock/CifradoInformaci-nBrasca/commit/45ab69b8c24bbc2dd3a0b28aced10d42176db365) adds the transcript without changing the script. This sequence dates the files. It does not identify the program that produced the transcript.

This review checks provenance, intended operation, program behavior and the evidence supplied for the paper’s claims. It makes no estimate of cryptographic strength, key recovery cost or effective key space. It introduces no replacement design.

## What the terms meant

The definitions come from [section 2, p. 1779](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1791), with the storage example on [pp. 1781–1782](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1793).

| Original term | English | Role in the paper |
| --- | --- | --- |
| *Información real* | Original value | The field the application wants to retrieve. |
| *Señuelo* | Decoy | A substitute displayed in place of the original value. |
| *Clave o valor señuelo* | Decoy value | An intermediate value used to form a code word. |
| *Palabra código* | Code word | The replacement reference associated with the original value. |
| *Cúmulo* | Cluster | A collection of code words without an apparent ordering. |
| *Constelación* | Constellation | A collection of clusters, identified by a constellation key. |
| *Semilla* | Seed | A numeric starting value associated with the time of execution. |
| *Clave principal* | Principal key | The abstract’s term for the information needed to reach the original. Its relationship to the database identifiers is unspecified. |

The paper uses *clave* in several senses. In the database example, *clave primaria* describes a relational identifier. In the mathematical discussion the same phrase names a parameter. This review keeps these uses separate.

## The proposed write and read

[Figures 2 and 3, p. 1780](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1792) illustrate the transformation of an input into a code word. Section 2 assigns the clock a role in supplying the seed and describes S∆ as the source of intermediate decoy values. The printed expression includes a summation index and a fraction. The rendered page is the primary record of the notation.

[Section 3.1, p. 1781](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1793) describes a user record as a running example. [Figure 5, p. 1782](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1794) shows three pairs of columns.

| Relation in the example | Columns drawn in Figure 5 | Intended role |
| --- | --- | --- |
| Users | `username`, `seed` | Identify the user and the first reference. |
| Decoy | `seed`, `word_code` | Associate that reference with a code word. |
| Real | `word_code`, `word_real` | Associate the code word with the original field. |

On a write, the application would produce a code word and record the associations. On an authorized read, the application would use those associations to return the original field. Section 5 on [p. 1783](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1795) describes retrieval by reference. The Python function named `decode` alone cannot establish that a stored row was retrieved.

There are two descriptions of the user table. Section 3.1 puts a code word in the user record. Figure 5 labels its second field `seed`. The table above transcribes the figure. No schema in the repository resolves the difference.

## What ran

The [81-line Python file](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py) labels itself version 1.0.0 and in development. Its imports, prompt and function declarations explain the observed session.

| Source | Observation |
| --- | --- |
| [Lines 22–30](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py#L22-L30) | The program imports time, random, Matplotlib and timeit. Matplotlib must import successfully even for a console run. |
| [Lines 31–48](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py#L31-L48) | Top-level statements prepare values, print a status line and read one input. |
| [Lines 50–81](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py#L50-L81) | Four function definitions follow. The file ends inside the last definition. No top-level call drives those four functions through the demonstration. |
| [Entire snapshot](https://github.com/Warkanlock/CifradoInformaci-nBrasca/tree/70f68e09f4aa0d1fe3580190694d1bd256dcf590) | No storage adapter, SQL schema, database call or separate driver appears in these three files. |

We supplied eight bytes in total. The five letters of `HELLO` sit between two double quotes, followed by one LF. The word comes from section 4.2. The quoted form follows [line 2 of the archived session](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/informacion_resultado_lorem.txt#L2). We used the unmodified script in an offline CPython 2.7.18 container. [The environment and commands](reproduction-2018.md) specify the dependencies and isolation.

| Observation | First run | Packaged checker | Host umask 077 | Cargo workspace |
| --- | ---: | ---: | ---: | ---: |
| Process exit status | 0 | 0 | 0 | 0 |
| Standard output, bytes | 133 | 178 | 128 | 153 |
| Standard error, bytes | 0 | 0 | 0 | 0 |
| Startup labels present | 2 of 2 | 2 of 2 | 2 of 2 | 2 of 2 |
| Result headings present | 0 of 4 | 0 of 4 | 0 of 4 | 0 of 4 |

The first line contains a variable value. The acceptance test compares labels and records the byte counts for each run. A zero exit status alone would have missed the absent output. CPython 3.15.2 rejected the Python 2 print statement at line 40 during parsing. We made no compatibility edits.

## The Lorem Ipsum example

The [archived text file](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/informacion_resultado_lorem.txt) is a 20,306-byte ASCII console transcript with 13 lines, 12 CRLF separators and no final newline. We compared it with the example across [pp. 1782–1783](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1794).

**The input and the displayed list differ.** Line 2 contains 621 bytes between the quotes, including a final space. Line 6 contains 634 list entries, of which 25 are empty. Joining the remaining entries yields 609 bytes. Removing the 12 periods from the quoted input produces those exact 609 bytes. This is consistent with the period delimiter in [lines 62–66](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py#L62-L66). It does not establish which program generated the transcript.

**The two archived representations of the output agree.** The 633 single-character entries on line 10 concatenate exactly to line 11. Section 4.2 also reports a length of 633 characters. The quoted input on line 2 and the output on line 11 have different lengths.

**The printed block differs from the archive.** Page 1783 contains 22 rows of 28 ASCII characters and a final row of 12. Removing the line breaks yields 628 bytes. All 628 occur in order in the 633-byte archive. Five deletions suffice to make the archive match the printed block. The five-byte length difference rules out a smaller number of deletions. We cannot attribute the difference to a particular editing or publication step.

**The timing text agrees.** Page 1782 and line 13 both give `3.09700012207`. This is one historical observation. The archived program did not reach a comparable result in the runs above. The paper supplies no machine configuration or repeated measurements for that example. We therefore have no comparable benchmark.

## What the paper specifies

The following inventory describes the reviewed sources. An unspecified item means we found no corresponding definition or procedure in those sources.

| Topic | Evidence in the record | Remaining question |
| --- | --- | --- |
| Attacker assumptions | Section 3.1 discusses someone with access to an application database. Section 4.1 explicitly asks how secure the seed generation is. | Which tables and operations can the observer see, and what outcome defines success? |
| Decoy indistinguishability | Section 2 defines the decoy as a reference. Figures 2 and 5 show example replacements. | The comparison populations, sampling procedure and quantitative criterion are unspecified. |
| Authorized retrieval | The abstract describes access through a principal key. Section 3.1 and Figure 5 supply the relational example. | How is authorization established before a read, and how is a result authenticated? |
| Integrity and errors | Figures 2 and 3 describe the ordinary input and output path. | Rules for verifying stored data and handling failed verification are unspecified. |
| Key lifecycle | Sections 2 and 2.1 describe generation and association. | Storage responsibilities, rotation, migration and destruction procedures are unspecified. |
| Interoperability | The source header carries a program version. Figure 5 names columns and the transcript shows display strings. | A versioned byte format, decoder rules and independent conformance vectors are unspecified. |

The historical idea worth carrying forward is the separation between a reference used by an application and the value it denotes. Evidence for that design begins with the published diagrams. The archived run establishes only that the script starts and accepts the fixed input.

## Phase 1 result

The [procedure](reproduction-2018.md) defines six checks. Splitting B and C into their two independent comparisons gives eight outcomes. **Seven were attempted. Four matched, three differed and one was blocked.**

| Check | Outcome | Basis |
| --- | --- | --- |
| A. Archive identity | Match | Three file sizes, Git blob IDs and SHA-256 digests verified. |
| B1. Original input versus list | Different | 621 versus 609 bytes after concatenation. |
| B2. Archived output versus list | Match | 633 bytes in each representation. |
| C1. Printed versus archived output | Different | 628 versus 633 bytes. |
| C2. Printed versus archived duration | Match | Same decimal string. |
| D. Startup | Match | Both startup labels and exit status 0. |
| E. Console demonstration | Different | None of the four result headings appeared. |
| F. Storage round trip | Blocked | The snapshot supplies no storage interface to exercise. |

Two artifacts would clarify the historical record. The driver used for Figure 4 could establish how the session was generated. A schema or application from the same period could settle which version of the user table was implemented. Until then the transcript remains an example with incomplete provenance.

The source header also contains both [an MIT label and GPL version 3 or later text](https://github.com/Warkanlock/CifradoInformaci-nBrasca/blob/70f68e09f4aa0d1fe3580190694d1bd256dcf590/Desktop/Python%20Test/cifrado_informacion_metodotemporal-brasca.py#L1-L20). This project links to the original and fetches it temporarily for verification. It does not redistribute the script or adopt either header as Señuelo’s license.
