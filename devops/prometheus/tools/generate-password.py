#!/usr/bin/env python3

import bcrypt
import sys


try:
    with open('./secrets/prometheus/prometheus_password', 'r') as f:
     password = f.read()
except BaseException as e:
    sys.exit(22)

hashed_password = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt())

print(hashed_password.decode())
