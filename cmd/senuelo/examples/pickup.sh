#!/bin/sh
(
    set -eu
    work=$(mktemp -d /tmp/senuelo.XXXXXXXX)
    trap 'rm -rf "$work"' EXIT
    cd "$work"
    field=tenant/7/order/84/pickup-phone
    printf '%s' +12025550173 > one
    printf '%s' +12025550126 > two
    printf '%s' +12025550191 > three

    senuelo keygen key
    printf '%s' +12025550142 | senuelo seal-v2 key "$field" record one two three
    senuelo open key "$field" record
    printf '\n'
)
