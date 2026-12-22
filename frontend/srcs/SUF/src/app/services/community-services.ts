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
    owner: UserSummary;
}

export interface CommunityMember {
  user: UserSummary;
  members_since: string; // ISO 8601 datetime
}

export interface DiscussionPost {
  id: number;
  ugc_id: number; // use this for /api/ugc/{ugc_id}/vote
  community_id: number;
  community_name: string;
  title: string;
  body: string;
  edited: boolean;
  post_time: string;   // ISO 8601 datetime
  update_time: string; // ISO 8601 datetime
  upvotes: number;
  downvotes: number;
  score: number;
  author: UserSummary;
}

export interface PostComment {
  id: number;
  ugc_id: number; // use this for /api/ugc/{ugc_id}/vote
  post_id: number;
  body: string;
  edited: boolean;
  post_time: string;   // ISO 8601 datetime
  update_time: string; // ISO 8601 datetime
  upvotes: number;
  downvotes: number;
  score: number;
  author: UserSummary;
}

export interface VoteSummary {
  ugc_id: number;
  upvotes: number;
  downvotes: number;
  score: number;
  user_vote: boolean | null; // true = upvoted, false = downvoted, null = no vote
}

export interface CommunityCreate {
  name: string;
  description?: string;
  image?: string;
}

export interface PostCreate {
  title: string;
  body: string;
}

@Service()
export class CommunityServices {
  private readonly http = inject(HttpClient);
  private readonly communitiesUrl = '/api/communities';
  private readonly postsUrl = '/api/posts';
  private readonly commentsUrl = '/api/comments';
  private readonly ugcUrl = '/api/ugc';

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
    // The API has no dedicated recommendations route, so use its first community page.
    return this.getCommunities(0, limit);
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

  getPosts(communityId: number, search = '', skip = 0, limit = 20): Observable<DiscussionPost[]> {
    return this.http.get<DiscussionPost[]>(`${this.communitiesUrl}/${communityId}/posts`, {
      params: { skip, limit, ...(search && { search }) },
      withCredentials: true,
    });
  }

  getPost(postId: number): Observable<DiscussionPost> {
    return this.http.get<DiscussionPost>(`${this.postsUrl}/${postId}`, {
      withCredentials: true,
    });
  }

  createPost(communityId: number, post: PostCreate): Observable<DiscussionPost> {
    return this.http.post<DiscussionPost>(`${this.communitiesUrl}/${communityId}/posts`, post, {
      withCredentials: true,
    });
  }

  updatePost(postId: number, changes: Partial<PostCreate>): Observable<DiscussionPost> {
    return this.http.patch<DiscussionPost>(`${this.postsUrl}/${postId}`, changes, {
      withCredentials: true,
    });
  }

  deletePost(postId: number): Observable<void> {
    return this.http.delete<void>(`${this.postsUrl}/${postId}`, {
      withCredentials: true,
    });
  }

  getComments(postId: number, skip = 0, limit = 20): Observable<PostComment[]> {
    return this.http.get<PostComment[]>(`${this.postsUrl}/${postId}/comments`, {
      params: { skip, limit },
      withCredentials: true,
    });
  }

  createComment(postId: number, body: string): Observable<PostComment> {
    return this.http.post<PostComment>(`${this.postsUrl}/${postId}/comments`, { body }, {
      withCredentials: true,
    });
  }

  updateComment(commentId: number, body: string): Observable<PostComment> {
    return this.http.patch<PostComment>(`${this.commentsUrl}/${commentId}`, { body }, {
      withCredentials: true,
    });
  }

  deleteComment(commentId: number): Observable<void> {
    return this.http.delete<void>(`${this.commentsUrl}/${commentId}`, {
      withCredentials: true,
    });
  }

  setVote(ugcId: number, up = true): Observable<VoteSummary> {
    return this.http.put<VoteSummary>(`${this.ugcUrl}/${ugcId}/vote`, { up }, {
      withCredentials: true,
    });
  }

  removeVote(ugcId: number): Observable<VoteSummary> {
    return this.http.delete<VoteSummary>(`${this.ugcUrl}/${ugcId}/vote`, {
      withCredentials: true,
    });
  }
}
