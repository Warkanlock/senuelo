#ifndef SENUELO_V1_H
#define SENUELO_V1_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define SENUELO_V1_OK 0
#define SENUELO_V1_ERROR 1
#define SENUELO_V1_KEY_LEN 32
#define SENUELO_V1_CODE_LEN 32
#define SENUELO_V1_TOKEN_LEN 32
#define SENUELO_V1_RECORD_LEN 1188
#define SENUELO_V1_MAX_VALUE_LEN 253
#define SENUELO_V1_MAX_CONTEXT_LEN 65535

/*
 * All sizes count bytes. No input or output uses a string terminator.
 * The caller owns every buffer. No function retains a pointer after return.
 *
 * Empty fields may use {NULL, 0}. Other null pointers return an error.
 * For the entire call, non-null inputs must be readable and unchanged.
 * Non-null outputs must be writable for their stated capacities.
 * Each buffer must lie within one allocation. Output
 * regions, including the aligned size_t result, must be disjoint from
 * each other and all inputs. The library cannot verify pointer validity.
 *
 * Success returns SENUELO_V1_OK. Any error returns SENUELO_V1_ERROR and
 * leaves every output byte and result length unchanged. Only read results
 * after success. Clear sensitive caller-owned buffers after use.
 */
typedef struct {
    const uint8_t *data;
    size_t len;
} senuelo_v1_input;

typedef struct {
    uint8_t *data;
    size_t capacity;
} senuelo_v1_output;

typedef struct {
    senuelo_v1_input value;
    senuelo_v1_input decoys[3];
} senuelo_v1_fields;

/* Write a fresh 32-byte master key. Keep it outside the database. */
int senuelo_v1_generate_key(senuelo_v1_output key);

/*
 * Supply a 32-byte key and 1 to 65535 bytes of application context.
 * Each field holds 0 to 253 bytes. The application supplies all decoys.
 * On success store the 32-byte code and the (32-byte token, 1188-byte
 * record) pair in one transaction. Reject conflicts.
 */
int senuelo_v1_seal(senuelo_v1_input key, senuelo_v1_input context,
                    senuelo_v1_fields fields, senuelo_v1_output code,
                    senuelo_v1_output token, senuelo_v1_output record);

/* With the same key and context, map a 32-byte code to its 32-byte token. */
int senuelo_v1_lookup(senuelo_v1_input key, senuelo_v1_input context,
                      senuelo_v1_input code, senuelo_v1_output token);

/*
 * Supply the same key, context, 32-byte code and complete 1188-byte record.
 * Always provide at least 253 writable bytes and a non-null value_len.
 * On success only the first *value_len bytes are written, possibly zero.
 */
int senuelo_v1_open(senuelo_v1_input key, senuelo_v1_input context,
                    senuelo_v1_input code, senuelo_v1_input record,
                    senuelo_v1_output value, size_t *value_len);

/*
 * Configurable decoys. Both formats use senuelo_v1_generate_key, the same
 * buffer and status contracts, and identical field and context limits.
 */
#define SENUELO_V2_OK SENUELO_V1_OK
#define SENUELO_V2_ERROR SENUELO_V1_ERROR
#define SENUELO_V2_KEY_LEN SENUELO_V1_KEY_LEN
#define SENUELO_V2_CODE_LEN SENUELO_V1_CODE_LEN
#define SENUELO_V2_TOKEN_LEN SENUELO_V1_TOKEN_LEN
#define SENUELO_V2_MAX_VALUE_LEN SENUELO_V1_MAX_VALUE_LEN
#define SENUELO_V2_MAX_CONTEXT_LEN SENUELO_V1_MAX_CONTEXT_LEN
#define SENUELO_V2_MAX_DECOYS 255
#define SENUELO_V2_MAX_RECORD_LEN 75781

typedef senuelo_v1_input senuelo_v2_input;
typedef senuelo_v1_output senuelo_v2_output;

typedef struct {
    senuelo_v2_input value;
    const senuelo_v2_input *decoys;
    size_t decoy_count;
} senuelo_v2_fields;

#define SENUELO_V2_PROFILE_OPAQUE 1
#define SENUELO_V2_PROFILE_EMAIL 2
#define SENUELO_V2_PROFILE_PHONE 3

typedef struct {
    senuelo_v2_input value;
    int profile;
    size_t decoy_count;
} senuelo_v2_auto_fields;

/* For 1 through 255 decoys, write the exact record size to an aligned size_t. */
int senuelo_v2_record_len(size_t decoy_count, size_t *len);

/*
 * Supply a readable, aligned array of decoy_count descriptors. Keep the
 * array and bytes unchanged until return. Provide room for at least the
 * calculated record length. Store exactly that many bytes on success.
 */
int senuelo_v2_seal(senuelo_v2_input key, senuelo_v2_input context,
                    senuelo_v2_fields fields, senuelo_v2_output code,
                    senuelo_v2_output token, senuelo_v2_output record);

/*
 * Supply only the real value and choose a SENUELO_V2_PROFILE_* constant
 * and 1 through 255 decoys. The caller checks the profile against the
 * field rules. Allocation, storage and reads are the same as for v2_seal.
 */
int senuelo_v2_seal_auto(senuelo_v2_input key, senuelo_v2_input context,
                         senuelo_v2_auto_fields fields, senuelo_v2_output code,
                         senuelo_v2_output token, senuelo_v2_output record);

/* Use the application's trusted version to choose the lookup function. */
int senuelo_v2_lookup(senuelo_v2_input key, senuelo_v2_input context,
                      senuelo_v2_input code, senuelo_v2_output token);

/* Supply the complete configurable record, at least 253 output bytes and a length. */
int senuelo_v2_open(senuelo_v2_input key, senuelo_v2_input context,
                    senuelo_v2_input code, senuelo_v2_input record,
                    senuelo_v2_output value, size_t *value_len);

/* As above, but dispatch an already fetched record of either format by prefix. */
int senuelo_open_any(senuelo_v1_input key, senuelo_v1_input context,
                     senuelo_v1_input code, senuelo_v1_input record,
                     senuelo_v1_output value, size_t *value_len);

#ifdef __cplusplus
}
#endif

#endif
