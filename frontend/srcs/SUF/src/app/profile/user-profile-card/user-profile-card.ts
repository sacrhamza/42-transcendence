import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, combineLatest, distinctUntilChanged, map, of, Subject, switchMap } from 'rxjs';
import { resolveAvatarUrl } from '../../core/utils/image-url';
import { ChatService } from '../../services/chat-service';
import { NotificationService } from '../../services/notification';
import { UserProfileResponse, UserService } from '../../services/user-service';

type UserProfileCardState =
  | { status: 'loading' }
  | { status: 'loaded'; user: UserProfileResponse }
  | { status: 'error' };

@Component({
  imports: [RouterLink, TranslatePipe],
  selector: 'app-user-profile-card',
  templateUrl: './user-profile-card.html',
})
export class UserProfileCard {
  private readonly userService = inject(UserService);
  private readonly chatService = inject(ChatService);
  private readonly notification = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly userId = input.required<string | number>();
  readonly isOnline = input<boolean | null>(null);
  readonly showOpenFullProfile = input(false);
  readonly actionSelected = output<void>();

  readonly state = signal<UserProfileCardState>({ status: 'loading' });
  readonly failedAvatarUrl = signal<string | null>(null);

  private readonly retryTrigger$ = new Subject<void>();

  readonly isOwnProfile = computed(() => {
    const current = this.state();
    if (current.status !== 'loaded') return false;
    return current.user.id === this.userService.userData()?.id;
  });

  readonly onlineStatus = computed<boolean | null>(() => {
    const explicit = this.isOnline();
    if (explicit !== null) return explicit;
    return this.chatService.isUserOnline(this.userId());
  });

  readonly resolvedAvatarUrl = computed(() => {
    const current = this.state();
    if (current.status !== 'loaded') return null;

    const rawImage = current.user.profileImage;
    const candidate =
      rawImage === 'default_image'
        ? `https://api.dicebear.com/9.x/avataaars/svg?seed=${current.user.username ?? current.user.id}`
        : resolveAvatarUrl(rawImage);

    return candidate && candidate !== this.failedAvatarUrl() ? candidate : null;
  });

  readonly avatarInitial = computed(() => {
    const current = this.state();
    if (current.status !== 'loaded') return '?';
    return (current.user.username?.trim() || '?').slice(0, 1).toUpperCase();
  });

  constructor() {
    combineLatest([
      toObservable(this.userId).pipe(
        map((id) => String(id).trim()),
        distinctUntilChanged(),
      ),
      toObservable(signal(0)),
    ])
      .pipe(
        switchMap(([id]) => this.loadUser(id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((nextState) => this.state.set(nextState));

    this.retryTrigger$
      .pipe(
        switchMap(() => this.loadUser(String(this.userId()).trim())),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((nextState) => this.state.set(nextState));
  }

  retry(): void {
    this.retryTrigger$.next();
  }

  openMessage(): void {
    const current = this.state();
    if (current.status !== 'loaded' || this.isOwnProfile()) return;

    this.actionSelected.emit();
    void this.router.navigate(['/messages'], {
      state: {
        startConversationWith: {
          id: current.user.id,
          username: current.user.username,
          profileImage: current.user.profileImage,
          deleted: false,
        },
      },
    });
  }

  onOpenFullProfile(): void {
    this.actionSelected.emit();
  }

  private loadUser(id: string) {
    this.failedAvatarUrl.set(null);
    if (!/^[1-9][0-9]{0,18}$/.test(id)) {
      return of<UserProfileCardState>({ status: 'error' });
    }

    this.state.set({ status: 'loading' });
    return this.userService.getProfileById(id).pipe(
      map((user): UserProfileCardState => ({ status: 'loaded', user })),
      catchError((error) => {
        this.notification.showError(
          error.error?.message || this.translate.instant('profile.notifications.fetchFailed'),
        );
        return of<UserProfileCardState>({ status: 'error' });
      }),
    );
  }
}
