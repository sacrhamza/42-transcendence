import rstr
from requests import Response, cookies
from User import User
from orch import Orchestrator, Base, RequestData, Expect, Test
from utils.print_valid import print_valid
from typing import Any

class Post:
    def __init__(
        self,
        title: str | None = None,
        body: str | None = None,
        id: int = -1,
        edited: bool = False,
    ):
        self.title = title if title is not None else rstr.xeger(r'[a-zA-Z0-9]{10}')
        self.body = body if body is not None else rstr.xeger(r'[a-zA-Z0-9]{10}')
        self.id = id
        self.edited = edited

    def __str__(self):
        return f"""
                title: {self.title}
                body: {self.body}
                id: {self.id}
                edited: {self.edited}
                """

    def mand(self):
        return {
            'title': self.title,
            'body': self.body,
        }


def create_post(
    user: User,
    community_id: int,
    post: Post|None = None,
    base_url: str = 'http://localhost:8080',
    code: int | None = 201,
    request: RequestData | None = None,
    expect: Expect | None = None,
    desc: str | None = None,
) -> tuple[Post, Response]:

    url = f'{base_url}/api/communities/{community_id}/posts'

    if post is None:
        post=Post()
    if request is None:
        request = RequestData(
            url,
            base=Base(data=post.mand()),
            method='post',
            cookies={'access_token': user.cookies.get('access_token') or ''}
        )

    if expect is None:
        if code is None:
            raise RuntimeError("code is none in create_post")
        expect = Expect(code=code)

    res: Response = Orchestrator.run(Test(request, expect))

    if expect.code == 201:
        result = res.json()
        post.id = result['id']
        post.title = result['title']
        post.body = result['body']
        post.edited = result['edited']

    if desc is not None:
        print_valid(f'{desc} {url}')

    return post, res


def get_posts(
    user: User,
    community_id: int,
    base_url: str = 'http://localhost:8080',
    skip: int = 0,
    limit: int = 20,
    search: str | None = None,
    code: int | None = 200,
    request: RequestData | None = None,
    expect: Expect | None = None,
    desc: str | None = None,
) -> Response:

    url = f'{base_url}/api/communities/{community_id}/posts'

    if request is None:
        params : dict[str, Any]= {'skip': skip, 'limit': limit}
        if search is not None:
            params['search'] = search

        request = RequestData(
            url,
            method='get',
            params=params,
            cookies={'access_token': user.cookies['access_token']}
        )

    if expect is None:
        if code is None:
            raise RuntimeError("code is none in get_posts")
        expect = Expect(code=code)

    res: Response = Orchestrator.run(Test(request, expect))

    if desc is not None:
        print_valid(f'{desc} {url}')

    return res


def get_post(
    user:  User,
    post_id: int,
    base_url: str = 'http://localhost:8080',
    code: int | None = 200,
    request: RequestData | None = None,
    expect: Expect | None = None,
    desc: str | None = None,
) -> Response:

    url = f'{base_url}/api/posts/{post_id}'

    if request is None:
        request = RequestData(url, method='get', cookies={'access_token': user.cookies['access_token']})

    if expect is None:
        if code is None:
            raise RuntimeError("code is none in get_post")
        expect = Expect(code=code)

    res: Response = Orchestrator.run(Test(request, expect))

    if desc is not None:
        print_valid(f'{desc} {url}')

    return res


def patch_post(
    user: User,
    post: Post,
    data: dict,
    base_url: str = 'http://localhost:8080',
    code: int | None = 200,
    request: RequestData | None = None,
    expect: Expect | None = None,
    desc: str | None = None,
) -> tuple[Post, Response]:

    url = f'{base_url}/api/posts/{post.id}'

    if request is None:
        request = RequestData(
            url,
            base=Base(data=data),
            method='patch',
            cookies={'access_token': user.cookies.get('access_token') or ''}
        )

    if expect is None:
        if code is None:
            raise RuntimeError("code is none in patch_post")
        expect = Expect(code=code)

    res: Response = Orchestrator.run(Test(request, expect))

    if expect.code == 200:
        result = res.json()
        post.title = result['title']
        post.body = result['body']
        post.edited = result['edited']

    if desc is not None:
        print_valid(f'{desc} {url}')

    return post, res


def delete_post(
    user: User,
    post: Post,
    base_url: str = 'http://localhost:8080',
    code: int | None = 204,
    request: RequestData | None = None,
    expect: Expect | None = None,
    desc: str | None = None,
) -> Response:

    url = f'{base_url}/api/posts/{post.id}'

    if request is None:
        request = RequestData(
            url,
            method='delete',
            cookies={'access_token': user.cookies.get('access_token') or ''}
        )

    if expect is None:
        if code is None:
            raise RuntimeError("code is none in delete_post")
        expect = Expect(code=code)

    res: Response = Orchestrator.run(Test(request, expect))

    if desc is not None:
        print_valid(f'{desc} {url}')

    return res

