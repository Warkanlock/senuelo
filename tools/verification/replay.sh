#!/bin/sh
# Run inside the pinned Python 2 container only.
set -eu
cd /tmp
python --version
python -m pip --disable-pip-version-check --no-cache-dir install -q \
    --no-index --no-deps --no-compile -t /tmp/packages /wheels/*.whl
export PYTHONPATH=/tmp/packages

printf '"HELLO"\n' > input
status=0
python -B /program.py < input > out 2> err || status=$?
printf 'Program exit %s\n' "$status"
wc -c input out err
test "$status" = 0
test ! -s err

for label in "Seed generate by time" "Input the code to encode"; do
    grep -Fq "$label" out || { echo "Missing prompt label $label" >&2; exit 1; }
done
for label in "Claves senuelo" "Informacion Real" "Informacion Cifrada" "Palabra Codigo"; do
    if grep -Fq "$label" out; then
        echo "Unexpected result label $label" >&2
        exit 1
    fi
done
echo "Confirmed both startup labels and zero of four result headings."
