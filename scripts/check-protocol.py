"""Check the language-independent protocol files and optionally build an offline ZIP."""

import argparse
import hashlib
import json
import posixpath
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
# Limit public downloads to reviewed synthetic datasets.
PUBLIC_V1_SHA256 = "8dc05633415b4adb787cf7bd2988fb5d00950ba750cfc709e2741ff5a536bf66"
PUBLIC_V2_SHA256 = "077f5620d1ef1f6f00ae90400e66171a1dd021d7be04d689cb05a88d575c122b"
PUBLIC_ROWS_SHA256 = "f8948e5004e14af2a382753cd1ad17f41ac25b6cc404976f2197b5016b2789d9"
PUBLIC_RECOVERY_SHA256 = "dcccd4c05dcef2062326af9e5ebf68bfcd66be0e568b94c0400f05a1f123d264"
SOURCES = (
    "protocol/README.md",
    "protocol/recovery.md",
    "SPEC.md",
    "vectors/v1.json",
    "vectors/v2.json",
    "vectors/rows-v2.json",
    "vectors/recovery.json",
    "docs/implementation-guide.md",
    "docs/threat-model.md",
    "docs/prior-art.md",
    "LICENSE",
)

# These public inputs also appear in the guide. The high bits of position_byte
# do not affect placement, so a cryptographic round trip alone cannot check them.
POSITIONS = {"email": 170, "binary": 255, "empty": 4, "repeat": 1}
REJECTIONS = [
    "flip header byte 3",
    "truncate final byte",
    "append zero byte",
    "swap slots 0 and 1",
    "flip final byte of each slot independently",
    "change context",
    "change key",
    "change code word",
]
CASE_FIELDS = {
    "name",
    "key",
    "code",
    "context",
    "value",
    "decoys",
    "position_byte",
    "nonces",
    "token",
    "record",
}


def kit_files():
    files = {}
    for name in SOURCES:
        path = ROOT / name
        if path.resolve() != path or not path.is_file() or not path.stat().st_size:
            raise SystemExit(f"Expected a nonempty regular file at {path}")
        data = path.read_bytes()
        if name == "protocol/README.md":
            name = "README.md"
            data = data.replace(b"](../", b"](")
        elif name == "docs/threat-model.md":
            # The adapter tests live in the source repository only.
            data = re.sub(rb"\[([^\]]+)\]\(\.\./crates/[^)]+\)", rb"\1", data)
        files[name] = data
    return files


def check_links(files):
    # The kit uses ATX headings, inline links and triple-backtick examples.
    pages = {
        name: re.sub(
            r"^```[^\n]*\n.*?^``` *$", "", data.decode(), flags=re.MULTILINE | re.DOTALL
        )
        for name, data in files.items()
        if name.endswith(".md")
    }
    anchors = {
        name: {
            re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")
            for title in re.findall(r"^#{1,6} (.+)$", text, re.MULTILINE)
        }
        for name, text in pages.items()
    }
    for name, text in pages.items():
        for link in re.findall(r"\]\(([^)]+)\)", text):
            if link.startswith(("https://", "http://")):
                continue
            path, _, anchor = link.partition("#")
            target = (
                posixpath.normpath(posixpath.join(posixpath.dirname(name), path))
                if path
                else name
            )
            if target not in files:
                raise SystemExit(f"{name} links outside the kit: {link}")
            if anchor and anchor not in anchors.get(target, ()):
                raise SystemExit(f"{name} links to a missing section: {link}")


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise SystemExit("Duplicate JSON field in the v1 fixtures")
    return result


def octets(value, field, minimum, maximum=None):
    if maximum is None:
        maximum = minimum
    if (
        not isinstance(value, str)
        or not 2 * minimum <= len(value) <= 2 * maximum
        or len(value) % 2
        or not re.fullmatch("[0-9a-f]*", value)
    ):
        size = str(minimum) if minimum == maximum else f"{minimum} to {maximum}"
        raise SystemExit(f"Expected {size} bytes of lowercase hex in {field}")
    return bytes.fromhex(value)


def check_case(case):
    if not isinstance(case, dict) or case.keys() != CASE_FIELDS:
        raise SystemExit("Incorrect fields in a v1 case")
    name = case["name"]
    if not isinstance(name, str) or not name:
        raise SystemExit("Expected a named v1 case")
    draw = case["position_byte"]
    if type(draw) is not int or not 0 <= draw <= 255:
        raise SystemExit(f"Expected one unsigned position byte in {name}")
    for field in ("key", "code", "token"):
        octets(case[field], f"{name}.{field}", 32)
    context = octets(case["context"], f"{name}.context", 1, 65535)
    value = octets(case["value"], f"{name}.value", 0, 253)
    if not isinstance(case["decoys"], list) or len(case["decoys"]) != 3:
        raise SystemExit(f"Expected three ordered decoys in {name}")
    decoys = [
        octets(item, f"{name}.decoys[{i}]", 0, 253)
        for i, item in enumerate(case["decoys"])
    ]
    record = octets(case["record"], f"{name}.record", 1188)
    if record[:4] != b"SNL\x01":
        raise SystemExit(f"Invalid record header in {name}")
    nonces = [record[i : i + 24].hex() for i in range(4, 1188, 296)]
    if case["nonces"] != nonces or len(set(nonces)) != 4:
        raise SystemExit(
            f"Expected four distinct slot nonces in record order in {name}"
        )

    # Preserve the boundary cases promised by the implementer guide.
    if name == "binary" and (
        context != b"\x00\x01"
        or len(value) != 253
        or max(map(len, decoys)) != 253
        or b"" not in decoys
    ):
        raise SystemExit("Check the binary context, empty decoy and maximum lengths")
    if name == "empty" and (value or b"" not in decoys):
        raise SystemExit("The empty case must include an empty field and decoy")
    if name == "repeat" and decoys != [value] * 3:
        raise SystemExit("The repeat case must include four equal candidates")


