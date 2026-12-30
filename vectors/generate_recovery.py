"""Regenerate the public R1 fixture with uv run vectors/generate_recovery.py.

All inputs are fixed, synthetic test data. Never provision keys with this script.
"""
# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["cryptography==51.0.1", "pynacl==1.6.2", "galois==0.5.1"]
# ///

import json
from hashlib import sha256
from pathlib import Path

import galois
from generate_v2 import case, lookup


def fixture():
    field = galois.GF(256, irreducible_poly=0x11B)
    key = bytes(range(32))
    coefficients = sha256(b"senuelo R1 test coefficients").digest()
    scope = b"branch/north/epoch/7"
    batch = sha256(b"senuelo R1 test set").digest()
    count = b"\x02"
    check = lookup(key, batch, b"senuelo/recovery/1/check" + count + scope)
    manifest = b"SNR\x01" + count + batch + check
    holders = []
    for x in (1, 2, 3):
        coord = bytes([x])
        values = field(list(key)) + field(list(coefficients)) * field(x)
        share = coord + values.tobytes()
        release = batch + share
        manifest += sha256(release).digest()
        context = b"senuelo/recovery/1/share" + count + batch + coord + scope
        decoys = [coord + sha256(coord + bytes([i])).digest() for i in range(2)]
        v2, rows = case(f"recovery-{x}", share, decoys, [x - 1], context=context)
        slots = bytes.fromhex(v2["record"])[5:]
        package = bytes.fromhex(v2["code"])
        for i, address in enumerate(rows["ids"]):
            package += bytes.fromhex(address) + slots[i * 296:(i + 1) * 296]
        holders.append(dict(holder=x, wrapping_key=v2["key"], package=package.hex(),
                            release=release.hex()))
    return dict(profile="R1", scope=scope.hex(), key=key.hex(), coefficients=coefficients.hex(),
                manifest=manifest.hex(), holders=holders)


if __name__ == "__main__":
    Path(__file__).with_name("recovery.json").write_text(
        json.dumps(fixture(), indent=2) + "\n", encoding="utf-8"
    )
