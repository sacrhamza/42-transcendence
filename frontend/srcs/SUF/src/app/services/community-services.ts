import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

export interface UserSummary {
  id: number;
  username: string;
  profile_image: string;
}

export interface Community {
    id: number;
    name: string;
    description: string;
    image: string; // Community logo
    creation_date: string;
    post_count: number;
    member_count: number;
    is_member?: boolean;
    owner: UserSummary;
}

export interface CommunityMember {
  user: UserSummary;
  members_since: string; // ISO 8601 datetime
}

export interface CommunityCreate {
  name: string;
  description?: string;
  image?: string;
}

@Service()
export class CommunityServices {
  private readonly http = inject(HttpClient);
  private readonly communitiesUrl = '/api/communities';

  getCommunities(skip = 0, limit = 20): Observable<Community[]> {
    return this.http.get<Community[]>(this.communitiesUrl, {
      params: { skip, limit },
      withCredentials: true,
    });
  }

  getCreatedCommunities(skip = 0, limit = 20): Observable<Community[]> {
    return this.http.get<Community[]>(`${this.communitiesUrl}/created`, {
      params: { skip, limit },
      withCredentials: true,
    });
  }

  getSubscribedCommunities(skip = 0, limit = 20): Observable<Community[]> {
    return this.http.get<Community[]>(`${this.communitiesUrl}/subscribed`, {
      params: { skip, limit },
      withCredentials: true,
    });
  }

  getPopularCommunities(skip = 0, limit = 20): Observable<Community[]> {
    return this.http.get<Community[]>(`${this.communitiesUrl}/popular`, {
      params: { skip, limit },
      withCredentials: true,
    });
  }

  searchCommunities(search: string, skip = 0, limit = 20): Observable<Community[]> {
    return this.http.get<Community[]>(this.communitiesUrl, {
      params: { skip, limit, search },
      withCredentials: true,
    });
  }

  getRecommendedCommunities(limit = 20): Observable<Community[]> {
    // /popular returns communities the current user has not joined yet.
    return this.getPopularCommunities(0, limit);
  }

  getCommunity(communityId: number): Observable<Community> {
    return this.http.get<Community>(`${this.communitiesUrl}/${communityId}`, {
      withCredentials: true,
    });
  }

  createCommunity(community: CommunityCreate): Observable<Community> {
    return this.http.post<Community>(this.communitiesUrl, community, {
      withCredentials: true,
    });
  }

  updateCommunity(communityId: number, changes: Partial<CommunityCreate>): Observable<Community> {
    return this.http.patch<Community>(`${this.communitiesUrl}/${communityId}`, changes, {
      withCredentials: true,
    });
  }

  deleteCommunity(communityId: number): Observable<void> {
    return this.http.delete<void>(`${this.communitiesUrl}/${communityId}`, {
      withCredentials: true,
    });
  }

  joinCommunity(communityId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.communitiesUrl}/${communityId}/join`, {}, {
      withCredentials: true,
    });
  }

  leaveCommunity(communityId: number): Observable<void> {
    return this.http.delete<void>(`${this.communitiesUrl}/${communityId}/leave`, {
      withCredentials: true,
    });
  }

  getCommunityMembers(communityId: number, skip = 0, limit = 20): Observable<CommunityMember[]> {
    return this.http.get<CommunityMember[]>(`${this.communitiesUrl}/${communityId}/members`, {
      params: { skip, limit },
      withCredentials: true,
    });
  }
}
