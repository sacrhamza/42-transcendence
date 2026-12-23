import { Component, computed, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { Community } from '../../services/community-services';
import { resolveCommunityImageUrl } from '../../core/utils/image-url';

type CommunityAction = (community: Community) => void;

@Component({
  selector: 'app-community-card',
  imports: [DecimalPipe, TranslatePipe],
  templateUrl: './community-card.html',
  styleUrl: './community-card.scss',
})
export class CommunityCard {
  readonly community = input.required<Community>();
  readonly showMemberCount = input(true);
  readonly showPostCount = input(true);
  readonly showJoinButton = input(true);
  readonly showEditButton = input(true);
  readonly isMember = input(false);
  readonly isOwner = input(false);
  readonly layout = input<'horizontal' | 'vertical'>('vertical');
  readonly onJoin = input.required<CommunityAction>();
  readonly onOpen = input.required<CommunityAction>();
  readonly onEdit = input.required<CommunityAction>();
  readonly onLeave = input<CommunityAction | null>(null);
  readonly failedImageUrl = signal<string | null>(null);
  readonly imageUrl = computed(() => {
    const url = resolveCommunityImageUrl(this.community().image);
    return url && url !== this.failedImageUrl() ? url : null;
  });
}
