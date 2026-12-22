from requests import Response, delete
import rstr
from User import User
from orch import Orchestrator,Base,RequestData,RequestsCookieJar,Expect,Test
from utils.print_valid import print_valid
import base64
from client import client
from Community import Community,create_community


def test():
    cls = client().create_logged_in_user()
    cm = Community()
    create_community(cls, cm)

test()
