import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

export interface PeerResponse {
    id: number;
    username: string;
    profile_image: string;
    bio?: string;
    user_join_date?: string;
    friends_since?: string;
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
}
