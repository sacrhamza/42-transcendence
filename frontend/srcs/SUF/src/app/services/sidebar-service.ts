import { Service, signal } from '@angular/core';

@Service()
export class SidebarService {
    isMobileSidebarOpen = signal(false);

    toggleMobileSidebar(): void {
        this.isMobileSidebarOpen.update(value => !value);
    }

    openMobileSidebar(): void {
        this.isMobileSidebarOpen.set(true);
    }

    closeMobileSidebar(): void {
        this.isMobileSidebarOpen.set(false);
    }
}
