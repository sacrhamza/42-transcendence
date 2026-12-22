import { IsNotEmpty, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class VerifyEmailDto {
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'TOKEN' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'VERIFICATION_TOKEN' }),
  })
  token: string;
}