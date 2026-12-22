from orch import *
from User import *
from typing import Any


# this function create a user witout verifying it
# you can create random user easily by calling it
# create_user() or pass args
def register(user: User | None = None,
                code : int = 202,
                base_url = 'http://localhost:9200',
                route = 'api/auth/register') -> tuple[Response | None, User]:
    if user is None:
        user = random_user()

    url = f'{base_url}/{route}'

    request_base: Base = Base(data={'email': user.mail, 'password': user.password, 'username': user.username})
    request: RequestData = RequestData(base=request_base, url=url, method='post')

    expect_base: Base = Base(
            data = {
                    'message': 'check your email'
                },
            headers = {
                    'Content-Type': 'application/json; charset=utf-8'
                }
        )
    expected: Expect = Expect(expect_base, code=code, valid=True)
    res = Orchestrator.run(Test(request_data=request, expect=expected))

    return (res, user)
