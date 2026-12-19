from register_and_verify_user import *
from login import *
import sys
from client import client

BASE_URL='http://localhost:8080'
# def search_for_user(user: User, name: str, baseurl: str = 'http://localhost:9200'):

def search_for_users(user1: User, user2: User | str, baseurl: str = 'http://localhost:9200'):
    if isinstance(user2, str):
        url = f'{baseurl}/api/user/profile/search?username={user2}'
    else:
        url = f'{baseurl}/api/user/profile/search?username={user2.username}'
    res = requests.get(url=url, cookies={'access_token': user1.cookies['access_token']})
    return res
    #user2.id = res.json()[0]['id']
    #return (user2)

def add_peer(user1: User, user2: User, baseurl: str = 'http://localhost:8080', code: int = 201, data: dict[str, Any] | str = ""):
    url = f'{baseurl}/api/friends/requests'

    request_base: Base = Base(
            data = {
                    "recipient_id": user2.id
                }
            )
    request: RequestData = RequestData(request_base, url=url, method='post',
                        cookies={'access_token': user1.cookies['access_token']})

    expect_base: Base = Base(
            data = data,
            headers = {
                    'Content-Type': 'application/json'
                }
        )
    expected: Expect = Expect(expect_base, code=code, valid=True)
    res = Orchestrator.run(Test(request_data=request, expect=expected))
    return (res)
    print(res)


# BASE_URL = 'http://localhost:8080'
#
#
def get_incoming(user: client, baseurl: str = BASE_URL,
                 code: int = 200, data: dict[str, Any] | str = ""):
    url = f'{baseurl}/api/friends/requests/incoming'
    request = RequestData(Base(), url=url, method='get',
                          cookies={'access_token': user.cookies['access_token']})
    expected = Expect(Base(data=data), code=code, valid=True)
    return Orchestrator.run(Test(request_data=request, expect=expected))


def get_outgoing(user: client, baseurl: str = BASE_URL,
                 code: int = 200, data: dict[str, Any] | str = ""):
    url = f'{baseurl}/api/friends/requests/outgoing'
    request = RequestData(Base(), url=url, method='get',
                          cookies={'access_token': user.cookies['access_token']})
    expected = Expect(Base(data=data), code=code, valid=True)
    return Orchestrator.run(Test(request_data=request, expect=expected))


def accept_peer(user: client, sender: client, baseurl: str = BASE_URL,
                 code: int = 201, data: dict[str, Any] | str = ""):
     url = f'{baseurl}/api/friends/requests/{sender.id}/accept'
     request = RequestData(Base(), url=url, method='post',
                           cookies={'access_token': user.cookies['access_token']})
     expected = Expect(Base(data=data), code=code, valid=True)
     return Orchestrator.run(Test(request_data=request, expect=expected))
#
#
# def delete_peer_request(user: client, other: client, baseurl: str = BASE_URL,
#                         code: int = 204, data: dict[str, Any] | str = ""):
#     """cancels an outgoing request or declines an incoming one"""
#     url = f'{baseurl}/api/friends/requests/{other.id}'
#     request = RequestData(Base(), url=url, method='delete',
#                           cookies={'access_token': user.cookies['access_token']})
#     expected = Expect(Base(data=data), code=code, valid=True)
#     return Orchestrator.run(Test(request_data=request, expect=expected))
#
#
# def ids(res) -> list[int]:
#     """user_ids in a requests list response (sent_at changes, so compare ids only)"""
#     return sorted(r['user_id'] for r in res.json())
#

