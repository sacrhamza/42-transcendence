from requests import Response, delete
import rstr
from User import User
from orch import Orchestrator,Base,RequestData,RequestsCookieJar,Expect,Test
from utils.print_valid import print_valid
import base64

class Community:
    def __init__(self, name=None, description=None,
                 image=None, id: int = -1,
                 owner_id: int | None = None):
        self.name = name if name is not None else rstr.xeger(r'[a-zA-Z0-9]{10}')
        self.description = description if description is not None else rstr.xeger(r'[a-zA-Z0-9]{10}')
        self.image = image if image is not None else './dump.png'
        self.id = id
        self.owner_id = owner_id
        print(self.image)
        with open(self.image, 'rb') as f:
            self.image = 'data:image/png;base64,' + base64.b64encode(f.read()).decode('utf-8')

    def __str__(self):
        return (f"""
                name: {self.name}
                description: {self.description}
                image: {self.image}
                id: {self.id}
                owner_id: {self.owner_id}
                """)

    def mand(self):
            return {
                'name': self.name,
                'description': self.description,
                'image': self.image
                }



def create_community(user : User, community : Community, base_url = 'http://localhost:8080',
                     code:int | None = 201,
                     request: RequestData | None = None,
                     expect: Expect | None = None,
                     desc: str|None = None) -> tuple[Community,Response]:

    url = f'{base_url}/api/communities'

    if request is None:
        request_base: Base = Base(data=community.mand())
        request = RequestData(url, base=request_base,method='post',
                        cookies={'access_token': user.cookies['access_token']})
    if expect is None:
        if code is None:
            raise RuntimeError("code is none in create_community")
        expect = Expect(code=code)
    res: Response = Orchestrator.run(Test(request, expect))
    if expect.code == 201:
        community.id = res.json()['id']
        community.owner_id = res.json()['owner']['id']
        if community.owner_id != user.id:
            raise RuntimeError("response owner id is defferent from the id of the user who created it")
    if desc is not None:
        print_valid(f'{desc} {url}')
    return (community, res)
   

# def patch_community(
#     user: User,
#     community: Community,
#     data: dict,
#     base_url: str = 'http://localhost:8080',
#     code: int | None = 200,
#     request: RequestData | None = None,
#     expect: Expect | None = None,
#     desc: str | None = None,
# ) -> tuple[Community, Response]:
#
#     url = f'{base_url}/api/communities/{community.id}'
#
#     if request is None:
#         request_base: Base = Base(data=data)
#         request = RequestData(
#             url,
#             base=request_base,
#             method='patch',
#             cookies={'access_token': user.cookies['access_token']}
#         )
#
#     if expect is None:
#         if code is None:
#             raise RuntimeError("code is none in patch_community")
#         expect = Expect(code=code)
#
#     res: Response = Orchestrator.run(Test(request, expect))
#
#     if expect.code == 200:
#         result = res.json()
#         community.name = result['name']
#         community.description = result['description']
#         community.image = result['image']
#
#     if desc is not None:
#         print_valid(f'{desc} {url}')
#
#     return community, res
#
# def delete_community(
#     user: User,
#     community: Community,
#     base_url: str = 'http://localhost:8080',
#     code: int | None = 204,
#     request: RequestData | None = None,
#     expect: Expect | None = None,
#     desc: str | None = None,
# ) -> Response:
#
#     url = f'{base_url}/api/communities/{community.id}'
#
#     if request is None:
#         request = RequestData(
#             url,
#             method='delete',
#             cookies={'access_token': user.cookies.get('access_token') or ''}
#         )
#
#     if expect is None:
#         if code is None:
#             raise RuntimeError("code is none in delete_communitie")
#         expect = Expect(code=code)
#
#     res: Response = Orchestrator.run(Test(request, expect))
#
#     if desc is not None:
#         print_valid(f'{desc} {url}')
#
#     return res
