import sys

from senuelo import Senuelo

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 demo_token.py PATH_TO_LIBRARY")

    client = Senuelo(sys.argv[1])
    key = client.generate_key()
    field = b"demo/deploy/token"
    decoys = [b"demo_9583", b"demo_2751", b"demo_6308"]
    sealed = client.seal(key, field, b"demo_8142", decoys)

    value = client.open(key, field, sealed.code, sealed.record)
    print(value.decode("utf-8"))
