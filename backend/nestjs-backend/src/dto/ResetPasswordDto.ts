import {
  IsByteLength,
  IsNotEmpty,
  IsString,
  IsStrongPassword,
  Matches,
  MaxLength,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class ResetPasswordDto {
  @MaxLength(128, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'TOKEN' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'TOKEN' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'RESET_TOKEN' }),
  })
  token: string;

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
  @IsByteLength(8, 72, {
    message: i18nValidationMessage('validation.PASSWORD_BYTE_LENGTH'),
  })
  @MaxLength(72, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'PASSWORD' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'PASSWORD' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'PASSWORD' }),
  })
  newPassword: string;
}