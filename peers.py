from User import *
from orch import *
from UserCreate import *
from verifyUser import verify_email
from hey import *
import requests
import rstr
import time

# def search_for_user(user: User, name: str, baseurl: str = 'http://localhost:9200'):

def search_for_users(user: User, name: str, baseurl: str = 'http://localhost:9200'):
    url = f'{baseurl}/api/user/profile/search?username={name.lower()}'
    res = requests.get(url=url, cookies={'access_token': user.cookies['access_token']})
    return (res.json())
#
# def add_peer(user: User, id: int, baseurl: str = 'http://localhost:9200'):
#     url = f'{baseurl}/api/user/profile/search?username={name.lower()}'


res,user1 = create_and_verify_user()
user1 = login(user1)
# print(user1)


res,user2 = create_and_verify_user()
user2 = login(user2)


print(user1)
print('send request')
print(user2)

print(search_for_users(user1, user2.username)[0]['id'])
