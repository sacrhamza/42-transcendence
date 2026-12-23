import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsStrongPassword,
  MaxLength,
  MinLength,
  Matches,
  IsByteLength,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Transform } from 'class-transformer';
import { USERNAME_REGEX } from '../common/constants/username-validation.js';

export class RegisterDto {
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
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'USERNAME' }),
  })
  username: string;

  @Transform(function (params) {
    const value = params.value;

    if (typeof value === 'string') {
      return value.toLowerCase();
    }

    return value;
  })
  @IsEmail({}, { message: i18nValidationMessage('validation.INVALID_EMAIL') })
  @MaxLength(50, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'EMAIL' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'EMAIL' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'EMAIL' }),
  })
  email: string;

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
    message: i18nValidationMessage('validation.IS_STRING', { field: 'PASSWORD' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'PASSWORD' }),
  })
  password: string;
}