def check_vectors(data):
    try:
        vectors = json.loads(data, object_pairs_hook=unique_object)
    except (UnicodeError, json.JSONDecodeError) as error:
        raise SystemExit(f"Invalid v1 fixture JSON: {error}") from error
    if not isinstance(vectors, dict) or vectors.keys() != {
        "version",
        "cases",
        "reject",
    }:
        raise SystemExit("Expected version, cases and reject in the v1 fixtures")
    if type(vectors["version"]) is not int or vectors["version"] != 1:
        raise SystemExit("Expected fixture version 1")
    if vectors["reject"] != REJECTIONS:
        raise SystemExit("The rejection list must match the v1 conformance suites")
    if not isinstance(vectors["cases"], list):
        raise SystemExit("Expected an array of v1 cases")
    draws = {}
    for case in vectors["cases"]:
        check_case(case)
        name = case["name"]
        if name in draws:
            raise SystemExit(f"Duplicate v1 case: {name}")
        draws[name] = case["position_byte"]
    if {draw & 3 for draw in draws.values()} != {0, 1, 2, 3}:
        raise SystemExit("The v1 fixtures must cover all four positions")
    if draws != POSITIONS:
        raise SystemExit("Expected the documented cases and position bytes")
    return len(draws)


def check_public_vectors(data):
    # A valid record layout alone cannot distinguish fixtures from application data.
    if hashlib.sha256(data).hexdigest() != PUBLIC_V1_SHA256:
        raise SystemExit("The v1 file differs from the reviewed public test vectors")
    return check_vectors(data)


def check_v2_vectors(data):
    if hashlib.sha256(data).hexdigest() != PUBLIC_V2_SHA256:
        raise SystemExit("The v2 file differs from the reviewed public test vectors")
    fixtures = json.loads(data)
    cases = fixtures["cases"]
    for case in cases:
        count = len(case["decoys"])
        slots = count + 1
        record = bytes.fromhex(case["record"])
        draws = case["position_bytes"]
        limit = 256 - 256 % slots
        if not (
            fixtures["version"] == 2
            and 1 <= count <= 255
            and record[:5] == b"SNL\x02" + bytes([count])
            and len(record) == 5 + 296 * slots
            and len(set(case["nonces"])) == slots
            and all(record[5+i*296:29+i*296].hex() == n for i, n in enumerate(case["nonces"]))
            and all(limit <= b < 256 for b in draws[:-1])
            and 0 <= draws[-1] < limit
        ):
            raise SystemExit("Invalid v2 layout or position draws")
    return len(cases)


def check_row_vectors(data):
    if hashlib.sha256(data).hexdigest() != PUBLIC_ROWS_SHA256:
        raise SystemExit("The separate row IDs differ from the reviewed public test vectors")


def check_recovery_vector(data):
    if hashlib.sha256(data).hexdigest() != PUBLIC_RECOVERY_SHA256:
        raise SystemExit("The R1 fixture differs from the reviewed public test vector")


def write_kit(output, files, *, legacy_path=False):
    folder = "senuelo-v1" if legacy_path else "senuelo-spec"
    with ZipFile(output, "w") as archive:
        for name, data in files.items():
            entry = ZipInfo(f"{folder}/{name}")
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output", type=Path, help="Write the checked kit to a .zip file"
    )
    output = parser.parse_args().output
    files = kit_files()
    check_links(files)
    count = check_public_vectors(files["vectors/v1.json"])
    v2_count = check_v2_vectors(files["vectors/v2.json"])
    check_row_vectors(files["vectors/rows-v2.json"])
    check_recovery_vector(files["vectors/recovery.json"])
    print(f"Checked {v2_count} configurable and {count} fixed-count layouts, R1 fixture and local links")
    if output:
        if output.suffix != ".zip" or output.is_symlink():
            parser.error("--output must name a .zip file")
        output.parent.mkdir(parents=True, exist_ok=True)
        write_kit(output, files, legacy_path=output.name == "senuelo-v1.zip")
        print(f"Wrote {output}")


if __name__ == "__main__":
    main()
