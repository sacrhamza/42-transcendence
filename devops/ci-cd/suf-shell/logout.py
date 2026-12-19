from orch import *

def logout(user, base_url = 'http://localhost:9200'):
    url = f'{base_url}/api/auth/logout'

    request_base: Base = Base()
    request: RequestData = RequestData(request_base, url=url, method='post',
                        cookies={'access_token': user.cookies['access_token']})

    expect_base: Base = Base(
            data = {
                    "message":"Logout successful"
                },
            headers = {
                    'Content-Type': 'application/json; charset=utf-8'
                }
        )
    expected: Expect = Expect(expect_base, code=200, valid=True)
    res = Orchestrator.run(Test(request_data=request, expect=expected))
    print(f'user "{user.username}" logout successful')
    return (res)

