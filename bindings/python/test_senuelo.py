"""Exercise the Python binding against a compiled library."""

import ctypes as ct
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from senuelo import Error, Senuelo

VECTORS = Path(__file__).resolve().parents[2] / "vectors" / "v1.json"


def flip(data, index=0):
    return data[:index] + bytes([data[index] ^ 1]) + data[index + 1 :]


class BindingTests(unittest.TestCase):
    api: Senuelo

    def test_vectors(self):
        fixtures = json.loads(VECTORS.read_text(encoding="utf-8"))
        self.assertEqual(fixtures["version"], 1)
        self.assertLessEqual(
            {"email", "binary", "empty", "repeat"},
            {case["name"] for case in fixtures["cases"]},
        )
        for case in fixtures["cases"]:
            with self.subTest(case=case["name"]):
                key, context, code, record, token, value = (
                    bytes.fromhex(case[k])
                    for k in ("key", "context", "code", "record", "token", "value")
                )
                self.assertEqual(self.api.lookup(key, context, code), token)
                self.assertEqual(self.api.open(key, context, code, record), value)
                self.assertEqual(self.api.open_any(key, context, code, record), value)
                self.reject(self.api.open_v2, key, context, code, record)

                # The public ABI chooses fresh randomness for every write.
                decoys = [bytes.fromhex(d) for d in case["decoys"]]
                self.round_trip(key, context, value, decoys)
                self.reject_mutations(key, context, code, record)

    def test_v2_vectors(self):
        fixtures = json.loads(VECTORS.with_name("v2.json").read_text(encoding="utf-8"))
        self.assertEqual(fixtures["version"], 2)
        self.assertTrue(fixtures["cases"])
        for case in fixtures["cases"]:
            with self.subTest(case=case["name"]):
                key, context, code, record, token, value = (
                    bytes.fromhex(case[k])
                    for k in ("key", "context", "code", "record", "token", "value")
                )
                self.assertEqual(self.api.lookup_v2(key, context, code), token)
                self.assertNotEqual(self.api.lookup(key, context, code), token)
                self.assertEqual(self.api.open_v2(key, context, code, record), value)
                self.assertEqual(self.api.open_any(key, context, code, record), value)
                self.reject(self.api.open, key, context, code, record)
                for changed in (
                    flip(record, 3),
                    flip(record, 4),
                    record[:-1],
                    record + b"\0",
                    *(flip(record, i) for i in range(300, len(record), 296)),
                ):
                    self.reject(self.api.open_v2, key, context, code, changed)
                    self.reject(self.api.open_any, key, context, code, changed)
                decoys = [bytes.fromhex(d) for d in case["decoys"]]
                sealed = self.api.seal_v2(key, context, value, decoys)
                self.assertEqual(len(sealed.record), len(record))
                self.assertEqual(
                    self.api.lookup_v2(key, context, sealed.code), sealed.token
                )
                self.assertEqual(
                    self.api.open_any(key, context, sealed.code, sealed.record), value
                )

    def test_v2_boundaries(self):
        key, context = self.api.generate_key(), b"warehouse/7/locker"
        value = bytes(range(253))
        sealed = self.api.seal_v2(key, context, value, (b"a\0b",) * 255)
        self.assertEqual(len(sealed.record), 75781)
        self.assertEqual(sealed.record[:5], b"SNL\x02\xff")
        self.assertEqual(
            self.api.open_v2(key, context, sealed.code, sealed.record), value
        )
        for invalid in ([], [b""] * 256, [b"", bytes(254)], ["x"], b"abc", None):
            self.reject(self.api.seal_v2, key, context, value, invalid)
        self.reject(self.api.seal_v2, key, context, bytes(254), [b""])
        self.reject(self.api.lookup_v2, key, b"", sealed.code)
        self.reject(self.api.open_any, key, b"other", sealed.code, sealed.record)

    def test_auto_v2(self):
        key, context = self.api.generate_key(), b"tenant/7/contact"
        for options, count, value in (
            ({}, 3, b"v\0\xff"),
            ({"profile": "opaque", "count": 1}, 1, b""),
            ({"profile": "email", "count": 2}, 2, b"billing@example.org"),
            ({"profile": "phone", "count": 255}, 255, b"+12025550142"),
        ):
            with self.subTest(options=options):
                code, token, record = self.api.seal_auto_v2(
                    key, context, value, **options
                )
                self.assertEqual(record[:5], b"SNL\x02" + bytes([count]))
                self.assertEqual(len(record), 5 + (count + 1) * 296)
                self.assertEqual(self.api.lookup_v2(key, context, code), token)
                self.assertEqual(self.api.open_v2(key, context, code, record), value)
                self.assertEqual(self.api.open_any(key, context, code, record), value)
                self.reject(self.api.open_v2, key, context, code, flip(record, 300))
                self.reject(self.api.open_v2, key, b"other", code, record)

    def test_invalid_auto_v2(self):
        key, context, value = self.api.generate_key(), b"field", b"original"
        seal = self.api.seal_auto_v2
        for profile in ("", "Email", "unknown", b"phone", None, []):
            self.reject(seal, key, context, value, profile=profile)
        for count in (0, 256, -1, 2**64 + 1, True, 3.0, "3", None):
            self.reject(seal, key, context, value, count=count)
        self.reject(seal, key[:-1], context, value)
        self.reject(seal, key, b"", value)
        self.reject(seal, key, context, bytes(254))
        self.reject(seal, key, context, bytearray(value))

    def test_earlier_v2_library(self):
        class EarlierLibrary(ct.CDLL):
            def __getattr__(self, name):
                if name == "senuelo_v2_seal_auto":
                    raise AttributeError(name)
                return super().__getattr__(name)

        with patch.object(ct, "CDLL", EarlierLibrary):
            api = Senuelo(self.api._lib._name)
        key, context = api.generate_key(), b"field"
        self.reject(api.seal_auto_v2, key, context, b"original")
        sealed = api.seal_v2(key, context, b"original", [b"other"])
        self.assertEqual(
            api.open_v2(key, context, sealed.code, sealed.record), b"original"
        )

    def reject_mutations(self, key, context, code, record):
        swapped = record[:4] + record[300:596] + record[4:300] + record[596:]
        invalid = [
            flip(record, 3),
            record[:-1],
            record + b"\x00",
            swapped,
            *(flip(record, i) for i in (299, 595, 891, 1187)),
        ]
        for changed in invalid:
            self.reject(self.api.open, key, context, code, changed)
        self.reject(self.api.open, key, flip(context), code, record)
        self.reject(self.api.open, flip(key), context, code, record)
        self.reject(self.api.open, key, context, flip(code), record)

    def reject(self, operation, *args, **kwargs):
        with self.assertRaises(Error) as failure:
            operation(*args, **kwargs)
        self.assertEqual(failure.exception.args, ())

    def round_trip(self, key, context, value, decoys):
        result = self.api.seal(key, context, value, decoys)
        self.assertEqual(len(result.code), 32)
        self.assertEqual(len(result.token), 32)
        self.assertEqual(len(result.record), 1188)
        self.assertEqual(self.api.lookup(key, context, result.code), result.token)
        self.assertEqual(self.api.open(key, context, result.code, result.record), value)

    def test_binary_boundaries(self):
        key = self.api.generate_key()
        self.assertEqual(len(key), 32)
        value = b"\x00" + bytes(range(251)) + b"\x00"
        self.round_trip(key, bytes(65535), value, (b"", b"\x00", value))

    def test_invalid_inputs(self):
        key, context, code = bytes(32), b"x", bytes(32)
        for size in (31, 33):
            self.reject(self.api.lookup, bytes(size), context, code)
            self.reject(self.api.lookup, key, context, bytes(size))
        for bad_context in (b"", bytes(65536), "x", bytearray(context)):
            self.reject(self.api.lookup, key, bad_context, code)
        self.reject(self.api.seal, key, context, bytes(254), [b""] * 3)
        for decoys in ([b""] * 2, [b""] * 4, [b"", b"", bytes(254)], b"abc"):
            self.reject(self.api.seal, key, context, b"", decoys)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 test_senuelo.py PATH_TO_LIBRARY")
    BindingTests.api = Senuelo(sys.argv.pop())
    unittest.main()
