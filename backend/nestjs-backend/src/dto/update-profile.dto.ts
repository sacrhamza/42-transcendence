import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateProfileDto {
  @Matches(/^[a-zA-Z]+_?[A-Za-z0-9]+$/, {
    message: i18nValidationMessage('validation.INVALID_USERNAME_FORMAT'),
  })
  @MaxLength(50, {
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