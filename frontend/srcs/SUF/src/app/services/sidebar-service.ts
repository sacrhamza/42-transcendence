import { Service, signal } from '@angular/core';

@Service()
export class SidebarService {
    isMobileSidebarOpen = signal(false);

    toggleMobileSidebar(): void {
        this.isMobileSidebarOpen.update(value => !value);
    }

    openMobileSidebar(): void {
        this.isMobileSidebarOpen.set(true);
        console.log('Mobile sidebar opened');
    }

    closeMobileSidebar(): void {
        this.isMobileSidebarOpen.set(false);
        console.log('Mobile sidebar closed');
    }
}
