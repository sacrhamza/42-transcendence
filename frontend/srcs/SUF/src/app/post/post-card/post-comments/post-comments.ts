import { Component, input, output } from '@angular/core';
import { PostCommentList } from './post-comment-list/post-comment-list';

@Component({
  imports: [PostCommentList],
  selector: 'app-post-comments',
  templateUrl: './post-comments.html',
})
export class PostComments {
  readonly postId = input.required<number>();
  readonly closed = output<void>();
  readonly commentsCountChange = output<number>();

  onCommentsCountChange(count: number): void {
    this.commentsCountChange.emit(count);
  }
}
