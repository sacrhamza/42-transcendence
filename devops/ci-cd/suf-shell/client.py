from User import User
from login import login
from verify_user import verify_email
from register import register
from login import login
# from  import create_and_verify_user


class client(User):
    def __init__(self):
        super().__init__()
        pass

    def register(self):
        return register(self)

    def verify(self):
        res,other = verify_email(self)
        self.__dict__.update(other.__dict__)
        return (res)

    def register_and_verify(self):
        self.register()
        return (self.verify())

    def login(self):
        res,other = login(self)
        self.__dict__.update(other.__dict__)
        return (res)

    def create_and_log_in(self):
        self.register_and_verify()
        return (self.login())

    @staticmethod
    def create_logged_in_user():
        user = client()
        user.create_and_log_in()
        return user

    
