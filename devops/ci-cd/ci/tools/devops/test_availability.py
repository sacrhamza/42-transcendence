from orch import *
from pathlib import Path
import os
import sys
from typing import Any
from requests.auth import HTTPBasicAuth
from redis import Redis


# func that return a value from env or a file
# it reads /run/secrets/{service}_user/_password and return text inside it
# or it returns service_USER/_PASSWORD value
def get_cred(service_name: str, cred_type: str) -> str:
        env = f'{service_name.upper()}_{cred_type.upper()}'
        val = os.getenv(env)
        if val is not None:
            return (val)
        file = f'/run/secrets/{service_name}_{cred_type}'
        return (Path(file).read_text())


def load_service_infos(services: list[str]) -> dict[str, Any]:
    res: dict[str, Any] = dict()
    for service in services:
       user = get_cred(service, 'user');
       password = get_cred(service, 'password');

       port: str = os.environ[f'{service.upper()}_PORT']
       res[service] = {
                 'base_url': f'http://{service}:{port}',
                 'auth': HTTPBasicAuth(user, password)
           }
           
    return (res)
        
def print_valid(string: str) -> None:
    GREEN = "\033[92m"
    RESET = "\033[0m"
    print(f"{GREEN}➜ {string}{RESET}  ✅")

def test_service(basic_auth: dict[str, str], expect: Expect, url: str) -> None:
    user = basic_auth['user'];
    passwd = basic_auth['password'];

    request: RequestData = RequestData(url=url,
                        basic_auth=HTTPBasicAuth(user, passwd))
    test = Test(request, expect)
    res = Orchestrator().run(Test(request, expect))


services = [
'prometheus',
'grafana',
'nginx_exporter',
'redis_exporter',
'postgres_exporter',
'node_exporter',
'elastic'
]

res = load_service_infos(services)



def create_request_data(service: dict,
        use_service_url: bool = True,
        route: str | None = None,
        url: str | None = None,
        params: dict[str, str] = {}) -> RequestData:
    if 'base_url' not in service:
        raise RuntimeError('base url not found')
    if url is None:
        url = service['base_url']
    if use_service_url:
        if route:
            url += f'/{route}'
    
    return RequestData(
            url=url, basic_auth=service['auth'],
            params=params
            )
    


list_of_tests = [
Test(
    create_request_data(res['prometheus'], route='-/healthy'),
    Expect(Base (headers={'Content-Type': 'text/plain; charset=utf-8'},
            data = 'Prometheus Server is Healthy.\n')),
    name='prometheus up and healthy/accessable'
    ),
Test(
    create_request_data(res['grafana'], route='api/health'),
    Expect(Base (headers={'Content-Type': 'application/json; charset=UTF-8'},
                data = ['database', 'version', 'commit'])),
    name='grafana up and healthy/accessable'
    ),

Test(create_request_data(res['nginx_exporter'], route='metrics'),
     name='nginx_exporter up and healthy/accessable'),
Test(create_request_data(res['redis_exporter'], route='metrics'),
     name='redis_exporter up and healthy/accessable'),
Test(create_request_data(res['postgres_exporter'], route='metrics'),
     name='postgres_exporter up and healthy/accessable'),
Test(create_request_data(res['elastic'], route='_cluster/health'),
     name='elastic up and healthy/accessable')
]

# test promethus can access exorters
# because i did add tests for health check for those exporters
for exporter in ['prometheus', 'nginx_exporter', 'redis_exporter', 'postgres_exporter', 'node_exporter']:
    list_of_tests.append(
Test(create_request_data(res['prometheus'], route='api/v1/query', params={'query': f'up{{job="{exporter}"}}'}),
    name=f'{exporter} is accessable from prometheus using creds [creds are valid]'))


for test in list_of_tests:
    try:
        Orchestrator.run(test)
        print_valid(f'{test.name}')

    except Exception as e:
        print(f'service: {test.name} they said {e} ❌', file=sys.stderr)
        sys.exit(22)


try:
    passwd = Path('/run/secrets/redis_password').read_text()
    r = Redis(
    host="redis",
    port=int(os.environ['REDIS_PORT']),
    password=passwd,
    socket_connect_timeout=1
    )
    r.ping() 
    print_valid('redis is alive and connected')
except Exception as e:
    sys.exit(22)


def create_service_test(selectors):
    return [Test(create_request_data(res['prometheus'], route='api/v1/query',
    params={'query': f'{selectors[service]}_up{{job="{service}"}}'}), Expect(),
     name=f'test availibility/connectivity of {service.removesuffix("_exporter")}  to {service}')
    for service in ['nginx_exporter', 'redis_exporter', 'postgres_exporter']]

service_tests = create_service_test({
    'nginx_exporter': 'nginx',
    'postgres_exporter': 'pg',
    'redis_exporter': 'redis',
    })

for test in service_tests:
    try:
        # print(test.request_data.params)
        res = Orchestrator.run(test).json()
        assert 1 == int(res['data']['result'][0]['value'][1])
        print_valid(f'{test.name}')
    except Exception as e:
        print(f'service: {test.name} they said {e} ❌', file=sys.stderr)
        sys.exit(22)
