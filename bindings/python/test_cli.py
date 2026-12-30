"""Exchange a binary field between the installed Unix command and the C ABI."""

import subprocess
import sys
import tempfile
from pathlib import Path

from senuelo import Senuelo


def exchange(api: Senuelo, cli: Path, work: Path) -> None:
    def run(*args: str, data: bytes = b"") -> bytes:
        return subprocess.check_output([cli, *args], cwd=work, input=data)

    context = "booking/42/seat"
    value = b"B\x003\xff"
    decoys = (b"C\x004\xff", b"A\x002\xff", b"D\x005\xff")
    for i, candidate in enumerate(decoys):
        (work / str(i)).write_bytes(candidate)
    run("keygen", "key")
    key = (work / "key").read_bytes()
    for command, args, seal, lookup, recover in (
        ("seal", ("0", "1", "2"), api.seal, api.lookup, api.open),
        ("seal-v2", ("0", "1"), api.seal_v2, api.lookup_v2, api.open_v2),
        ("spawn", (), api.seal_auto_v2, api.lookup_v2, api.open_v2),
    ):
        field = work / f"field-{command}"
        run(command, "key", context, field.name, *args, data=value)
        code = (field / "code").read_bytes()
        token = lookup(key, context.encode(), code)
        if token != (field / "token").read_bytes():
            raise ValueError("Lookup tokens differ")
        record = (field / "record").read_bytes()
        if recover(key, context.encode(), code, record) != value:
            raise ValueError("Python did not recover the CLI field")

        if command == "spawn":
            result = seal(key, context.encode(), value)
        else:
            result = seal(key, context.encode(), value, decoys[: len(args)])
        for name, data in result._asdict().items():
            (field / name).write_bytes(data)
        if run("open", "key", context, field.name) != value:
            raise ValueError("CLI did not recover the Python field")
    print(
        "Verified v1 and v2 in both directions between Python and the installed command."
    )


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 test_cli.py PATH_TO_LIBRARY PATH_TO_COMMAND")
    with tempfile.TemporaryDirectory() as directory:
        exchange(
            Senuelo(sys.argv[1]),
            Path(sys.argv[2]).resolve(strict=True),
            Path(directory),
        )
