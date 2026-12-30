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
#include "cases-v1.inc"
};

static const fixture cases_v2[] = {
#include "cases-v2.inc"
};

enum { SENTINEL = 0xa5 };

static void expect_untouched(const uint8_t *bytes, size_t size) {
    for (size_t i = 0; i < size; ++i) {
        assert(bytes[i] == SENTINEL);
    }
}

static void check_fixture(fixture f, unsigned version) {
    uint8_t token[SENUELO_V1_TOKEN_LEN], value[SENUELO_V1_MAX_VALUE_LEN];
    memset(value, SENTINEL, sizeof(value));
    size_t len = SIZE_MAX;
    assert((version == 1 ? senuelo_v1_lookup : senuelo_v2_lookup)(
               f.key, f.context, f.code, OUTPUT(token)) == SENUELO_V1_OK);
    assert(f.token.len == sizeof(token) && memcmp(token, f.token.data, sizeof(token)) == 0);
    assert((version == 1 ? senuelo_v2_open : senuelo_v1_open)(
               f.key, f.context, f.code, f.record, OUTPUT(value), &len) == SENUELO_V1_ERROR);
    assert(len == SIZE_MAX);
    expect_untouched(value, sizeof(value));
    assert((version == 1 ? senuelo_v1_open : senuelo_v2_open)(
               f.key, f.context, f.code, f.record, OUTPUT(value), &len) == SENUELO_V1_OK);
    assert(len <= sizeof(value) && len == f.value.len);
    assert(memcmp(value, f.value.data, len) == 0);
    expect_untouched(value + len, sizeof(value) - len);
    memset(value, SENTINEL, sizeof(value));
    len = SIZE_MAX;
    assert(senuelo_open_any(f.key, f.context, f.code, f.record, OUTPUT(value), &len) ==
           SENUELO_V1_OK);
    assert(len == f.value.len && memcmp(value, f.value.data, len) == 0);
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

static void expect_bad_seal(senuelo_v1_input key, senuelo_v1_input context,
                            senuelo_v1_fields fields) {
    uint8_t code[SENUELO_V1_CODE_LEN], token[SENUELO_V1_TOKEN_LEN];
    uint8_t record[SENUELO_V1_RECORD_LEN];
    memset(code, SENTINEL, sizeof(code));
    memset(token, SENTINEL, sizeof(token));
    memset(record, SENTINEL, sizeof(record));
    assert(senuelo_v1_seal(key, context, fields, OUTPUT(code), OUTPUT(token),
                           OUTPUT(record)) == SENUELO_V1_ERROR);
    expect_untouched(code, sizeof(code));
    expect_untouched(token, sizeof(token));
    expect_untouched(record, sizeof(record));
}

static void expect_bad_read(senuelo_v1_input key, senuelo_v1_input context,
                            senuelo_v1_input code, senuelo_v1_input record) {
    uint8_t token[SENUELO_V1_TOKEN_LEN];
    memset(token, SENTINEL, sizeof(token));
    assert(senuelo_v1_lookup(key, context, code, OUTPUT(token)) == SENUELO_V1_ERROR);
    expect_untouched(token, sizeof(token));
    expect_rejection(key, context, code, record);
}

static void check_inputs(senuelo_v1_input key) {
    /* Give every oversized input a readable extra byte after a valid prefix. */
    static const uint8_t context_bytes[SENUELO_V1_MAX_CONTEXT_LEN + 1] = {
        1, 0, 2, [SENUELO_V1_MAX_CONTEXT_LEN - 1] = 3
    };
    static const uint8_t value_bytes[SENUELO_V1_MAX_VALUE_LEN + 1] = {
        0xff, 0, 1, [SENUELO_V1_MAX_VALUE_LEN - 1] = 0x80
    };
    const senuelo_v1_input context = {context_bytes, SENUELO_V1_MAX_CONTEXT_LEN};
    const senuelo_v1_input value = {value_bytes, SENUELO_V1_MAX_VALUE_LEN};
    const senuelo_v1_input decoy = {value_bytes + 1, SENUELO_V1_MAX_VALUE_LEN};
    const senuelo_v1_fields fields = {value, {decoy, decoy, decoy}};
    uint8_t code[SENUELO_V1_CODE_LEN], token[SENUELO_V1_TOKEN_LEN];
    uint8_t record[SENUELO_V1_RECORD_LEN];
    assert(senuelo_v1_seal(key, context, fields, OUTPUT(code), OUTPUT(token),
                           OUTPUT(record)) == SENUELO_V1_OK);
    check_fixture((fixture){key, context, INPUT(code), INPUT(token), INPUT(record), value}, 1);

    /* The prefix before the embedded zero identifies a different context. */
    expect_rejection(key, (senuelo_v1_input){context_bytes, 1}, INPUT(code), INPUT(record));

    for (size_t i = 0; i < 4; ++i) {
        senuelo_v1_fields bad = fields;
        senuelo_v1_input *field = i == 0 ? &bad.value : &bad.decoys[i - 1];
        *field = INPUT(value_bytes);
        expect_bad_seal(key, context, bad);
        *field = (senuelo_v1_input){NULL, 1};
        expect_bad_seal(key, context, bad);
    }

    uint8_t long_key[SENUELO_V1_KEY_LEN + 1] = {0}, long_code[SENUELO_V1_CODE_LEN + 1] = {0};
    assert(key.len == SENUELO_V1_KEY_LEN);
    memcpy(long_key, key.data, key.len);
    memcpy(long_code, code, sizeof(code));
    const senuelo_v1_input bad_keys[] = {
        {NULL, key.len}, {key.data, key.len - 1}, INPUT(long_key)
    };
    const senuelo_v1_input bad_codes[] = {
        {NULL, sizeof(code)}, {code, sizeof(code) - 1}, INPUT(long_code)
    };
    const senuelo_v1_input bad_contexts[] = {
        {NULL, 0}, {NULL, 1}, {context_bytes, 0}, INPUT(context_bytes)
    };
    for (size_t i = 0; i < sizeof(bad_keys) / sizeof(bad_keys[0]); ++i) {
        expect_bad_seal(bad_keys[i], context, fields);
        expect_bad_read(bad_keys[i], context, INPUT(code), INPUT(record));
    }
    for (size_t i = 0; i < sizeof(bad_codes) / sizeof(bad_codes[0]); ++i) {
        expect_bad_read(key, context, bad_codes[i], INPUT(record));
    }
    for (size_t i = 0; i < sizeof(bad_contexts) / sizeof(bad_contexts[0]); ++i) {
        expect_bad_seal(key, bad_contexts[i], fields);
        expect_bad_read(key, bad_contexts[i], INPUT(code), INPUT(record));
    }
    expect_rejection(key, context, INPUT(code), (senuelo_v1_input){NULL, sizeof(record)});
}

static void check_buffers(fixture f) {
    uint8_t code[SENUELO_V1_CODE_LEN], token[SENUELO_V1_TOKEN_LEN], key[SENUELO_V1_KEY_LEN];
    uint8_t record[SENUELO_V1_RECORD_LEN], value[SENUELO_V1_MAX_VALUE_LEN];
    memset(code, SENTINEL, sizeof(code));
    memset(token, SENTINEL, sizeof(token));
    memset(record, SENTINEL, sizeof(record));
    memset(key, SENTINEL, sizeof(key));
    const senuelo_v1_output no_buffer = {NULL, SENUELO_V1_KEY_LEN};
    const senuelo_v1_output short_key = {key, sizeof(key) - 1};
    const senuelo_v1_output short_token = {token, sizeof(token) - 1};
    const senuelo_v1_fields empty = {0};
    assert(senuelo_v1_generate_key(no_buffer) == SENUELO_V1_ERROR);
    assert(senuelo_v1_generate_key(short_key) == SENUELO_V1_ERROR);
    expect_untouched(key, sizeof(key));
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

static void check_v2_buffers(fixture f) {
    senuelo_v2_input decoys[SENUELO_V2_MAX_DECOYS] = {0};
    senuelo_v2_fields fields = {f.value, decoys, SENUELO_V2_MAX_DECOYS};
    uint8_t code[SENUELO_V2_CODE_LEN], token[SENUELO_V2_TOKEN_LEN];
    uint8_t record[SENUELO_V2_MAX_RECORD_LEN];
    memset(code, SENTINEL, sizeof(code));
    memset(token, SENTINEL, sizeof(token));
    memset(record, SENTINEL, sizeof(record));
    size_t len = SIZE_MAX;
    const size_t invalid_counts[] = {0, SENUELO_V2_MAX_DECOYS + 1, SIZE_MAX};
    for (size_t i = 0; i < sizeof(invalid_counts) / sizeof(invalid_counts[0]); ++i) {
        assert(senuelo_v2_record_len(invalid_counts[i], &len) == SENUELO_V2_ERROR);
        assert(len == SIZE_MAX);
        senuelo_v2_fields invalid = {f.value, NULL, invalid_counts[i]};
        assert(senuelo_v2_seal(f.key, f.context, invalid, OUTPUT(code), OUTPUT(token),
                               OUTPUT(record)) == SENUELO_V2_ERROR);
        senuelo_v2_auto_fields automatic = {f.value, SENUELO_V2_PROFILE_EMAIL, invalid_counts[i]};
        assert(senuelo_v2_seal_auto(f.key, f.context, automatic, OUTPUT(code), OUTPUT(token),
                                    OUTPUT(record)) == SENUELO_V2_ERROR);
    }
    assert(senuelo_v2_record_len(1, NULL) == SENUELO_V2_ERROR);
    assert(senuelo_v2_record_len(1, &len) == SENUELO_V2_OK && len == 597);
    assert(senuelo_v2_record_len(fields.decoy_count, &len) == SENUELO_V2_OK);
    assert(len == sizeof(record));

    const senuelo_v2_fields missing = {f.value, NULL, 1};
    assert(senuelo_v2_seal(f.key, f.context, missing, OUTPUT(code), OUTPUT(token),
                           OUTPUT(record)) == SENUELO_V2_ERROR);
    const senuelo_v2_output short_record = {record, len - 1};
    assert(senuelo_v2_seal(f.key, f.context, fields, OUTPUT(code), OUTPUT(token),
                           short_record) == SENUELO_V2_ERROR);
    decoys[fields.decoy_count - 1] = (senuelo_v2_input){NULL, 1};
    assert(senuelo_v2_seal(f.key, f.context, fields, OUTPUT(code), OUTPUT(token),
                           OUTPUT(record)) == SENUELO_V2_ERROR);
    expect_untouched(code, sizeof(code));
    expect_untouched(token, sizeof(token));
    expect_untouched(record, sizeof(record));

    decoys[fields.decoy_count - 1] = f.value;
    assert(senuelo_v2_seal(f.key, f.context, fields, OUTPUT(code), OUTPUT(token),
                           OUTPUT(record)) == SENUELO_V2_OK);
    check_fixture((fixture){f.key, f.context, INPUT(code), INPUT(token), INPUT(record), f.value}, 2);
    uint8_t value[SENUELO_V2_MAX_VALUE_LEN];
    memset(value, SENTINEL, sizeof(value));
    len = SIZE_MAX;
    record[sizeof(record) - 1] ^= 1;
    assert(senuelo_v2_open(f.key, f.context, INPUT(code), INPUT(record), OUTPUT(value), &len) ==
           SENUELO_V2_ERROR);
    assert(senuelo_open_any(f.key, f.context, INPUT(code), INPUT(record), OUTPUT(value), &len) ==
           SENUELO_V2_ERROR);
    assert(len == SIZE_MAX);
    expect_untouched(value, sizeof(value));
}

static void check_v2_auto(fixture f) {
    uint8_t code[SENUELO_V2_CODE_LEN], token[SENUELO_V2_TOKEN_LEN];
    uint8_t record[SENUELO_V2_MAX_RECORD_LEN];
    memset(code, SENTINEL, sizeof(code));
    memset(token, SENTINEL, sizeof(token));
    memset(record, SENTINEL, sizeof(record));

    const senuelo_v2_auto_fields invalid[] = {
        {f.value, 0, 1}, {f.value, -1, 1}, {f.value, 4, 1},
        {{NULL, 1}, SENUELO_V2_PROFILE_EMAIL, 3}
    };
    for (size_t i = 0; i < sizeof(invalid) / sizeof(invalid[0]); ++i) {
        assert(senuelo_v2_seal_auto(f.key, f.context, invalid[i], OUTPUT(code), OUTPUT(token),
                                    OUTPUT(record)) == SENUELO_V2_ERROR);
    }
    const senuelo_v2_auto_fields fields = {f.value, SENUELO_V2_PROFILE_EMAIL, 255};
    for (size_t i = 0; i < 3; ++i) {
        senuelo_v2_output out[] = {OUTPUT(code), OUTPUT(token), OUTPUT(record)};
        out[i].capacity--;
        assert(senuelo_v2_seal_auto(f.key, f.context, fields, out[0], out[1], out[2]) ==
               SENUELO_V2_ERROR);
        out[i] = (senuelo_v2_output){NULL, SIZE_MAX};
        assert(senuelo_v2_seal_auto(f.key, f.context, fields, out[0], out[1], out[2]) ==
               SENUELO_V2_ERROR);
    }
    expect_untouched(code, sizeof(code));
    expect_untouched(token, sizeof(token));
    expect_untouched(record, sizeof(record));

    const uint8_t binary[] = {0, 0xff, 0};
    const senuelo_v2_auto_fields valid[] = {
        {INPUT(binary), SENUELO_V2_PROFILE_OPAQUE, 1},
        {{(const uint8_t *)"+12025550142", 12}, SENUELO_V2_PROFILE_PHONE, 3},
        fields
    };
    for (size_t i = 0; i < sizeof(valid) / sizeof(valid[0]); ++i) {
        size_t size;
        assert(senuelo_v2_record_len(valid[i].decoy_count, &size) == SENUELO_V2_OK);
        assert(senuelo_v2_seal_auto(f.key, f.context, valid[i], OUTPUT(code), OUTPUT(token),
                                    OUTPUT(record)) == SENUELO_V2_OK);
        assert(record[4] == valid[i].decoy_count);
        expect_untouched(record + size, sizeof(record) - size);
        check_fixture((fixture){f.key, f.context, INPUT(code), INPUT(token),
                                {record, size}, valid[i].value}, 2);
    }
}

int main(void) {
    const size_t count = sizeof(cases) / sizeof(cases[0]);
    for (size_t i = 0; i < count; ++i) {
        check_fixture(cases[i], 1);
        check_rejection(cases[i]);
        check_open_buffers(cases[i]);
    }
    check_inputs(cases[0].key);
    check_buffers(cases[0]);
    const size_t count_v2 = sizeof(cases_v2) / sizeof(cases_v2[0]);
    for (size_t i = 0; i < count_v2; ++i) {
        check_fixture(cases_v2[i], 2);
    }
    check_v2_buffers(cases[0]);
    check_v2_auto(cases[0]);
    printf("Señuelo C checks passed for %zu v1 and %zu v2 fixtures\n", count, count_v2);
    return 0;
}
