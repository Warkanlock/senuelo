"""Python interface to the Señuelo C ABI."""

import ctypes as ct
from collections.abc import Callable
from functools import cached_property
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


class _FieldsV2(ct.Structure):
    _fields_ = [
        ("value", _Input),
        ("decoys", ct.POINTER(_Input)),
        ("decoy_count", ct.c_size_t),
    ]


class _AutoFieldsV2(ct.Structure):
    _fields_ = [
        ("value", _Input),
        ("profile", ct.c_int),
        ("decoy_count", ct.c_size_t),
    ]


_PROFILES = {"opaque": 1, "email": 2, "phone": 3}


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

    @cached_property
    def _v2(self) -> ct.CDLL:
        # Existing v1 installations can keep using the original four methods.
        lib = self._lib
        try:
            lib.senuelo_v2_record_len.argtypes = [ct.c_size_t, ct.POINTER(ct.c_size_t)]
            lib.senuelo_v2_seal.argtypes = [
                _Input,
                _Input,
                _FieldsV2,
                _Output,
                _Output,
                _Output,
            ]
            lib.senuelo_v2_lookup.argtypes = lib.senuelo_v1_lookup.argtypes
            lib.senuelo_v2_open.argtypes = lib.senuelo_v1_open.argtypes
            lib.senuelo_open_any.argtypes = lib.senuelo_v1_open.argtypes
        except AttributeError:
            raise Error() from None
        return lib

    @cached_property
    def _seal_auto_v2(self) -> Callable:
        # Earlier v2 libraries still support explicit decoys and all readers.
        try:
            seal = self._v2.senuelo_v2_seal_auto
        except AttributeError:
            raise Error() from None
        seal.argtypes = [_Input, _Input, _AutoFieldsV2, _Output, _Output, _Output]
        return seal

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
        return self._seal(self._lib.senuelo_v1_seal, key, context, fields, 1188)

    def seal_v2(
        self,
        key: bytes,
        context: bytes,
        value: bytes,
        decoys: tuple[bytes, ...] | list[bytes],
    ) -> Sealed:
        """Protect a field with 1 through 255 application-supplied decoys."""
        if type(decoys) not in (tuple, list) or not 1 <= len(decoys) <= 255:
            raise Error()
        inputs = tuple(_input(decoy) for decoy in decoys)
        size = self._record_len_v2(len(inputs))
        array = (_Input * len(inputs))(*inputs)
        fields = _FieldsV2(_input(value), array, len(inputs))
        return self._seal(self._v2.senuelo_v2_seal, key, context, fields, size)

    def seal_auto_v2(
        self,
        key: bytes,
        context: bytes,
        value: bytes,
        *,
        profile: str = "opaque",
        count: int = 3,
    ) -> Sealed:
        """Protect a field with 1 through 255 opaque, email or phone decoys."""
        if type(profile) is not str or profile not in _PROFILES:
            raise Error()
        if type(count) is not int or not 1 <= count <= 255:
            raise Error()
        fields = _AutoFieldsV2(_input(value), _PROFILES[profile], count)
        size = self._record_len_v2(count)
        return self._seal(self._seal_auto_v2, key, context, fields, size)

    def _record_len_v2(self, count: int) -> int:
        size = ct.c_size_t()
        _check(self._v2.senuelo_v2_record_len(count, ct.byref(size)))
        return size.value

    @staticmethod
    def _seal(
        seal: Callable,
        key: bytes,
        context: bytes,
        fields: _Fields | _FieldsV2 | _AutoFieldsV2,
        size: int,
    ) -> Sealed:
        code = ct.create_string_buffer(32)
        token = ct.create_string_buffer(32)
        record = ct.create_string_buffer(size)
        status = seal(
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
        """Derive the 32-byte token for a fixed-count lookup."""
        return self._lookup(self._lib.senuelo_v1_lookup, key, context, code)

    def lookup_v2(self, key: bytes, context: bytes, code: bytes) -> bytes:
        """Derive the 32-byte token to fetch a configurable record."""
        return self._lookup(self._v2.senuelo_v2_lookup, key, context, code)

    @staticmethod
    def _lookup(lookup: Callable, key: bytes, context: bytes, code: bytes) -> bytes:
        token = ct.create_string_buffer(32)
        status = lookup(_input(key), _input(context), _input(code), _output(token))
        _check(status)
        return token.raw

    def open(self, key: bytes, context: bytes, code: bytes, record: bytes) -> bytes:
        """Authenticate a complete fixed-count record and recover its original field."""
        return self._open(self._lib.senuelo_v1_open, key, context, code, record)

    def open_v2(self, key: bytes, context: bytes, code: bytes, record: bytes) -> bytes:
        """Authenticate a complete configurable record and recover its original field."""
        return self._open(self._v2.senuelo_v2_open, key, context, code, record)

    def open_any(self, key: bytes, context: bytes, code: bytes, record: bytes) -> bytes:
        """Dispatch an already fetched record by version, without fallback."""
        return self._open(self._v2.senuelo_open_any, key, context, code, record)

    @staticmethod
    def _open(
        authenticate: Callable, key: bytes, context: bytes, code: bytes, record: bytes
    ) -> bytes:
        value = ct.create_string_buffer(253)
        length = ct.c_size_t()
        try:
            status = authenticate(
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
