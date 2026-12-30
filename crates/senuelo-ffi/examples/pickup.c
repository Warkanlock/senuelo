#include "senuelo.h"
#include <stdio.h>
#include <stdlib.h>

/* Use arrays and string literals here, never pointers. */
#define IN(a) ((senuelo_v2_input){(a), sizeof(a)})
#define OUT(a) ((senuelo_v2_output){(a), sizeof(a)})
#define TEXT(s) ((senuelo_v2_input){(const uint8_t *)(s), sizeof(s) - 1})

static void clear(volatile uint8_t *data, size_t len) {
    for (size_t i = 0; i < len; ++i) data[i] = 0;
}

int main(void) {
    const senuelo_v2_input field = TEXT("tenant/7/order/84/pickup-phone");
    const senuelo_v2_input decoys[] = {
        TEXT("+12025550173"), TEXT("+12025550126"), TEXT("+12025550191")
    };
    const senuelo_v2_fields inputs = {
        .value = TEXT("+12025550142"),
        .decoys = decoys,
        .decoy_count = sizeof(decoys) / sizeof(decoys[0])
    };
    uint8_t key[SENUELO_V2_KEY_LEN], code[SENUELO_V2_CODE_LEN];
    uint8_t token[SENUELO_V2_TOKEN_LEN];
    uint8_t value[SENUELO_V2_MAX_VALUE_LEN];
    size_t size, len;
    if (senuelo_v2_record_len(inputs.decoy_count, &size) != SENUELO_V2_OK) return 1;
    uint8_t *record = malloc(size);
    if (record == NULL) return 1;
    const senuelo_v2_output dest = {record, size};
    const senuelo_v2_input saved = {record, size};

    int ok = senuelo_v1_generate_key(OUT(key)) == SENUELO_V2_OK &&
        senuelo_v2_seal(IN(key), field, inputs, OUT(code), OUT(token),
                        dest) == SENUELO_V2_OK &&
        senuelo_v2_open(IN(key), field, IN(code), saved,
                        OUT(value), &len) == SENUELO_V2_OK;
    free(record);
    clear(key, sizeof(key));
    if (ok) ok = fwrite(value, 1, len, stdout) == len && putchar('\n') != EOF;
    clear(value, sizeof(value));
    return ok ? 0 : 1;
}
