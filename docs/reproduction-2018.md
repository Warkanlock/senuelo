# Checking the 2018 record

## What counts as a match

Use the [pinned files](reconstruction-plan-2018.md) without editing them. Run each check independently. The transcript and the source file are separate artifacts.

| ID | Check | Acceptance criterion |
| --- | --- | --- |
| A | Archive identity | All three file sizes, Git blob IDs and SHA-256 digests match the snapshot. Preserve the original line endings. |
| B | Internal consistency | The quoted input on transcript line 2 equals the character list on line 6. The list on line 10 concatenates to line 11. Count bytes without CRLF. Never evaluate these lines as code. |
| C | Printed example | Compare the monospaced block on p. 1783 to line 11, removing only line breaks. Compare the printed duration on p. 1782 to line 13 as text. Report the individual comparisons even if one fails. |
| D | Program startup | Use the original file with Python 2.7 and its plotting dependency. Supply the fixed ASCII bytes `"HELLO"` followed by LF. Expect exit status 0, the opening status label and the input prompt, as shown in Figure 4. |
| E | Console demonstration | On the same run, check whether stdout also contains the four section headings on transcript lines 3, 5, 7 and 9, in order. Figure 4 illustrates the expected sections. Compare labels only. |
| F | Stored round trip | Require a documented write operation, a stored synthetic record and a read returning the original five characters. If the archive provides no storage interface, mark the check blocked. Do not add a database to the historical program. |

The input uses the quoted form in the transcript and the example word from section 4.2. The two quote characters are part of stdin. Do not pass arbitrary input to a Python 2 interpreter. Use a disposable container with no network, no credentials, read-only input files and a temporary writable directory. Record stdout length, stderr length and status. Avoid storing transient output values.

As a control, check whether Python 3 can parse the original file. Treat an interpreter mismatch separately from the results of checks D and E.

## How to run the checks

Start in the repository root. Use Bash, Git, `shasum`, standard Unix utilities and either Cargo or Docker. Network access is needed to fetch the public archive. The runner creates a temporary bare clone and reads exactly three blobs from commit `70f68e09f4aa0d1fe3580190694d1bd256dcf590`. It checks their sizes, Git object IDs and SHA-256 digests before using them. The [runner](../tools/verification/check.sh) contains the expected values.

```sh
./tools/verification/check.sh
```

This runs A and B plus a comparison to the published duration transcribed in the test. The three [integration tests](../tools/verification/tests/transcript.rs) use the standard library. With no local Cargo installation the runner uses the pinned Rust 1.85.1 container. CI runs this default command. It never executes the archived Python program.

**A passing test means the observation in the [results table](audit-2018.md#phase-1-result) was reproduced.** In particular, a regression test verifies that the input list omits twelve periods. The historical comparison still fails.

### Compare the paper

Install Poppler’s `pdftotext` and download [the UTN volume](https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content) to a location outside this checkout. The file is 145,532,105 bytes. For example, use a fresh temporary directory.

```sh
work=$(mktemp -d)
curl --fail --location --output "$work/proceedings.pdf" \
  'https://ria.utn.edu.ar/server/api/core/bitstreams/ff65b40a-436d-4546-a900-5ebf13518125/content'
./tools/verification/check.sh --paper "$work/proceedings.pdf"
```

This adds two Rust tests for C. The checker first verifies the [volume digest](reconstruction-plan-2018.md#sources-and-their-roles). It uses `pdftotext -raw -enc UTF-8` on PDF pages 1794 and 1795. Keep the first 23 lines of the second page, removing only CR and LF. The checker verifies the SHA-256 of that block and compares its bytes in order against line 11 of the transcript. An extraction change should prompt a page inspection.

We cross-checked Poppler 26.11.0 against PDFium via pypdfium2 5.13.0 and pypdf 6.21.4. The first 23 text strings in the PDF form `/TPL1785` on PDF page 1795 gave the same 628 bytes. The SHA-256 of the joined block is `aea1851031431f4eba924caea0c9b64754894dd078eed8787002c3856a6e05ce`.

### Replay the historical session

Use Docker with Linux AMD64 support and Python 3 with pip on the host. The host downloads the [nine pinned wheels](../tools/verification/wheels.txt) and verifies their hashes. The [replay](../tools/verification/replay.sh) installs those wheels in temporary storage inside the container without contacting a package index. These are the versions used for the review. The 2018 archive has no dependency lockfile.

```sh
./tools/verification/check.sh --replay
```

This adds D and E. The runner mounts the original file read-only as `/program.py` and invokes `python -B /program.py`. The pinned CPython 2.7.18 image uses Matplotlib 2.2.5 with the Agg backend and NumPy 1.16.6. Its temporary filesystem must allow native modules to load. With a non-executable temporary filesystem, NumPy failed to import before the prompt. The runner sets this mount explicitly.

The runner prints exit status and byte counts for the child process. The pip deprecation notice belongs to setup. The replay checks result labels and discards the temporary output. Supply both flags to run all five external Rust tests and the replay together.

```sh
./tools/verification/check.sh --paper "$work/proceedings.pdf" --replay
```

F requires an application with a documented storage interface. It remains a manual, blocked check. The Python 3 control was a separate parse of the original bytes using CPython 3.15.2 and `ast.parse`. It stopped at line 40 before any execution.
