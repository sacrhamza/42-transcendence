import { Location } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { UserProfileCard } from '../user-profile-card/user-profile-card';

@Component({
  imports: [UserProfileCard, TranslatePipe],
  selector: 'app-user-profile',
  templateUrl: './user-profile.html',
})
export class UserProfile {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly params = toSignal(this.route.paramMap);

  readonly userId = computed(() => this.params()?.get('id') ?? '');

  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
      return;
    }
    void this.router.navigate(['/friends']);
  }
}
