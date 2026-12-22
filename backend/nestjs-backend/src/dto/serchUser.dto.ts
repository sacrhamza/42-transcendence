import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class SearchUserDto {
  @Matches(/^[a-zA-Z][a-zA-Z0-9_-]*$/, {
    message: i18nValidationMessage('validation.USERNAME_PATTERN'),
  })
  @MaxLength(75, {
    message: i18nValidationMessage('validation.MAX_LENGTH', { field: 'USERNAME' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.IS_STRING', { field: 'USERNAME' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.REQUIRED', { field: 'USERNAME' }),
  })
  username: string;
}