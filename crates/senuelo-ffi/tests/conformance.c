#include "senuelo.h"

#include <assert.h>
#include <stdio.h>
#include <string.h>

#define INPUT(array) ((senuelo_v1_input){(array), sizeof(array)})
#define OUTPUT(array) ((senuelo_v1_output){(array), sizeof(array)})

typedef struct {
    senuelo_v1_input key, context, code, token, record, value;
} fixture;

static const fixture cases[] = {
#include "cases.inc"
};

enum { SENTINEL = 0xa5 };

static void expect_untouched(const uint8_t *bytes, size_t size) {
    for (size_t i = 0; i < size; ++i) {
        assert(bytes[i] == SENTINEL);
    }
}

static void check_fixture(fixture f) {
    uint8_t token[SENUELO_V1_TOKEN_LEN], value[SENUELO_V1_MAX_VALUE_LEN];
    memset(value, SENTINEL, sizeof(value));
    size_t len = SIZE_MAX;
    assert(senuelo_v1_lookup(f.key, f.context, f.code, OUTPUT(token)) == SENUELO_V1_OK);
    assert(f.token.len == sizeof(token) && memcmp(token, f.token.data, sizeof(token)) == 0);
    assert(senuelo_v1_open(f.key, f.context, f.code, f.record, OUTPUT(value), &len) ==
           SENUELO_V1_OK);
    assert(len <= sizeof(value) && len == f.value.len);
    assert(memcmp(value, f.value.data, len) == 0);
    expect_untouched(value + len, sizeof(value) - len);
}

static void expect_rejection(senuelo_v1_input key, senuelo_v1_input context,
                             senuelo_v1_input code, senuelo_v1_input record) {
    uint8_t value[SENUELO_V1_MAX_VALUE_LEN];
    memset(value, SENTINEL, sizeof(value));
    size_t len = SIZE_MAX;
    assert(senuelo_v1_open(key, context, code, record, OUTPUT(value), &len) ==
           SENUELO_V1_ERROR);
    assert(len == SIZE_MAX);
    expect_untouched(value, sizeof(value));
}

static void check_rejection(fixture f) {
    enum { HEADER_LEN = 4, SLOT_LEN = 296 };
    uint8_t changed[SENUELO_V1_RECORD_LEN];
    assert(f.record.len == sizeof(changed));

    /* Flip the final byte of the header and each slot, one at a time. */
    for (size_t at = HEADER_LEN - 1; at < sizeof(changed); at += SLOT_LEN) {
        memcpy(changed, f.record.data, sizeof(changed));
        changed[at] ^= 1;
        expect_rejection(f.key, f.context, f.code, INPUT(changed));
    }

    const senuelo_v1_input short_record = {f.record.data, f.record.len - 1};
    expect_rejection(f.key, f.context, f.code, short_record);
    uint8_t extended[SENUELO_V1_RECORD_LEN + 1] = {0};
    memcpy(extended, f.record.data, f.record.len);
    expect_rejection(f.key, f.context, f.code, INPUT(extended));

    memcpy(changed, f.record.data, sizeof(changed));
    memcpy(changed + HEADER_LEN, f.record.data + HEADER_LEN + SLOT_LEN, SLOT_LEN);
    memcpy(changed + HEADER_LEN + SLOT_LEN, f.record.data + HEADER_LEN, SLOT_LEN);
    expect_rejection(f.key, f.context, f.code, INPUT(changed));

    const senuelo_v1_input other_context = {(const uint8_t *)"other", 5};
    expect_rejection(f.key, other_context, f.code, f.record);
    uint8_t other_key[SENUELO_V1_KEY_LEN], other_code[SENUELO_V1_CODE_LEN];
    memset(other_key, 99, sizeof(other_key));
    expect_rejection(INPUT(other_key), f.context, f.code, f.record);
    assert(f.code.len == sizeof(other_code));
    memcpy(other_code, f.code.data, sizeof(other_code));
    other_code[0] ^= 1;
    expect_rejection(f.key, f.context, INPUT(other_code), f.record);
}

