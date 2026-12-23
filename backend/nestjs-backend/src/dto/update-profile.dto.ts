import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Transform } from 'class-transformer';
import { USERNAME_REGEX } from '../common/constants/username-validation.js';

export class UpdateProfileDto {
  @Transform(function (params) {
    const value = params.value;

    if (typeof value === 'string') {
      return value.toLowerCase();
    }

    return value;
  })
  @Matches(USERNAME_REGEX, {
    message: i18nValidationMessage('validation.INVALID_USERNAME_FORMAT'),
  })
  @MaxLength(75, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'USERNAME' }),
  })
  @MinLength(2, {
    message: i18nValidationMessage('validation.MIN_LENGTH', { field: 'USERNAME' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'USERNAME' }),
  })
  @IsOptional()
  username?: string;

  @MaxLength(500, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'BIO' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'BIO' }),
  })
  @IsOptional()
  bio?: string;
}
