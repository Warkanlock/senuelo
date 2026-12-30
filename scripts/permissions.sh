#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

target=${CARGO_TARGET_DIR:-target}
cargo build --quiet --locked -p senuelo-postgres --example permissions --target-dir "$target"

random_hex() {
    od -An -v -N32 -tx1 /dev/urandom | tr -d ' \n'
}

container=$(POSTGRES_PASSWORD=$(random_hex) docker run --rm -d \
    -e POSTGRES_PASSWORD -p 127.0.0.1::5432 \
    postgres:16-alpine@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93)
trap 'docker rm -f "$container" >/dev/null' EXIT

# The entrypoint's temporary setup server accepts only Unix socket connections.
for attempt in {1..60}; do
    if docker exec "$container" pg_isready -q -h 127.0.0.1 -U postgres; then
        break
    fi
    if [[ $attempt == 60 ]]; then
        echo "PostgreSQL did not start." >&2
        exit 1
    fi
    sleep 1
done

writer=$(random_hex)
reporter=$(random_hex)
messenger=$(random_hex)
docker exec -i "$container" psql -Xq -U postgres -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE writer LOGIN PASSWORD '$writer';
CREATE ROLE reporter LOGIN PASSWORD '$reporter';
CREATE ROLE messenger LOGIN PASSWORD '$messenger';
REVOKE ALL ON DATABASE postgres FROM PUBLIC;
GRANT CONNECT ON DATABASE postgres TO writer, reporter, messenger;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO writer, reporter, messenger;

CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    amount INTEGER NOT NULL,
    phone_ref BYTEA NOT NULL UNIQUE CHECK (octet_length(phone_ref) = 32)
);
CREATE TABLE field_values (
    id BYTEA PRIMARY KEY CHECK (octet_length(id) = 32),
    slot BYTEA NOT NULL CHECK (octet_length(slot) = 296)
);

GRANT INSERT ON orders, field_values TO writer;
GRANT SELECT (id, amount) ON orders TO reporter;
GRANT SELECT (id, phone_ref) ON orders TO messenger;
GRANT SELECT ON field_values TO messenger;
SQL

endpoint=$(docker port "$container" 5432/tcp)
run_role() {
    SENUELO_POSTGRES_URL="postgresql://$1:$2@$endpoint/postgres" "$target/debug/examples/permissions"
}

key=$(random_hex)
printf '%s' "$key" | run_role writer "$writer"
run_role reporter "$reporter" </dev/null
printf '%s' "$key" | run_role messenger "$messenger"
