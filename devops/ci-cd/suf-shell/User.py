import rstr
from requests.cookies import RequestsCookieJar
# from login import login
# from create_and_verify_user import create_and_verify_user

def random_username() -> str:
    return (rstr.xeger(r'[A-Za-z]{10}$'))

def random_password() -> str:
    return (rstr.xeger(r'[a-z]{3}_[A-Z]{4}[1-9]{4}'))

def random_mail() -> str:
    return (rstr.xeger(r'[a-z]{10}@gmail\.com'))

def random_user():
    return User(random_username(), random_mail(), random_password())

class User:

    def __init__(self,
                 username: str | None = None,
                 mail: str | None = None,
                 password: str | None = None,
                 cookies: RequestsCookieJar | None = None,
                 id : int = 0) -> None:
        if username is None:
            username = random_username()
        if password is None:
            password = random_password()
        if mail is None:
            mail = random_mail()
        self.username = username
        self.mail = mail
        self.password = password
        self.id = id
        if cookies is None:
            self.cookies : RequestsCookieJar = RequestsCookieJar()
        else:
            self.cookies = cookies



    # def login(self):
    #     self.cookies = login(self).cookies
    #
    # @staticmethod
    # def register_and_verify():
    #     return (create_and_verify_user())
        
    
    def __str__(self) -> str:
        RESET = "\033[0m"
        CYAN = "\033[96m"
        GREEN = "\033[92m"
        YELLOW = "\033[93m"
        MAGENTA = "\033[95m"
        BOLD = "\033[1m"

        return (
            f"\n{CYAN}{BOLD}╔══════════════════════════════════╗\n"
            f"║          ACCOUNT INFO            ║\n"
            f"╠══════════════════════════════════╣{RESET}\n"
            f"{YELLOW}  ID:       {GREEN}{self.id}{RESET}\n"
            f"{YELLOW}  Username: {GREEN}{self.username}{RESET}\n"
            f"{YELLOW}  Email:    {GREEN}{self.mail}{RESET}\n"
            f"{YELLOW}  Password: {GREEN}{self.password}{RESET}\n"
            f"{MAGENTA}  Cookies:{RESET}\n"
            f"{CYAN}    Access:  {GREEN}{self.cookies.get('access_token', '')}{RESET}\n"
            f"{CYAN}    Refresh: {GREEN}{self.cookies.get('refresh_token', '')}{RESET}\n"
            f"{CYAN}╚══════════════════════════════════╝{RESET}")

    def to_dict(self):
        return {
         'username': self.username,
         'email': self.mail,
         'password': self.password,
         }

