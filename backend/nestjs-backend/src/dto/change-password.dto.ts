import {
  IsString,
  IsNotEmpty,
  IsStrongPassword,
  MaxLength,
  IsByteLength,
  Matches,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class ChangePasswordDto {
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'CURRENT_PASSWORD' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'CURRENT_PASSWORD' }),
  })
  currentPassword: string;

  @IsStrongPassword(
    {
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    },
    {
      message: i18nValidationMessage('validation.STRONG_PASSWORD'),
    },
  )
  @Matches(/^\S+$/, {
    message: i18nValidationMessage('validation.PASSWORD_NO_WHITESPACE'),
  })
  @MaxLength(72, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'PASSWORD' }),
  })
  @IsByteLength(8, 72, {
    message: i18nValidationMessage('validation.PASSWORD_BYTE_LENGTH'),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'NEW_PASSWORD' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'NEW_PASSWORD' }),
  })
  newPassword: string;
}