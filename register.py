from base import *
from orch import *
from UserCreate import *
import requests
import rstr



def test_valid_data():
    user1 = random_user()

def create_random_user(user: User, url: str):
    body = user.to_dict()
    print(body)
    result = requests.post(base_url=url, json=body);
    return (result)
  
def test_register(url):
    # valid user
    res = create_random_user(random_user(), url)
    expected = {
            'message': 'check your email'
            }
    if expected != res.json():
        print('hello')
    # if res != ""

url = 'http://localhost:9200/api/auth/register'
# test_register(url)
#
# # normal user
# request_base = Base(data=random_user().to_dict());
# request = RequestData(request_base, base_url=url, method="post")
# expected = Expect(Base(headers = {'Content-Type': 'application/json; charset=utf-8'},
#                        data={'message': 'check your mail'}), code=202, valid=True)
#
#
# test = Test(request, expected);
# orch = Orchestrator.run(test)
 
 # create normal user
create_user(user=random_user(), code=202, base_url=url)

# no password
create_user(user=User(username='', mail=''), code=400, base_url=url)

# no username
create_user(user=User(username=''), code=400, base_url=url)

# all empthy
create_user(user=User(username='', mail='', password=''), code=400, base_url=url)


# here test patterns

create_user(random_user(), 200, url)

# Username special characters
for i in range(20):
    create_user(User(username=rstr.xeger(r'[a-zA-Z0-9!@#$%^&*()_+\-=\[\]{};\':"\\|,.<>/?`~]{10}')), 400, url)

# Password contains username
for i in range(20):
    name = random_username()
    create_user(User(password=rf'[A-Z]{name}[A-Z]'), 400, url)
    create_user(User(password=rf'[A-Z]{name}'), 200, url)

# Invalid email
create_user(User(mail="not-an-email"), 400, url)
# create_user(User(mail="[A-Z]"), 400, url)

for i in range(20):
    create_user(User(mail=r"[A-Za-z-a9]{10}@"), 400, url)
    create_user(User(mail=r"[A-Za-za-9]{10}"), 400, url)
