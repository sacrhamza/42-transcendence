const INVALID_COMMUNITY_IMAGES = new Set([
  'something',
  'default_image',
  'assets/images/default-community.png',
]);

export function resolveAvatarUrl(image: string | null | undefined): string | null {
  const cleaned = image?.trim();
  if (!cleaned || cleaned === 'default_image') {
    return null;
  }
  return cleaned;
}

export function resolveCommunityImageUrl(image: string | null | undefined): string | null {
  const cleaned = image?.trim();
  if (!cleaned || INVALID_COMMUNITY_IMAGES.has(cleaned)) {
    return null;
  }
  return cleaned;
}
