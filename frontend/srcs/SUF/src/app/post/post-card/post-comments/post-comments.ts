import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PostCommentList } from './post-comment-list/post-comment-list';

@Component({
  imports: [PostCommentList, TranslatePipe],
  selector: 'app-post-comments',
  templateUrl: './post-comments.html',
})
export class PostComments {
  readonly postId = input.required<number>();
  readonly closed = output<void>();
  readonly commentsCountChange = output<number>();
  readonly commentCreated = output<void>();

  onCommentsCountChange(count: number): void {
    this.commentsCountChange.emit(count);
  }

  onCommentCreated(): void {
    this.commentCreated.emit();
  }
}
