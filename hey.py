import requests
import re
import re
from User import *
from orch import *
from UserCreate import *
from verifyUser import verify_email
import requests
import rstr
import time


def create_and_verify_user(user: User | None = None, base_url: str = 'http://localhost:9200'):
    if user is None:
        user = random_user()
    create_user(user, 202, base_url=base_url)
    # return (User(user.u ername, user.mail, user.password, id=))
    return (verify_email(user))


# function to get creds for other sections in ci
def login(user: User | None = None, base_url: str = 'http://localhost:9200') -> User:
    if user is None:
        user = random_user()
    url: str = f'{base_url}/api/auth/login'
    request_base: Base = Base(data={'email': user.mail, 'password': user.password})
    request: RequestData = RequestData(request_base, url=url, method='post')
    expected: Expect = Expect(Base(headers = {'Content-Type': 'application/json; charset=utf-8'}), code=200, valid=True)
    res = Orchestrator().run(Test(request, expected))

    user.cookies = res.cookies
    print(user.cookies['access_token'])

    print(f'login successful for user "{user.username}"')
    return user

