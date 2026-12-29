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

static void check_fixture(fixture f) {
    uint8_t token[SENUELO_V1_TOKEN_LEN], value[SENUELO_V1_MAX_VALUE_LEN];
    size_t len = SIZE_MAX;
    assert(senuelo_v1_lookup(f.key, f.context, f.code, OUTPUT(token)) == SENUELO_V1_OK);
    assert(f.token.len == sizeof(token) && memcmp(token, f.token.data, sizeof(token)) == 0);
    assert(senuelo_v1_open(f.key, f.context, f.code, f.record, OUTPUT(value), &len) ==
           SENUELO_V1_OK);
    assert(len == f.value.len && memcmp(value, f.value.data, len) == 0);
}

static void check_rejection(fixture f) {
    uint8_t value[SENUELO_V1_MAX_VALUE_LEN], original[sizeof(value)];
    memset(original, 0xa5, sizeof(original));
    memcpy(value, original, sizeof(original));
    size_t len = SIZE_MAX;

    uint8_t changed[SENUELO_V1_RECORD_LEN];
    assert(f.record.len == sizeof(changed));
    memcpy(changed, f.record.data, sizeof(changed));
    changed[sizeof(changed) - 1] ^= 1;
    assert(senuelo_v1_open(f.key, f.context, f.code, INPUT(changed), OUTPUT(value), &len) ==
           SENUELO_V1_ERROR);
    const senuelo_v1_input short_record = {f.record.data, f.record.len - 1};
    const senuelo_v1_output small = {value, sizeof(value) - 1};
    assert(senuelo_v1_open(f.key, f.context, f.code, short_record, OUTPUT(value), &len) ==
           SENUELO_V1_ERROR);
    assert(senuelo_v1_open(f.key, f.context, f.code, f.record, small, &len) ==
           SENUELO_V1_ERROR);
    assert(senuelo_v1_open(f.key, f.context, f.code, f.record, OUTPUT(value), NULL) ==
           SENUELO_V1_ERROR);
    assert(len == SIZE_MAX && memcmp(value, original, sizeof(value)) == 0);
}

static void check_buffers(fixture f) {
    uint8_t code[SENUELO_V1_CODE_LEN] = {0}, token[SENUELO_V1_TOKEN_LEN] = {0};
    uint8_t record[SENUELO_V1_RECORD_LEN] = {0}, value[SENUELO_V1_MAX_VALUE_LEN] = {0};
    const senuelo_v1_output short_record = {record, sizeof(record) - 1};
    const senuelo_v1_input no_context = {NULL, 0}, no_key = {NULL, SENUELO_V1_KEY_LEN};
    const senuelo_v1_output no_buffer = {NULL, SENUELO_V1_KEY_LEN};
    const senuelo_v1_fields empty = {0};
    const uint8_t zeros[SENUELO_V1_RECORD_LEN] = {0};
    assert(senuelo_v1_generate_key(no_buffer) == SENUELO_V1_ERROR);
    assert(senuelo_v1_lookup(no_key, f.context, f.code, OUTPUT(token)) == SENUELO_V1_ERROR);
    assert(senuelo_v1_lookup(f.key, no_context, f.code, OUTPUT(token)) == SENUELO_V1_ERROR);
    assert(senuelo_v1_seal(f.key, f.context, empty, OUTPUT(code), OUTPUT(token),
                           short_record) == SENUELO_V1_ERROR);
    assert(memcmp(code, zeros, sizeof(code)) == 0);
    assert(memcmp(token, zeros, sizeof(token)) == 0);
    assert(memcmp(record, zeros, sizeof(record)) == 0);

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
    }
    check_buffers(cases[0]);
    printf("Señuelo C checks passed for %zu fixtures\n", count);
    return 0;
}
