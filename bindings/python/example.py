"""Run a field round trip with an ephemeral key and synthetic data."""

import sys

from senuelo import Senuelo


def main(library: str) -> None:
    fields = Senuelo(library)
    key = fields.generate_key()
    context = b"tenant/8/customer/42/email"
    value = b"billing@example.org"
    decoys = [b"office@example.org", b"sales@example.org", b"support@example.org"]
    sealed = fields.seal_v2(key, context, value, decoys)

    # A database would store the code on the customer and index records by token.
    records = {sealed.token: sealed.record}
    token = fields.lookup_v2(key, context, sealed.code)
    record = records[token]
    if fields.open_v2(key, context, sealed.code, record) != value:
        raise RuntimeError("Unexpected field value")
    print(f"Verified a {len(record):,}-byte record.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 example.py PATH_TO_LIBRARY")
    main(sys.argv[1])
