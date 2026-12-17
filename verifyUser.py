from User import User, random_mail, random_user
from urllib.parse import urlparse,parse_qs
from orch import *
import re
import requests
from utils.check_json import check_json

def verify_email(user: User, search_url : str = 'http://localhost:8025/api/v1/search', base_url = 'http://localhost:9200') -> tuple[Response | None, User]:
    params = {
        "query": f"to:{user.mail}"
    }
    
    response = requests.get(search_url, params=params)
    response.raise_for_status()
    # print(response.json())
    # NOTE: check here if it is valid
    # print(response.json())
    id: str = response.json()['messages'][0]['ID']
    messages_url = f'http://localhost:8025/api/v1/message/{id}';
    response = requests.get(messages_url)
    response.raise_for_status()

    mail_text = response.json()['Text']
    # print(mail_text)

    url_token : str = ""
    for word in mail_text.split():
        if 'token' in word:
            url_token = word

    if url_token == "":
        raise RuntimeError("no url token in mail")

    query = urlparse(f'{url_token}').query
    # test query 
    
    params = parse_qs(query)
    
    pattern : str = r'[a-z0-9]{64}$'
    
    # NOTE: check if token is the only param
    # check if valud
    param = params.get("token", [None])[0]
    if param is None:
        raise RuntimeError("")
    # NOTE: check if it is valid
    # print(query)
    
    url = f'{base_url}/api/auth/verify-email'
    request_base = Base(data={'token': param})

    request = RequestData(request_base, url=url, method="post")
    expected = Expect(Base(headers = {'Content-Type': 'application/json; charset=utf-8'}),
                      code=201, valid=True)
    res : Response | None = Orchestrator.run(Test(request, expected))
    if not Response:
        raise RuntimeError("hey")
    skeleton = {'msg': str, 'userId': int}
    print(f'user "{user.username} verified successfuly"')
    # print(res.json())
    # if not check_json(res.json(), skeleton):
    #     raise RuntimeError("mismatch of keys or types")
    return res, user
    # request body: {'msg': 'User registered successfully', 'userId': '17'
# }
