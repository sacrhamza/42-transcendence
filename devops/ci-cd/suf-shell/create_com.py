from client import client
from Community import Community,create_community


cls = client().create_logged_in_user()
cls.create_community()
# com,_ = create_community(cls, Community())

