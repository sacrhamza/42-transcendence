import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { memoryStorage } from 'multer';

const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // max 2MG

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const avatarUploadConfig: MulterOptions = {
  storage: memoryStorage(),

  limits: {
    fileSize: MAX_AVATAR_SIZE,
    files: 1,
  },

  fileFilter: (_request, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(
        new BadRequestException(
          'Avatar must be a JPEG, PNG, or WebP image',
        ),
        false,
      );
    }

    callback(null, true);
  },
};