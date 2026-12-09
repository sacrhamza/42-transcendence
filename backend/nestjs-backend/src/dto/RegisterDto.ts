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
import { Transform } from 'class-transformer';

export class RegisterDto {
  @Transform(function (params) {
    const value = params.value;

    if (typeof value === 'string') {
      return value.toLowerCase();
    }

    return value;
  })
  @Matches(/^[a-zA-Z]+_?[A-Za-z0-9]+$/, {
    message:
      'Username must start with letters, followed by letters or numbers, optionally separated by a single underscore',
  })
  @MaxLength(50, {
    message: 'Username must be at most 50 characters',
  })
  @MinLength(2, {
    message: 'Username must be at least 2 characters',
  })
  @IsString({ message: 'Username must be a string' })
  @IsNotEmpty({ message: 'Username is required' })
  username: string;

  @Transform(function (params) {
    const value = params.value;

    if (typeof value === 'string') {
      return value.toLowerCase();
    }

    return value;
  })
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @MaxLength(50, { message: 'Email must be at most 50 characters' })
  @IsString({ message: 'Email must be a string' })
  @IsNotEmpty({ message: 'Email is required' })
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
      message:
        'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol',
    },
  )
  @Matches(/^\S+$/, {
    message: 'Password must not contain whitespace',
  })
  @MaxLength(72, { message: 'Password must be at most 50 characters' })
  @IsByteLength(8, 72, {
    message: 'Password must be between 8 and 72 bytes',
  })
  @IsString({ message: 'Password must be a string' })
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}
