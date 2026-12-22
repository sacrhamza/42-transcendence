import {
  IsEmail,
  IsNotEmpty,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class LoginDto {
  @IsEmail({}, {
    message: i18nValidationMessage('validation.INVALID_EMAIL'),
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