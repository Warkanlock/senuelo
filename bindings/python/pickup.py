import sys

from senuelo import Senuelo

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 pickup.py PATH_TO_LIBRARY")

    client = Senuelo(sys.argv[1])
    key = client.generate_key()
    field = b"tenant/7/order/84/pickup-phone"
    decoys = [b"+12025550173", b"+12025550126", b"+12025550191"]
    sealed = client.seal_v2(key, field, b"+12025550142", decoys)

    value = client.open_v2(key, field, sealed.code, sealed.record)
    print(value.decode("utf-8"))
