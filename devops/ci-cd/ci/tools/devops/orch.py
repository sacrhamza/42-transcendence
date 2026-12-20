import requests
from typing import Any
from requests.models import Response
from requests.cookies import RequestsCookieJar
from requests.auth import HTTPBasicAuth


class Base:
    def __init__(
        self,
        headers: dict[str, str] | None = None,
        data: dict[str, Any] | str | list[str] = ""
    ):
        self.headers = headers or {}
        self.data = data


class Expect(Base):
    def __init__(
        self,
        base: Base = Base(),
        code: int = 200,
        valid: bool = True,
        data_valid: bool = True,
        headers_valid: bool = True
    ):
        super().__init__(base.headers, base.data)
        self.valid = valid
        self.code = code
        self.data_valid = data_valid
        self.headers_valid = headers_valid


class RequestData(Base):
    def __init__(
        self,
        url: str,
        base: Base = Base(),
        method: str = "GET",
        valid: bool = True,
        cookies: RequestsCookieJar  | dict[str,str] = RequestsCookieJar(),
        basic_auth: HTTPBasicAuth | None = None,
        params : dict = {},
        timeout: int = 10
    ):
        super().__init__(base.headers, base.data)
        self.method = method.lower()
        self.valid = valid
        self.url = url
        self.cookies = cookies
        self.basic_auth = basic_auth
        self.params = params
        self.timeout = timeout


class Test:
    def __init__(
        self,
        request_data: RequestData,
        expect: Expect = Expect(),
        name: str = ''
    ):
        self.expect = expect
        self.request_data = request_data
        self.name = name


class Orchestrator:

    @staticmethod
    def send_request(test: Test) -> Response | None:
        request_data = test.request_data

        try:
            return requests.request(
                method=request_data.method.upper(),
                url=request_data.url,
                headers=request_data.headers,
                cookies=request_data.cookies,
                auth=request_data.basic_auth,
                params=request_data.params,
                timeout=request_data.timeout
            )
        except requests.RequestException:
            return None

    @staticmethod
    def report(
        message: str,
        test: Test,
        response: Response | None = None
    ):
        print(message)

        if response is not None:
            print(f"URL: {test.request_data.url}")
            print(f"Method: {test.request_data.method}")
            print(f"Status: {response.status_code}")
            print(f"request body: {test.request_data.data}")
            print(f"expected body: {test.expect.data}")
            print(f"response body: {response.text}")

    @staticmethod
    def check_body(test: Test, response: Response):
        expected_body = test.expect.data
        res_body = response.text
        if expected_body == "":
            return
        elif isinstance(expected_body, str):
            if expected_body != res_body:
                Orchestrator.report('got unexpected body', test, response)
                raise RuntimeError("got unexpected body")
        elif isinstance(expected_body, list) and all(isinstance(x, str) for x in expected_body):
            if expected_body != list(response.json().keys()):
                Orchestrator.report('got unexpected body', test, response)
                raise RuntimeError('expected fields does not exist or other not expected exist')
        elif isinstance(expected_body, dict):
            try:
                res_json = response.json()
                # print(expected_body)
                # print(res_json)
                if res_json != expected_body:
                    # NOTE: report
                    Orchestrator.report('got unexpected body', test, response)
                    raise RuntimeError("got unexpected body")
            except requests.exceptions.JSONDecodeError:
                # NOTE: report here
                print('hello')


    @staticmethod
    def check_headers(test: Test, response: Response):
        expected_headers = test.expect.headers

        for key, value in expected_headers.items():
            actual_value = response.headers.get(key)

            if actual_value is None:
                Orchestrator.report(
                    f"Header '{key}' is missing",
                    test,
                    response
                )
                raise RuntimeError(f"Header '{key}' is missing")

            elif actual_value != value:
                Orchestrator.report(
                    f"Header '{key}' expected '{value}', "
                    f"got '{actual_value}'",
                    test,
                    response
                )
                raise RuntimeError(f"Header '{key}' expected '{value}")

    @staticmethod
    def analyze(test: Test) -> Response:
        method = test.request_data.method

        if test.request_data.method not in ("get", "post", "put", "patch", "delete", "head", "options"):
            raise ValueError(f"Unsupported HTTP method: {method}")

        response = Orchestrator.send_request(test)

        if response is None:
            Orchestrator.report("Request failed", test)
            raise RuntimeError("Request failed")

        expect = test.expect

        if expect.valid and response.status_code != expect.code:
            Orchestrator.report("Unexpected status code", test, response)
            raise RuntimeError("Unexpected status code")
            

        if not expect.valid and response.status_code == expect.code:
            Orchestrator.report("Unexpected valid status code", test, response)
            raise RuntimeError("Unexpected valid status code")

        Orchestrator.check_headers(test, response)
        Orchestrator.check_body(test, response)
        # Orchestrator.report("Success", test, response)
        return response

    @staticmethod
    def run(test: list[Test] | Test) -> Response | list[Response]:
        if isinstance(test, list):
            return [Orchestrator.analyze(current_test) for current_test in test ]
        return Orchestrator.analyze(test)
