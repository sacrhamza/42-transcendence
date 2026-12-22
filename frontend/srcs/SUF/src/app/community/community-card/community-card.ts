import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Community } from '../../services/community-services';

type CommunityAction = (community: Community) => void;

@Component({
  selector: 'app-community-card',
  imports: [DecimalPipe],
  templateUrl: './community-card.html',
  styleUrl: './community-card.scss',
})
export class CommunityCard {
  readonly community = input.required<Community>();
  readonly showBanner = input(false);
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
}
