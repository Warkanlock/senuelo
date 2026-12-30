#!/bin/sh
# Local rehearsal with synthetic keys. The three custodians share a machine here.
set -eu
umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
scope=north/epoch/7
for key in master a b c; do
    senuelo keygen "$key"
done
printf 'D5' > decoy
printf 'B3' | senuelo seal-v2 master booking/42/seat field decoy

senuelo backup master "$scope" 3 set a b c
cp set/manifest pinned
rm master a set/holder-1

senuelo release b "$scope" pinned 2 set/holder-2 two
senuelo release c "$scope" pinned 3 set/holder-3 three
senuelo restore "$scope" pinned two three restored
senuelo open restored booking/42/seat field
