import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { finalize, map, Observable } from 'rxjs';
import { NotificationService } from './notification';

export interface UserData {
    id: string;
    username: string | null;
    photoUrl: string;
    bio: string;
    role: string
}

export interface UserProfileResponse {
    id: string;
    username: string | null;
    profileImage: string;
    bio: string;
    role: string;
}

export interface UpdateProfileRequest {
    username?: string;
    bio?: string;
}

export interface ChangePasswordRequest {
    currentPassword: string;
    newPassword: string;
}

export interface AvatarUploadResponse {
    profileImage: string;
}

export interface UserActionResponse {
    message: string;
}

@Service()
export class UserService {
    private readonly http = inject(HttpClient);
    private readonly notification = inject(NotificationService);
    private readonly translate = inject(TranslateService);
    private readonly userUrl = '/api/user';
    readonly photoPreviewUrl = signal<string | null>(null);
    readonly photoPreviewObjectUrl = signal<string | null>(null);
    readonly isLoading = signal(false);

    readonly userData = signal<UserData | null>(null);

    loadUserProfile(): void {
        this.isLoading.set(true);

        this.getUserProfile()
            .pipe(finalize(() => this.isLoading.set(false)))
            .subscribe({
                next: (user) => this.userData.set(user),
                error: (error) => {
                    this.notification.showError(
                        error.error?.message || this.translate.instant('profile.notifications.fetchFailed')
                    );
                },
            });
    }

    private getUserProfile(): Observable<UserData> {
        return this.http.get<UserProfileResponse>(
            `${this.userUrl}/profile/me`,
            { withCredentials: true }
        ).pipe(
            map(({ profileImage, ...profile }) => ({
                ...profile,
                photoUrl: profileImage === 'default_image'
                    ? `https://api.dicebear.com/9.x/avataaars/svg?seed=${profile.username ?? profile.id}`
                    : profileImage,
            })),
        );
    }

    // Clear authenticated user
    clearUser(): void {
        if (this.photoPreviewObjectUrl()) {
            URL.revokeObjectURL(this.photoPreviewObjectUrl()!);
            this.photoPreviewObjectUrl.set(null);
        }
        this.photoPreviewUrl.set(null);
        this.userData.set(null);
    }

    searchUsers(username: string): Observable<any[]> {
        const params = new HttpParams().set('username', username);

        return this.http.get<any[]>(
            `${this.userUrl}/profile/search`,
            { params, withCredentials: true }
        );
    }

    getProfileById(id: string): Observable<UserProfileResponse> {
        return this.http.get<UserProfileResponse>(
            `${this.userUrl}/profile/${encodeURIComponent(id)}`,
            { withCredentials: true }
        );
    }

    uploadAvatar(file: File): Observable<AvatarUploadResponse> {
        const formData = new FormData();
        formData.append('file', file);

        return this.http.post<AvatarUploadResponse>(
            `${this.userUrl}/profile/me/avatar`,
            formData,
            { withCredentials: true }
        );
    }

    updateProfile(data: UpdateProfileRequest): Observable<UserProfileResponse> {
        return this.http.patch<UserProfileResponse>(
            `${this.userUrl}/profile/me`,
            data,
            { withCredentials: true }
        );
    }

    changePassword(data: ChangePasswordRequest): Observable<UserActionResponse> {
        return this.http.patch<UserActionResponse>(
            `${this.userUrl}/password`,
            data,
            { withCredentials: true }
        );
    }

    deleteAccount(): Observable<UserActionResponse> {
        return this.http.delete<UserActionResponse>(
            `${this.userUrl}/profile/me`,
            { withCredentials: true }
        );
    }
}