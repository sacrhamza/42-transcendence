import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Transform } from 'class-transformer';

export class LoginDto {
  @Transform(function (params) {
    const value = params.value;

    if (typeof value === 'string') {
      return value.toLowerCase();
    }

    return value;
  })
  @IsEmail({}, {
    message: i18nValidationMessage('validation.INVALID_EMAIL'),
  })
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

  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'PASSWORD' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'PASSWORD' }),
  })
  password: string;
}
