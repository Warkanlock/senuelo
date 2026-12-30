"""Keep the protocol fixtures, examples and offline archive in agreement."""

import hashlib
import importlib
import io
import json
import re
import sqlite3
import unittest
from zipfile import ZipFile

protocol = importlib.import_module("check-protocol")
VECTORS = (protocol.ROOT / "vectors/v1.json").read_bytes()


class FixtureChecks(unittest.TestCase):
    def setUp(self):
        self.vectors = json.loads(VECTORS)
        self.cases = {c["name"]: c for c in self.vectors["cases"]}

    def test_manifest(self):
        self.assertEqual(protocol.check_public_vectors(VECTORS), len(self.cases))
        for change in (
            {"version": True},
            {"version": 1.0},
            {"reject": self.vectors["reject"][:-1]},
            {"cases": self.vectors["cases"][:-1]},
            {"cases": [*self.vectors["cases"], self.cases["email"]]},
            {"cases": [*self.vectors["cases"], self.cases["email"] | {"name": "extra"}]},
        ):
            with self.assertRaises(SystemExit):
                protocol.check_vectors(json.dumps(self.vectors | change))
        with self.assertRaisesRegex(SystemExit, "Duplicate JSON field"):
            protocol.check_vectors(b'{"version": 1, "version": 1}')

    def test_publication_rejects_an_unreviewed_key_even_if_the_layout_matches(self):
        original = self.cases["email"]["key"].encode()
        changed = VECTORS.replace(original, b"ff" * 32, 1)
        self.assertEqual(protocol.check_vectors(changed), len(self.cases))
        with self.assertRaisesRegex(SystemExit, "reviewed public test vectors"):
            protocol.check_public_vectors(changed)

    def test_invalid_case(self):
        original = self.cases["email"]
        for field, invalid in (
            ("key", "00" * 31),
            ("token", "AA" * 32),
            ("code", "00 " * 32),
            ("position_byte", 256),
            ("position_byte", True),
            ("context", ""),
            ("context", "ff" * 65536),
            ("value", "f"),
            ("value", None),
            ("value", "00" * 254),
            ("decoys", [""] * 4),
            ("decoys", ["", "", "00" * 254]),
            ("record", "00" * 1188),
            ("record", original["record"][:-2]),
            ("nonces", list(reversed(original["nonces"]))),
        ):
            with self.subTest(field=field), self.assertRaises(SystemExit):
                protocol.check_case(original | {field: invalid})

    def test_field_boundaries(self):
        case = self.cases["email"]
        protocol.check_case(case | {"context": "00" * 65535, "decoys": [""] * 3})
        protocol.check_case(case | {"context": "00", "value": "ff" * 253})

    def test_duplicate_nonce_in_matching_record(self):
        case = self.cases["email"]
        case["nonces"][1] = case["nonces"][0]
        record = bytearray.fromhex(case["record"])
        record[300:324] = record[4:28]
        case["record"] = record.hex()
        with self.assertRaisesRegex(SystemExit, "distinct"):
            protocol.check_vectors(json.dumps(self.vectors))

    def test_documented_coverage(self):
        for name, field, change in (
            ("email", "position_byte", 2),  # Same placement, different supplied draw
            ("binary", "value", "0001"),
            ("binary", "context", "0100"),
            ("repeat", "decoys", ["00", "01", "02"]),
            ("empty", "value", "00"),
        ):
            with self.subTest(name=name):
                original = self.cases[name][field]
                self.cases[name][field] = change
                with self.assertRaises(SystemExit):
                    protocol.check_vectors(json.dumps(self.vectors))
                self.cases[name][field] = original

    def test_email_transcript(self):
        # Compare the input bytes and record slices without deriving new keys
        # or re-encrypting the case with the implementation under test.
        spec = (protocol.ROOT / "SPEC.md").read_text(encoding="utf-8").splitlines()
        case = self.cases["email"]
        record = bytes.fromhex(case["record"])
        context = bytes.fromhex(case["context"])
        header = record[:4].hex()
        position = case["position_byte"] & 3
        end = 4 + (position + 1) * 296
        fields = {
            "K": case["key"],
            "W": case["code"],
            "C": case["context"],
            "V": case["value"],
            "M": header + case["code"] + f"{len(context):04x}" + case["context"],
            "T": case["token"],
            "A2": header + case["token"] + f"{position:02x}",
            "U2": record[end - 16 : end].hex(),
            "SHA256(R)": hashlib.sha256(record).hexdigest(),
            **{f"N{i}": nonce for i, nonce in enumerate(case["nonces"])},
        }
        for name, value in fields.items():
            self.assertTrue(
                f"{name} = {value}" in spec, f"Check {name} in the v1 example"
            )
        inputs = [(f"Decoy {i}", v) for i, v in enumerate(case["decoys"], 1)]
        inputs.insert(position, ("Real value", case["value"]))
        for slot, (role, value) in enumerate(inputs):
            address = bytes.fromhex(value)
            prefix = bytes([int(slot == position)]) + len(address).to_bytes(2, "big")
            row = (
                f"| {slot} | {role} | `{address.decode('ascii')}` | "
                f"`{prefix.hex(' ')}` | {253 - len(address)} |"
            )
            self.assertIn(row, spec, f"Check the role and frame for slot {slot}")
            start = 4 + slot * 296
            prefix = record[start + 24 : start + 40].hex()
            tag = record[start + 280 : start + 296].hex()
            row = f"| {slot} | `{prefix}` | `{tag}` |"
            self.assertTrue(row in spec, f"Check ciphertext and tag for slot {slot}")


