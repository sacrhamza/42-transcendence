import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Nav} from './nav/nav';
import { Sidebar } from './sidebar/sidebar';

@Component({
  imports: [Nav, Sidebar, RouterOutlet],
  selector: 'app-home',
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home {}

