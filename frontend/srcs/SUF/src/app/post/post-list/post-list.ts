import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { DiscussionPost } from '../../services/post-service';
import { PostCard } from '../post-card/post-card';

@Component({
  imports: [PostCard, TranslatePipe],
  selector: 'app-post-list',
  styleUrl: './post-list.scss',
  templateUrl: './post-list.html',
})
export class PostList {
  readonly posts = input.required<DiscussionPost[]>();
  readonly loading = input(false);
  readonly loadingMore = input(false);
  readonly hasMore = input(false);
  readonly loadError = input(false);
  readonly loadMoreDisabled = input(false);
  readonly loadMore = output<void>();
}
