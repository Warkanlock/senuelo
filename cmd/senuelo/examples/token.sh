#!/bin/sh
(
    set -eu
    work=$(mktemp -d /tmp/senuelo.XXXXXXXX)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    field=demo/deploy/token
    printf demo_9583 > one
    printf demo_2751 > two
    printf demo_6308 > three

    senuelo keygen key
    printf demo_8142 | senuelo seal key "$field" record one two three
    senuelo open key "$field" record
    printf '\n'
)
