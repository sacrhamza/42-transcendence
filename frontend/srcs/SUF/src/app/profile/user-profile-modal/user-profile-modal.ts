import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UserProfileCard } from '../user-profile-card/user-profile-card';

@Component({
  imports: [UserProfileCard, TranslatePipe],
  selector: 'app-user-profile-modal',
  templateUrl: './user-profile-modal.html',
})
export class UserProfileModal {
  readonly userId = input.required<string | number>();
  readonly isOnline = input<boolean | null>(null);
  readonly closed = output<void>();
}
