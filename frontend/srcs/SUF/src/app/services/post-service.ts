import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import type { UserSummary } from './community-services';

export interface DiscussionPost {
  id: number;
  ugc_id: number;
  community_id: number;
  community_name: string;
  title: string;
  body: string;
  edited: boolean;
  post_time: string;
  update_time: string;
  upvotes: number;
  downvotes: number;
  score: number;
  comment_count: number;
  user_vote?: boolean | null;
  author: UserSummary;
}

export interface PostComment {
  id: number;
  ugc_id: number;
  post_id: number;
  body: string;
  edited: boolean;
  post_time: string;
  update_time: string;
  upvotes: number;
  downvotes: number;
  score: number;
  user_vote?: boolean | null;
  author: UserSummary;
}

export interface VoteSummary {
  ugc_id: number;
  upvotes: number;
  downvotes: number;
  score: number;
  user_vote: boolean | null;
}

export interface PostCreate {
  title: string;
  body: string;
}

@Service()
export class PostService {
  private readonly http = inject(HttpClient);
  private readonly communitiesUrl = '/api/communities';
  private readonly postsUrl = '/api/posts';
  private readonly commentsUrl = '/api/comments';
  private readonly ugcUrl = '/api/ugc';

  getLatestPosts(search = '', skip = 0, limit = 20): Observable<DiscussionPost[]> {
    return this.http.get<DiscussionPost[]>(`${this.postsUrl}/latest`, {
      params: { skip, limit, ...(search && { search }) },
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
    return this.http.post<PostComment>(
      `${this.postsUrl}/${postId}/comments`,
      { body },
      {
        withCredentials: true,
      },
    );
  }

  updateComment(commentId: number, body: string): Observable<PostComment> {
    return this.http.patch<PostComment>(
      `${this.commentsUrl}/${commentId}`,
      { body },
      {
        withCredentials: true,
      },
    );
  }

  deleteComment(commentId: number): Observable<void> {
    return this.http.delete<void>(`${this.commentsUrl}/${commentId}`, {
      withCredentials: true,
    });
  }

  setVote(ugcId: number, up = true): Observable<VoteSummary> {
    return this.http.put<VoteSummary>(
      `${this.ugcUrl}/${ugcId}/vote`,
      { up },
      {
        withCredentials: true,
      },
    );
  }

  removeVote(ugcId: number): Observable<VoteSummary> {
    return this.http.delete<VoteSummary>(`${this.ugcUrl}/${ugcId}/vote`, {
      withCredentials: true,
    });
  }
}
