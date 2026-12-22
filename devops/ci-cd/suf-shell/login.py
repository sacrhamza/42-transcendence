from orch import *
from User import *

# function to get creds for other sections in ci
def login(user: User | None = None,
          base_url: str = 'http://localhost:9200',
          log: bool = False) :
    if user is None:
        user = random_user()
    url: str = f'{base_url}/api/auth/login'
    request_base: Base = Base(data={'email': user.mail, 'password': user.password})
    request: RequestData = RequestData(url, request_base, method='post')
    expected: Expect = Expect(Base(headers = {'Content-Type': 'application/json; charset=utf-8'}), code=200, valid=True)
    res = Orchestrator().run(Test(request, expected))

    user.cookies = res.cookies

    if log:
        print(f'login successful for user "{user.username}"')
    return res,user
