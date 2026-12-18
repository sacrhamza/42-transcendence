import {
  IsByteLength,
  IsNotEmpty,
  IsString,
  IsStrongPassword,
  Matches,
  MaxLength,
} from 'class-validator';

export class ResetPasswordDto {
  @MaxLength(128, {
    message: 'Token must be at most 128 characters',
  })
  @IsString({
    message: 'Token must be a string',
  })
  @IsNotEmpty({
    message: 'Reset token is required',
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
      message:
        'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol',
    },
  )
  @Matches(/^\S+$/, {
    message: 'Password must not contain whitespace',
  })
  @IsByteLength(8, 72, {
    message: 'Password must be between 8 and 72 bytes',
  })
  @MaxLength(72, {
    message: 'Password must be at most 72 characters',
  })
  @IsString({
    message: 'Password must be a string',
  })
  @IsNotEmpty({
    message: 'Password is required',
  })
  newPassword: string;
}