static void check_open_buffers(fixture f) {
    uint8_t value[SENUELO_V1_MAX_VALUE_LEN];
    memset(value, SENTINEL, sizeof(value));
    size_t len = SIZE_MAX;
    const senuelo_v1_output invalid[] = {{value, sizeof(value) - 1}, {NULL, sizeof(value)}};
    for (size_t i = 0; i < sizeof(invalid) / sizeof(invalid[0]); ++i) {
        assert(senuelo_v1_open(f.key, f.context, f.code, f.record, invalid[i], &len) ==
               SENUELO_V1_ERROR);
        assert(len == SIZE_MAX);
        expect_untouched(value, sizeof(value));
    }
    assert(senuelo_v1_open(f.key, f.context, f.code, f.record, OUTPUT(value), NULL) ==
           SENUELO_V1_ERROR);
    expect_untouched(value, sizeof(value));
}

static void check_buffers(fixture f) {
    uint8_t code[SENUELO_V1_CODE_LEN], token[SENUELO_V1_TOKEN_LEN], key[SENUELO_V1_KEY_LEN];
    uint8_t record[SENUELO_V1_RECORD_LEN], value[SENUELO_V1_MAX_VALUE_LEN];
    memset(code, SENTINEL, sizeof(code));
    memset(token, SENTINEL, sizeof(token));
    memset(record, SENTINEL, sizeof(record));
    memset(key, SENTINEL, sizeof(key));
    const senuelo_v1_input no_context = {NULL, 0}, no_key = {NULL, SENUELO_V1_KEY_LEN};
    const senuelo_v1_output no_buffer = {NULL, SENUELO_V1_KEY_LEN};
    const senuelo_v1_output short_key = {key, sizeof(key) - 1};
    const senuelo_v1_output short_token = {token, sizeof(token) - 1};
    const senuelo_v1_fields empty = {0};
    assert(senuelo_v1_generate_key(no_buffer) == SENUELO_V1_ERROR);
    assert(senuelo_v1_generate_key(short_key) == SENUELO_V1_ERROR);
    expect_untouched(key, sizeof(key));
    assert(senuelo_v1_lookup(no_key, f.context, f.code, OUTPUT(token)) == SENUELO_V1_ERROR);
    assert(senuelo_v1_lookup(f.key, no_context, f.code, OUTPUT(token)) == SENUELO_V1_ERROR);
    assert(senuelo_v1_lookup(f.key, f.context, f.code, no_buffer) == SENUELO_V1_ERROR);
    assert(senuelo_v1_lookup(f.key, f.context, f.code, short_token) == SENUELO_V1_ERROR);
    expect_untouched(token, sizeof(token));

    /* Any invalid destination must leave all three buffers unchanged. */
    for (size_t i = 0; i < 3; ++i) {
        senuelo_v1_output out[] = {OUTPUT(code), OUTPUT(token), OUTPUT(record)};
        const senuelo_v1_output invalid[] = {
            {out[i].data, out[i].capacity - 1}, {NULL, out[i].capacity}
        };
        for (size_t j = 0; j < sizeof(invalid) / sizeof(invalid[0]); ++j) {
            out[i] = invalid[j];
            assert(senuelo_v1_seal(f.key, f.context, empty, out[0], out[1], out[2]) ==
                   SENUELO_V1_ERROR);
            expect_untouched(code, sizeof(code));
            expect_untouched(token, sizeof(token));
            expect_untouched(record, sizeof(record));
        }
    }

    size_t len = SIZE_MAX;
    assert(senuelo_v1_seal(f.key, f.context, empty, OUTPUT(code), OUTPUT(token),
                           OUTPUT(record)) == SENUELO_V1_OK);
    assert(senuelo_v1_open(f.key, f.context, INPUT(code), INPUT(record), OUTPUT(value),
                           &len) == SENUELO_V1_OK);
    assert(len == 0);
}

int main(void) {
    const size_t count = sizeof(cases) / sizeof(cases[0]);
    for (size_t i = 0; i < count; ++i) {
        check_fixture(cases[i]);
        check_rejection(cases[i]);
        check_open_buffers(cases[i]);
    }
    check_buffers(cases[0]);
    printf("Señuelo C checks passed for %zu fixtures\n", count);
    return 0;
}
