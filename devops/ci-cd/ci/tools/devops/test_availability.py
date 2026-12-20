from warnings import catch_warnings

from orch import *
from pathlib import Path
import os
import sys
from typing import Any
from requests.auth import HTTPBasicAuth


def load_service_infos(services: list[str]) -> dict[str, Any]:
    res: dict[str, Any] = dict()
    for service in services:
       auth: dict[str,str] = dict()
       user_file = f'/run/secrets/{service}_user'
       password_file = f'/run/secrets/{service}_password'
       user = Path(user_file).read_text()
       password = Path(password_file).read_text()
       port: str = os.environ[f'{service.upper()}_PORT']
       res[service] = {
                 'base_url': f'http://{service}:{port}',
                 'auth': HTTPBasicAuth(user, password)
           }
           
    return (res)
        
def print_valid(string: str) -> None:
    GREEN = "\033[92m"
    RESET = "\033[0m"
    print(f"{GREEN}➜ {string}{RESET}")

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
'nginx_exporter',
'redis_exporter',
'postgres_exporter',
'node_exporter'
]

res = load_service_infos(services)



def create_request_data(service, use_service_url: bool = True, route: str | None = None, url: str | None = None, params: dict[str, str] = {}):
    if 'base_url' not in service:
        raise RuntimeError('base url not found')
    if not url:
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
    Expect(),
     name='nginx_exporter up and healthy/accessable'),
Test(create_request_data(res['redis_exporter'], route='metrics'),
    Expect(),
     name='redis_exporter up and healthy/accessable'),
Test(create_request_data(res['postgres_exporter'], route='metrics'),
    Expect(),
     name='postgres_exporter up and healthy/accessable')
]

# test promethus can access exorters
# because i did add tests for health check for those exporters
for exporter in ['prometheus', 'nginx_exporter', 'redis_exporter', 'postgres_exporter', 'node_exporter']:
    list_of_tests.append(
Test(create_request_data(res['prometheus'], route='api/v1/query', params={'query': f'up{{job="{exporter}"}}'}),
    Expect()
    ,name=f'{exporter} is accessable from prometheus using creds [creds are valid]'))


expected: Expect = Expect(Base())
for test in list_of_tests:
    try:
        Orchestrator.run(test)
        print_valid(f'{test.name} ✅')

    except Exception as e:
        print(f'service: {test.name} they said {e} ❌')
        sys.exit(22)

