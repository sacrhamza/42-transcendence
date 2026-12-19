import {
  IsEmail,
  IsNotEmpty,
  IsString,
} from 'class-validator';

export class ForgotPasswordDto {
  @IsEmail({}, {
    message: 'Email must be a valid email address',
  })
  @IsString({
    message: 'Email must be a string',
  })
  @IsNotEmpty({
    message: 'Email is required',
  })
  email: string;
}
