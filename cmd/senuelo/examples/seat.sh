#!/bin/sh
(
    set -eu
    work=$(mktemp -d "${TMPDIR:-/tmp}/seat.XXXXXXXX")
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    printf C4 > one
    printf A2 > two
    printf D5 > three
    senuelo keygen key
    printf B3 | senuelo seal key booking/42/seat field one two three
    senuelo open key booking/42/seat field
)
