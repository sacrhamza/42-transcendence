import requests
from typing import Any
from requests.models import Response
from requests.cookies import RequestsCookieJar


class Base:
    def __init__(
        self,
        headers: dict[str, str] | None = None,
        data: dict[str, Any] | str = ""
    ):
        self.headers = headers or {}
        self.data = data


class Expect(Base):
    def __init__(
        self,
        base: Base,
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
        base: Base,
        url: str,
        method: str = "get",
        valid: bool = True,
        cookies: RequestsCookieJar  | dict[str,str] = RequestsCookieJar()
    ):
        super().__init__(base.headers, base.data)
        self.method = method.lower()
        self.valid = valid
        self.url = url
        self.cookies = cookies


class Test:
    def __init__(
        self,
        request_data: RequestData,
        expect: Expect
    ):
        self.expect = expect
        self.request_data = request_data


class Orchestrator:

    @staticmethod
    def test_get(test: Test) -> Response | None:
        request_data = test.request_data

        try:
            return requests.get(
                url=request_data.url,
                headers=request_data.headers,
                cookies=request_data.cookies
            )
        except requests.RequestException:
            return None

    @staticmethod
    def test_post(test: Test) -> Response | None:
        request_data = test.request_data

        try:
            return requests.post(
                url=request_data.url,
                headers=request_data.headers,
                json=request_data.data if request_data.data else None,
                cookies=request_data.cookies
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
            print(f"response body: {response.json()}")

    @staticmethod
    def check_body(test: Test, response: Response):
        expected_body = test.expect.data
        res_body = response.text
        if expected_body == "":
            return
        elif isinstance(expected_body, str):
            if expected_body != res_body:
                raise RuntimeError("got unexpected body")
        elif isinstance(expected_body, dict):
            try:
                res_json = response.json()
                # print(expected_body)
                # print(res_json)
                if res_json != expected_body:
                    # NOTE: report
                    Orchestrator.report('', test, response)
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
        funcs = {
            "get": Orchestrator.test_get,
            "post": Orchestrator.test_post
        }

        method = test.request_data.method

        if method not in funcs:
            raise ValueError(f"Unsupported HTTP method: {method}")

        response = funcs[method](test)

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
    def run(test: list[Test] | Test) -> Response:
        tests = test if isinstance(test, list) else [test]

        for current_test in tests:
            return (Orchestrator.analyze(current_test))

