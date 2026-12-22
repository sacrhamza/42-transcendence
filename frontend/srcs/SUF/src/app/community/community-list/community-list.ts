import { Component, inject, input } from '@angular/core';
import { Community } from '../../services/community-services';
import { UserService } from '../../services/user-service';
import { CommunityCard } from '../community-card/community-card';

type CommunityAction = (community: Community) => void;
type LoadMoreAction = (loadMore: boolean) => void;

@Component({
  imports: [CommunityCard],
  selector: 'app-community-list',
  styleUrl: './community-list.scss',
  templateUrl: './community-list.html',
})
export class CommunityList {
  readonly searchQuery = input('');
  readonly type = input<'search' | 'normal'>('normal');
  readonly communityData = input<Community[]>([]);
  readonly pageLoading = input(false);
  readonly hasMore = input(false);
  readonly joinedIds = input<number[]>([]);
  readonly layout = input<'grid' | 'slider' | 'popup'>('grid');
  readonly listId = input('');
  readonly onOpen = input.required<CommunityAction>();
  readonly onEdit = input.required<CommunityAction>();
  readonly onJoin = input.required<CommunityAction>();
  readonly onLoadMore = input<LoadMoreAction | null>(null);
  readonly userService = inject(UserService);

  isOwner(community: Community): boolean {
    return community.owner.id === Number(this.userService.userData()?.id);
  }

  isMember(community: Community): boolean {
    return this.isOwner(community) || this.joinedIds().includes(community.id);
  }
}
