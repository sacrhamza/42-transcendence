from client import client

def community_setup():
    user = client.create_logged_in_user()
    community, _ = user.create_community()
    return user, community
