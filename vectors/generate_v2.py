"""Regenerate synthetic v2 cases with Python's HMAC, cryptography and libsodium.

Run with uv run vectors/generate_v2.py. Never use these inputs in an application.
"""
# /// script
# requires-python = ">=3.11"
# dependencies = ["cryptography==51.0.1", "pynacl==1.6.2"]
# ///

import hashlib
import hmac
import json
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from nacl.bindings import crypto_aead_xchacha20poly1305_ietf_encrypt as encrypt


def lookup(key, code, context):
    derived = HKDF(hashes.SHA256(), 32, code, b"senuelo/v2/lookup").derive(key)
    message = b"SNL\x02" + code + len(context).to_bytes(2, "big") + context
    return hmac.digest(derived, message, "sha256")


def case(name, value, decoys, draws, *, context=None):
    def data(label, size=32):
        return hashlib.sha256(f"senuelo fixture {name} {label}".encode()).digest()[:size]

    key, code = data("key"), data("code")
    if context is None:
        context = f"shipping/{name}/pickup".encode()
    prefix = b"SNL\x02"
    header = prefix + bytes([len(decoys)])
    count = len(decoys) + 1
    limit = 256 - 256 % count
    assert all(b >= limit for b in draws[:-1]) and draws[-1] < limit
    position = draws[-1] % count

    def derive(label):
        return HKDF(hashes.SHA256(), 32, code, b"senuelo/v2/" + label).derive(key)

    token = lookup(key, code, context)
    slots_key = derive(b"slots")
    candidates = [(0, decoy) for decoy in decoys]
    candidates.insert(position, (1, value))
    nonces = [data(f"nonce {i}", 24) for i in range(count)]
    record = header
    for i, (role, candidate) in enumerate(candidates):
        frame = bytes([role]) + len(candidate).to_bytes(2, "big") + candidate.ljust(253, b"\0")
        aad = header + token + bytes([i])
        record += nonces[i] + encrypt(frame, aad, nonces[i], slots_key)
    address_key = derive(b"rows/1")
    ids = [hmac.digest(address_key, token + bytes([len(decoys), i]), "sha256").hex()
           for i in range(count)]
    return dict(
        name=name, key=key.hex(), code=code.hex(), context=context.hex(),
        value=value.hex(), decoys=[d.hex() for d in decoys],
        nonces=[n.hex() for n in nonces], position_bytes=draws,
        token=token.hex(), record=record.hex(),
    ), dict(name=name, ids=ids)


if __name__ == "__main__":
    samples = [
        case("empty", b"", [b""], [0]),
        case("retry", b"503176", [b"941086", b"172506"], [255, 254]),
        case("binary", bytes(range(253)), [b"", b"\x00\xff", bytes(253)], [1]),
        case("many", b"12C", [b"10B", b"09F", b"13A", b"04C", b"15D", b"03F", b"18D"], [255]),
    ]
    cases, rows = zip(*samples)
    Path(__file__).with_name("v2.json").write_text(
        json.dumps({"version": 2, "cases": cases}, indent=2) + "\n", encoding="utf-8"
    )
    Path(__file__).with_name("rows-v2.json").write_text(
        json.dumps({"version": 2, "profile": "rows/1", "cases": rows}, indent=2) + "\n",
        encoding="utf-8",
    )
