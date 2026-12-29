#include "senuelo.h"
#include <stdio.h>

/* Use arrays and string literals here, never pointers. */
#define IN(a) ((senuelo_v1_input){(a), sizeof(a)})
#define OUT(a) ((senuelo_v1_output){(a), sizeof(a)})
#define TEXT(s) ((senuelo_v1_input){(const uint8_t *)(s), sizeof(s) - 1})

static void clear(volatile uint8_t *data, size_t len) {
    for (size_t i = 0; i < len; ++i) data[i] = 0;
}

int main(void) {
    const senuelo_v1_input field = TEXT("tenant/7/order/84/pickup-phone");
    const senuelo_v1_fields inputs = {
        .value = TEXT("+12025550142"),
        .decoys = {TEXT("+12025550173"), TEXT("+12025550126"), TEXT("+12025550191")}
    };
    uint8_t key[SENUELO_V1_KEY_LEN], code[SENUELO_V1_CODE_LEN];
    uint8_t token[SENUELO_V1_TOKEN_LEN], record[SENUELO_V1_RECORD_LEN];
    uint8_t value[SENUELO_V1_MAX_VALUE_LEN];
    size_t len;

    int ok = senuelo_v1_generate_key(OUT(key)) == SENUELO_V1_OK &&
        senuelo_v1_seal(IN(key), field, inputs, OUT(code), OUT(token),
                        OUT(record)) == SENUELO_V1_OK &&
        senuelo_v1_open(IN(key), field, IN(code), IN(record),
                        OUT(value), &len) == SENUELO_V1_OK;
    clear(key, sizeof(key));
    if (ok) ok = fwrite(value, 1, len, stdout) == len && putchar('\n') != EOF;
    clear(value, sizeof(value));
    return ok ? 0 : 1;
}
