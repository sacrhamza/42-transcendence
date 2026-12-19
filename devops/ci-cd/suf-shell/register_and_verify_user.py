from register import register,User,random_user
from verify_user import verify_email

def create_and_verify_user(user: User | None = None, base_url: str = 'http://localhost:9200'):
    if user is None:
        user = User() 
    create_user(user=user, base_url=base_url)
    return (verify_email(user))
