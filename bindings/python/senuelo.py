"""Python interface to the Señuelo v1 C ABI."""

import ctypes as ct
from pathlib import Path
from typing import NamedTuple


class Error(Exception):
    """A field operation failed."""


class Sealed(NamedTuple):
    code: bytes
    token: bytes
    record: bytes


class _Input(ct.Structure):
    _fields_ = [("data", ct.c_char_p), ("len", ct.c_size_t)]


class _Output(ct.Structure):
    _fields_ = [("data", ct.c_void_p), ("capacity", ct.c_size_t)]


class _Fields(ct.Structure):
    _fields_ = [("value", _Input), ("decoys", _Input * 3)]


def _input(data: bytes) -> _Input:
    # Borrow immutable bytes. Rust checks the explicit length for each input.
    if type(data) is not bytes:
        raise Error()
    return _Input(data, len(data))


def _output(buffer: ct.Array) -> _Output:
    return _Output(ct.addressof(buffer), ct.sizeof(buffer))


def _check(status: int) -> None:
    if status != 0:
        raise Error()


class Senuelo:
    """Load a trusted shared library by path, bypassing the loader search path."""

    def __init__(self, path: str | Path):
        lib = ct.CDLL(str(Path(path).resolve(strict=True)))
        lib.senuelo_v1_generate_key.argtypes = [_Output]
        lib.senuelo_v1_seal.argtypes = [
            _Input,
            _Input,
            _Fields,
            _Output,
            _Output,
            _Output,
        ]
        lib.senuelo_v1_lookup.argtypes = [_Input, _Input, _Input, _Output]
        lib.senuelo_v1_open.argtypes = [
            _Input,
            _Input,
            _Input,
            _Input,
            _Output,
            ct.POINTER(ct.c_size_t),
        ]
        # All four functions return C int, the CDLL default.
        self._lib = lib

    def generate_key(self) -> bytes:
        """Generate a 32-byte key for storage outside the database."""
        key = ct.create_string_buffer(32)
        try:
            _check(self._lib.senuelo_v1_generate_key(_output(key)))
            return key.raw
        finally:
            ct.memset(key, 0, len(key))

    def seal(
        self,
        key: bytes,
        context: bytes,
        value: bytes,
        decoys: tuple[bytes, bytes, bytes] | list[bytes],
    ) -> Sealed:
        """Protect a field with exactly three application-supplied decoys."""
        if type(decoys) not in (tuple, list):
            raise Error()
        try:
            a, b, c = decoys
        except ValueError:
            raise Error() from None
        fields = _Fields(_input(value), (_input(a), _input(b), _input(c)))
        code = ct.create_string_buffer(32)
        token = ct.create_string_buffer(32)
        record = ct.create_string_buffer(1188)
        status = self._lib.senuelo_v1_seal(
            _input(key),
            _input(context),
            fields,
            _output(code),
            _output(token),
            _output(record),
        )
        _check(status)
        return Sealed(code.raw, token.raw, record.raw)

    def lookup(self, key: bytes, context: bytes, code: bytes) -> bytes:
        """Derive the 32-byte token for an exact lookup."""
        token = ct.create_string_buffer(32)
        status = self._lib.senuelo_v1_lookup(
            _input(key), _input(context), _input(code), _output(token)
        )
        _check(status)
        return token.raw

    def open(self, key: bytes, context: bytes, code: bytes, record: bytes) -> bytes:
        """Authenticate the complete record and recover its original field."""
        value = ct.create_string_buffer(253)
        length = ct.c_size_t()
        try:
            status = self._lib.senuelo_v1_open(
                _input(key),
                _input(context),
                _input(code),
                _input(record),
                _output(value),
                ct.byref(length),
            )
            _check(status)
            if length.value > len(value):
                raise Error()
            return value[: length.value]
        finally:
            ct.memset(value, 0, len(value))
