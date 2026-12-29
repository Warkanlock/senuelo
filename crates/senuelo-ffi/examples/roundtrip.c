#include "senuelo.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Use these helpers with arrays in this scope, never with pointers. */
#define INPUT(array) ((senuelo_v1_input){(array), sizeof(array)})
#define OUTPUT(array) ((senuelo_v1_output){(array), sizeof(array)})
#define TEXT(literal) ((senuelo_v1_input){(const uint8_t *)(literal), sizeof(literal) - 1})

static int invoice(senuelo_v1_input key) {
    const senuelo_v1_input context = TEXT("tenant/8/customer/42/email");
    const senuelo_v1_fields fields = {
        .value = TEXT("billing@example.org"),
        .decoys = {TEXT("orders@example.org"), TEXT("sales@example.org"),
                   TEXT("support@example.org")}
    };
    uint8_t code[SENUELO_V1_CODE_LEN], token[SENUELO_V1_TOKEN_LEN];
    uint8_t record[SENUELO_V1_RECORD_LEN];
    if (senuelo_v1_seal(key, context, fields, OUTPUT(code), OUTPUT(token),
                        OUTPUT(record)) != SENUELO_V1_OK) {
        return 1;
    }

    /* In a database, store the code and the (token, record) pair atomically.
       Here a single in-memory pair stands in for that lookup. */
    uint8_t index[SENUELO_V1_TOKEN_LEN];
    if (senuelo_v1_lookup(key, context, INPUT(code), OUTPUT(index)) != SENUELO_V1_OK ||
        memcmp(token, index, sizeof(token)) != 0) {
        return 1;
    }

    uint8_t value[SENUELO_V1_MAX_VALUE_LEN];
    size_t len;
    if (senuelo_v1_open(key, context, INPUT(code), INPUT(record), OUTPUT(value),
                        &len) != SENUELO_V1_OK) {
        return 1;
    }
    return len != fields.value.len || memcmp(value, fields.value.data, len) != 0;
}

static int locker(senuelo_v2_input key) {
    const senuelo_v2_input context = TEXT("warehouse/7/locker");
    const senuelo_v2_input decoys[] = {TEXT("B23"), TEXT("D19")};
    const senuelo_v2_fields fields = {
        .value = TEXT("C01"),
        .decoys = decoys,
        .decoy_count = sizeof(decoys) / sizeof(decoys[0])
    };
    size_t size, len;
    if (senuelo_v2_record_len(fields.decoy_count, &size) != SENUELO_V2_OK) return 1;
    uint8_t *record = malloc(size);
    if (record == NULL) return 1;

    uint8_t code[SENUELO_V2_CODE_LEN], token[SENUELO_V2_TOKEN_LEN];
    uint8_t index[SENUELO_V2_TOKEN_LEN], value[SENUELO_V2_MAX_VALUE_LEN];
    const senuelo_v2_output dest = {record, size};
    const senuelo_v2_input saved = {record, size};
    int ok = senuelo_v2_seal(key, context, fields, OUTPUT(code), OUTPUT(token), dest) ==
                 SENUELO_V2_OK &&
        senuelo_v2_lookup(key, context, INPUT(code), OUTPUT(index)) == SENUELO_V2_OK &&
        memcmp(token, index, sizeof(token)) == 0 &&
        senuelo_v2_open(key, context, INPUT(code), saved, OUTPUT(value), &len) ==
            SENUELO_V2_OK &&
        len == fields.value.len && memcmp(value, fields.value.data, len) == 0;
    free(record);
    return !ok;
}

int main(void) {
    uint8_t key[SENUELO_V1_KEY_LEN];
    if (senuelo_v1_generate_key(OUTPUT(key)) != SENUELO_V1_OK) {
        return 1;
    }
    const int status = invoice(INPUT(key)) || locker(INPUT(key));
    for (size_t i = 0; i < sizeof(key); ++i) {
        ((volatile uint8_t *)key)[i] = 0;
    }
    if (status == 0) {
        puts("Señuelo C round trip passed");
    }
    return status;
}
