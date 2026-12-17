from orch import *
from User import *


# this function create a user witout verifying it
# you can create random user easily by calling it
# create_user() or pass args
def create_user(user: User | None = None,
                code : int = 202,
                base_url = 'http://localhost:9200',
                route = 'api/auth/register') -> tuple[Response | None, User]:
    if user is None:
        user = random_user()
    required_keys = {"username", "email", "password"}

    url = f'{base_url}/{route}'
    # check if data has all keys, nothint else
    if required_keys != user.to_dict().keys():
        raise RuntimeError(f'required keys {required_keys}');
    request_base = Base(data=user.to_dict())
    request = RequestData(request_base, url=url, method="post")
    expected = Expect(Base(headers = {'Content-Type': 'application/json; charset=utf-8'}), code=code, valid=True)
    print(f'create user "{user.username}" password: {user.password}, mail: {user.mail}')
    return (Orchestrator().run(Test(request, expected)), user)
