import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { memoryStorage } from 'multer';
import { I18nService, I18nContext } from 'nestjs-i18n';

const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // max 2MG

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const avatarUploadConfig = (i18n: I18nService): MulterOptions => ({
  storage: memoryStorage(),

  limits: {
    fileSize: MAX_AVATAR_SIZE,
    files: 1,
  },

  fileFilter: (request, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(
        new BadRequestException(
          i18n.t('user.AVATAR_UNSUPPORTED_FORMAT', {
            lang: request.i18nLang ?? I18nContext.current()?.lang ?? 'en',
          }),
        ),
        false,
      );
    }

    callback(null, true);
  },
});
