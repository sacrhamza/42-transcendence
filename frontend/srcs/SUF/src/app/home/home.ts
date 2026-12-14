import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Nav} from './nav/nav';
import { Sidebar } from './sidebar/sidebar';
import { NotifyMessage } from '../design/notify-message/notify-message';

@Component({
  imports: [Nav, Sidebar, RouterOutlet, NotifyMessage],
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home {}

