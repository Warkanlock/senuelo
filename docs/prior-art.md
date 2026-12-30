# Prior art

An application stores a **code word** in place of a sensitive field. A **constellation** groups candidate entries, including **decoys**. Three questions follow. Can an observer identify the real entry? Can the observer associate it with a particular code word? What changes when the observer sees a sequence of reads?

The literature gives these questions different definitions. A result about one observer applies only to the information that observer receives.

## Design foundations

Two essays by Ignacio Brasca inform different parts of the implementation.

**Field references.** [Information Encryption Using Temporary Decoy Key Generation](https://www.researchgate.net/publication/328615812_Information_Encryption_Using_Temporary_Decoy_Key_Generation) (2018) describes a [code word](../SPEC.md#11-terminology) (*palabra código*) that stands in for a value in a relational table. The essay calls this “abstract encryption.” The useful idea is indirection. A workflow can refer to a sensitive value without passing the value through every step. The code word contains no message to decrypt.

**Recovery across stores.** [Polynomial Methods for Ensuring Data Integrity in Financial Systems](https://arxiv.org/abs/2409.07490) (2024, [sections 4 and 5](https://arxiv.org/pdf/2409.07490#page=3)) describes reconstructing missing observations from polynomial evaluations held elsewhere. The [billing use case](implementation-guide.md#restore-a-branch-key) applies that design principle to a lost key. The essay discusses Shamir sharing in section 2. The [recovery profile](../protocol/recovery.md#provision) uses [Shamir’s threshold scheme](https://doi.org/10.1145/359168.359176) over a finite field. It reconstructs key bytes from two verified shares. Invoice totals and lost customer records remain the application’s responsibility.

The [Spanish original](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content#page=1791) appeared in the [proceedings](https://hdl.handle.net/20.500.12272/3774) as *Cifrado de información mediante generación de claves señuelos temporales*, pp. 1778 to 1784. The author posted the paper on ResearchGate in October 2018. The proceedings date to 2019.

## From three tables to a computed lookup

| Role in the essay's login example | How Señuelo handles a pickup number today |
| --- | --- |
| *Usuarios* associates a person with a code word. | The order holds a fresh, public [reference](../SPEC.md#11-terminology) independent of the phone number. |
| *Señuelo* organizes the code words into groups. | The service uses its key, the reference and trusted field details to [compute the lookup](../SPEC.md#4-derivation-and-lookup). It needs no stored directory of links. |
| *Real* associates a code with the protected value. | The second table stores the number alongside fictional [decoys](../SPEC.md#52-placement). Each entry encrypts the value and its role together. |

The [randomness rules](../SPEC.md#2-inputs-and-domain) replace time seeds, S∆ and character conversion. Authenticated encryption protects the values. The design assumes a reader can copy **both** tables and may know which entries belong together. Its privacy goal depends on keeping the key outside that copy. The [permissions example](implementation-guide.md#separate-postgresql-permissions) shows how to limit routine access in a single database.

The essay illustrates the idea with passwords. A pickup number must be recoverable to send a text. A login generally needs only to verify a password. Use a [password hash such as Argon2id](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) for that task.

## What to borrow and what to reject

| Source | Borrow | Reject and why |
| --- | --- | --- |
| [Honeywords](#honeywords) | Measure the probability of identifying the genuine candidate. | Counting decoys as evidence of equal likelihood. The bound depends on the distribution. |
| [Honey encryption](#honey-encryption) | Specify a target distribution for plausible plaintexts. | Transferring a message recovery guarantee to a database. The observable objects differ. |
| [Format-preserving encryption](#format-preserving-encryption) | State the exact domain of each representation. | Inferring plausibility from a valid format. A domain defines allowed values and leaves their probabilities open. |
| [Tokenization vaults](#tokenization-vaults) | Separate the public reference from the authority to resolve it. | Assuming the mapping table is outside a full dump. The observer receives every stored relation. |
| [Searchable encryption](#searchable-encryption) | Describe the information visible at setup and throughout a query history. | Adopting another system’s permitted leakage. A keyword search and a code word lookup have different outputs. |
| [Oblivious RAM](#oblivious-ram) | Compare observations of equally long request sequences. | Extending a snapshot claim to live traffic. A snapshot contains no experiment over request sequences. |

## Honeywords

[Juels and Rivest, 2013, §3](https://www.arijuels.com/wp-content/uploads/2013/09/JR13.pdf#page=6) define **flatness** for a list containing a password and its decoys. An observer can choose an index or abstain. For a stated password distribution, a generator is ε-flat if the maximum probability of success conditional on guessing is at most ε. Perfect flatness gives a bound of `1/k` for `k` candidates.

For a constellation with one genuine entry, `1/k` is the success probability of a uniform guess. Claiming that it bounds the best observer requires specifying everything visible alongside the candidates, including other tables. The original honeychecker separately detects the submission of a decoy password. An offline observer makes no submission, so detection is a separate goal.

## Honey encryption

[Juels and Ristenpart, 2014, §4 and Figure 2](https://www.arijuels.com/wp-content/uploads/2013/09/HoneyEncryptionpre.pdf#page=6) describe a distribution-transforming encoder. Their experiment compares two joint distributions. One pairs a message drawn from the target population with its randomized encoding. The other pairs a uniform encoding with its decoded message.

For relational data, a claim about plausible plaintexts needs a population and context. For example, a distribution over billing addresses may depend on the customer’s country. A claim about the bytes visible to a reader without the master key concerns a different observation. Each claim needs its own evidence.

## Format-preserving encryption

[NIST SP 800-38G, 2016, §§4.1 and 4.4](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-38G.pdf#page=14) describes reversible encryption of numeral strings within a specified radix and length. That definition answers whether a value fits a field. Two populations can both consist entirely of five-digit strings while assigning different frequencies to individual strings. Format checks establish only the shared syntax.

## Tokenization vaults

The [PCI Security Standards Council guidelines, 2015, pp. 7–8 and Domain 3](https://www.pcisecuritystandards.org/documents/Tokenization_Product_Security_Guidelines.pdf#page=8) distinguish reversible cryptographic tokens from tokens resolved through a card data vault. In the lookup case the vault holds the association between a token and an account number.

The code word plays the role of a reference. A claim about the confidentiality of its association has to cover the stored representation of the mapping itself. Database permissions can govern live access. The full-dump model already grants the observer a copy of the stored data.

## Searchable encryption

[Curtmola, Garay, Kamara and Ostrovsky, Definitions 4.2–4.5](https://eprint.iacr.org/2006/210.pdf) describe a history as a document collection and a sequence of queries. Their **search pattern** records which queries repeat. Their **access pattern** records the document identifiers returned for each query. Their **trace** also includes document lengths.

[Cash and colleagues, 2013, Definition 1](https://iacr.org/archive/crypto2013/80420310/80420310.pdf#page=6) express the disclosure as a stateful leakage function. A simulator receives the permitted information about the database at setup and about the accumulated query history at each step. The security claim compares that simulated view with the real one.

The useful distinction for Señuelo is between equality of stored values, repetition of lookups, identities of returned rows and physical storage locations touched. Each describes a different observation. A disclosure inventory states what a model permits. Establishing that an implementation reveals only that information requires a separate argument.

## Oblivious RAM

[Stefanov and colleagues, Path ORAM, §2, Definition 1](https://pages.cs.wisc.edu/~yxy/pubs/PathORam.pdf) require computationally indistinguishable storage access patterns for any two logical request sequences of equal length, together with correctness. The definition explicitly sets request timing aside.

This gives a precise reference point for claims about live lookups. A database dump comparison can examine stored representations. Questions about which locations are read, when they are read and how often they are read require observations over time.
