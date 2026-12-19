import {
  IsString,
  IsNotEmpty,
  IsStrongPassword,
  MaxLength,
  IsByteLength,
  Matches,
} from 'class-validator';

export class ChangePasswordDto {
  @IsString({
    message: 'Current password must be a string',
  })
  @IsNotEmpty({
    message: 'Current password is required',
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
      message:
        'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol',
    },
  )
  @Matches(/^\S+$/, {
    message: 'Password must not contain whitespace',
  })
  @MaxLength(72, {
    message: 'Password must be at most 72 characters',
  })
  @IsByteLength(8, 72, {
    message: 'Password must be between 8 and 72 bytes',
  })
  @IsString({
    message: 'New password must be a string',
  })
  @IsNotEmpty({
    message: 'New password is required',
  })
  newPassword: string;
}