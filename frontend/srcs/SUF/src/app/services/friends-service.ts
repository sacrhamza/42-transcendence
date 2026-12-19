import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

export interface PeerResponse {
    id: number;
    username: string;
    profile_image: string;
    is_peer?: boolean;
    bio?: string;
    user_join_date?: string;
    friends_since?: string;
}

export interface FriendRequestResponse{
    user_id: number;
    username: string;
    profile_image: string;
    sent_at: string;
}

@Service()
export class FriendsService {

    private readonly http = inject(HttpClient);
    private readonly friendsUrl = '/api/friends';

    getFriends(): Observable<PeerResponse[]> {
        return this.http.get<PeerResponse[]>(this.friendsUrl, {
            withCredentials: true,
        });
    }

    getIncomingRequests(): Observable<FriendRequestResponse[]> {
        return this.http.get<FriendRequestResponse[]>(`${this.friendsUrl}/requests/incoming`, {
            withCredentials: true,
        });
    }

    getOutgoingRequests(): Observable<FriendRequestResponse[]> {
        return this.http.get<FriendRequestResponse[]>(`${this.friendsUrl}/requests/outgoing`, {
            withCredentials: true,
        });
    }

    sendFriendRequest(recipientId: number): Observable<{ message: string }> {
        return this.http.post<{ message: string }>(`${this.friendsUrl}/requests`, {
            recipient_id: recipientId,
        }, {
            withCredentials: true,
        });
    }

    removeFriend(peerId: number): Observable<void> {
        return this.http.delete<void>(`${this.friendsUrl}/${peerId}`, {
            withCredentials: true,
        });
    }

    acceptFriendRequest(senderId: number): Observable<{ message: string }> {
        return this.http.post<{ message: string }>(`${this.friendsUrl}/requests/${senderId}/accept`, {}, {
            withCredentials: true,
        });
    }

    declineFriendRequest(otherUserId: number): Observable<void> {
        return this.http.delete<void>(`${this.friendsUrl}/requests/${otherUserId}`, {
            withCredentials: true,
        });
    }
}
