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
    run("seal", "key", context, "field", "0", "1", "2", data=value)
    key = (work / "key").read_bytes()
    field = work / "field"
    code = (field / "code").read_bytes()
    token = api.lookup(key, context.encode(), code)
    if token != (field / "token").read_bytes():
        raise ValueError("Lookup tokens differ")
    record = (field / "record").read_bytes()
    if api.open(key, context.encode(), code, record) != value:
        raise ValueError("Python did not recover the CLI field")

    result = api.seal(key, context.encode(), value, decoys)
    for name, data in result._asdict().items():
        (field / name).write_bytes(data)
    if run("open", "key", context, "field") != value:
        raise ValueError("CLI did not recover the Python field")
    print("Verified both directions between Python and the installed command.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 test_cli.py PATH_TO_LIBRARY PATH_TO_COMMAND")
    with tempfile.TemporaryDirectory() as directory:
        exchange(Senuelo(sys.argv[1]), Path(sys.argv[2]).resolve(strict=True), Path(directory))
