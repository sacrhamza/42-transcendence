from warnings import catch_warnings

from orch import *
from pathlib import Path
import os
import sys
from typing import Any
from requests.auth import HTTPBasicAuth


def load_auth_info(services: list[dict[str, str]]) -> dict[str, Any]:
    res: dict[str, Any] = dict()
    for service in services:
        for key,val in service.items():
            auth: dict[str,str] = {'user': '', 'password': ''}
            service_name: str = key
            health_path: str = val
            # print(f'{service}')
            user_file = f'{service_name}_user'
            password_file = f'{service_name}_password'
            auth['user'] = Path(user_file).read_text()
            auth['password'] = Path(password_file).read_text()
            url: str = os.environ[f'{service_name.upper()}_PORT']
            # print(f'{service_name.upper()}_PORT')
            res[service_name] = {
                    'url': f'http://localhost:{url}',
                    'health': health_path,
                    'auth': dict(auth)
                    }
    return (res)
        

def test_service(service_info: dict[str, Any], expect: Expect) -> None:
    health_path = f'{service_info["url"]}/{service_info["health"]}'
    print(health_path)
    user = service_info['auth']['user'];
    passwd = service_info['auth']['password'];
    print(passwd)

    request: RequestData = RequestData(Base(),
                        url=health_path, method='GET',
                        basic_auth=HTTPBasicAuth(user, passwd))
    # print(expect.data)
    test = Test(request, expect)
    res = Orchestrator().run(Test(request, expect))
    # print(res.text)

def main() -> None:

    res  = load_auth_info([
        # {'grafana': 'api/health'},
        {'prometheus': '-/healthy'},
        {'grafana': 'api/health'},
        # {'nginx_exporter': '/metrics'},
        # {'redis_exporter': '/metrics'},
        # {'postgres_exporter': '/metrics'},
        # {'node_exporter': '/metrics'},
        ])
    
    expect = {
            'prometheus': Expect(
                Base (
                    headers={'Content-Type': 'text/plain; charset=utf-8'},
                    data = 'Prometheus Server is Healthy.\n')
            ),
            'grafana': Expect(
                Base (
                    headers={'Content-Type': 'application/json; charset=UTF-8'},
                    data = ['database', 'version', 'commit']
                    )
                )
        #     'nginx_exporter': Expect(Base()),
        #     'postgres_exporter': Expect(Base()),
        #     'redis_exporter': Expect(Base()),
        #     'node_exporter': Expect(Base()),
        }
    
    expected: Expect = Expect(Base())
    for key in res.keys():
        try:
            test_service(res[key], expect[key])
        except Exception as e:
            print(f'they say {e}')
            sys.exit(22)

main()
