from client import client
from peers import *
import sys

u1 = client()
u2 = client()
u3 = client()
u4 = client()

char = rstr.xeger('[a-z]{5}')
u1.username = rstr.xeger(char + '[a-z]{5}')

print(u1.username)

u1.create_and_log_in()

list_of_real_peers = [client() for i in range(7)]
for peer in list_of_real_peers:
    peer.username = rstr.xeger(char + '[a-z]{5}')
    peer.create_and_log_in()
    add_peer(u1, peer)
    accept_peer(peer, u1)

list_of_not_real_peers = [client() for i in range(7)]
for peer in list_of_not_real_peers:
    peer.username = rstr.xeger(char + '[a-z]{5}')
    peer.create_and_log_in()



real_peers_names = [i.username for i in list_of_real_peers]
not_real_peers_names = [i.username for i in list_of_not_real_peers]

peers = search_for_users(u1, char + '').json()
for peer in peers:
    if peer['peer']:
        if peer['username'] not in real_peers_names:
            sys.exit(2)
    else:
        if peer['username'] not in not_real_peers_names:
            print(peer)
            sys.exit(2)