class OfflineKit(unittest.TestCase):
    def test_reference_contains_no_repository_only_paths(self):
        files = protocol.kit_files()
        self.assertIn(b"SQLite tests and PostgreSQL tests", files["docs/threat-model.md"])
        for name, data in files.items():
            if name.endswith(".md"):
                with self.subTest(page=name):
                    self.assertNotRegex(data, rb"\b(?:crates|scripts|target)/")

    def test_relative_links_and_anchors(self):
        files = {
            "SPEC.md": b"### 3.1 Slot layout\n```text\n## Example\n```\n",
            "docs/guide.md": b"[Layout](../SPEC.md#31-slot-layout)",
        }
        protocol.check_links(files)
        for link in ("#missing", "../SPEC.md#example", "../../SPEC.md"):
            with self.subTest(link=link), self.assertRaises(SystemExit):
                protocol.check_links(
                    files | {"docs/guide.md": f"[Link]({link})".encode()}
                )

    def test_reproducible_kit(self):
        first, second = io.BytesIO(), io.BytesIO()
        for buffer in (first, second):
            protocol.write_kit(buffer, protocol.kit_files())
        self.assertEqual(first.getvalue(), second.getvalue())
        with ZipFile(first) as archive:
            files = {
                n.removeprefix("senuelo-spec/"): archive.read(n)
                for n in archive.namelist()
            }
            self.assertCountEqual(
                archive.namelist(),
                [
                    "senuelo-spec/" + name
                    for name in (
                        "README.md",
                        "SPEC.md",
                        "vectors/v1.json",
                        "vectors/v2.json",
                        "vectors/rows-v2.json",
                        "vectors/recovery.json",
                        "protocol/recovery.md",
                        "docs/implementation-guide.md",
                        "docs/threat-model.md",
                        "docs/prior-art.md",
                        "LICENSE",
                    )
                ],
            )
            for path in (
                "SPEC.md",
                "vectors/v1.json",
                "vectors/v2.json",
                "vectors/rows-v2.json",
                "vectors/recovery.json",
                "protocol/recovery.md",
                "docs/implementation-guide.md",
                "docs/prior-art.md",
                "LICENSE",
            ):
                self.assertEqual(files[path], (protocol.ROOT / path).read_bytes())
            protocol.check_links(files)

        legacy = io.BytesIO()
        protocol.write_kit(legacy, protocol.kit_files(), legacy_path=True)
        with ZipFile(legacy) as archive:
            self.assertEqual(
                {name: archive.read(name) for name in archive.namelist()},
                {"senuelo-v1/" + name: data for name, data in files.items()},
            )


class PublicFixtures(unittest.TestCase):
    def test_guide_sqlite_stores_only_well_shaped_packed_records(self):
        guide = (protocol.ROOT / "docs/implementation-guide.md").read_text(encoding="utf-8")
        schema, _, write, _, read, *_ = re.findall(
            r"^```sql\n(.*?)^```$", guide, re.MULTILINE | re.DOTALL
        )
        # Run the token insert from the guide's BEGIN/INSERT/INSERT/COMMIT sequence.
        insert = write.split(";")[1].replace("$", "?")
        read = read.replace("$", "?")
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript(schema)
        vectors = json.loads((protocol.ROOT / "vectors/v2.json").read_bytes())
        cases = {c["name"]: c for c in vectors["cases"]}
        for case in cases.values():
            token, record = bytes.fromhex(case["token"]), bytes.fromhex(case["record"])
            db.execute(insert, (token, record))
            self.assertEqual(db.execute(read, (token,)).fetchall(), [(record,)])

        record = bytes.fromhex(cases["binary"]["record"])
        for reason, malformed in (
            ("wrong prefix", b"\0" + record[1:]),
            ("wrong count", record[:4] + b"\x02" + record[5:]),
            ("no decoys", record[:4] + b"\0" + record[5:301]),
            ("partial slot", record + b"\0"),
            ("fixed-count format", bytes.fromhex(json.loads(VECTORS)["cases"][0]["record"])),
        ):
            with self.subTest(reason=reason), self.assertRaisesRegex(
                sqlite3.IntegrityError, "CHECK constraint failed"
            ):
                db.execute(insert, (bytes(32), malformed))

    def test_r1_fixture_is_pinned(self):
        data = (protocol.ROOT / "vectors/recovery.json").read_bytes()
        protocol.check_recovery_vector(data)
        with self.assertRaises(SystemExit):
            protocol.check_recovery_vector(data + b" ")

    def test_row_ids_are_pinned(self):
        data = (protocol.ROOT / "vectors/rows-v2.json").read_bytes()
        protocol.check_row_vectors(data)
        with self.assertRaises(SystemExit):
            protocol.check_row_vectors(data + b" ")

    def test_only_reviewed_cases_can_be_published(self):
        data = (protocol.ROOT / "vectors/v2.json").read_bytes()
        self.assertEqual(protocol.check_v2_vectors(data), 4)
        with self.assertRaises(SystemExit):
            protocol.check_v2_vectors(data + b" ")


if __name__ == "__main__":
    unittest.main()
