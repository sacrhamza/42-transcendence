import { Component, inject, signal } from '@angular/core';
import { FriendsList } from './friends-list/friends-list';
import {UserService} from '../services/user-service';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
  imports: [FriendsList, ReactiveFormsModule],
  selector: 'app-friends',
  styleUrl: './friends.scss',
  templateUrl: './friends.html',
})
export class Friends {
  open = signal(false);  
  readonly userService = inject(UserService);
  public readonly search = new FormControl('', { nonNullable: true });

  
}

