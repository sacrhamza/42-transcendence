import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class UpdateProfileDto {
  @Matches(/^[a-zA-Z]+_?[A-Za-z0-9]+$/, {
    message: 'Invalid username format',
  })
  @MaxLength(50, {
    message: 'Username must be at most 50 characters',
  })
  @MinLength(2, {
    message: 'Username must be at least 2 characters',
  })
  @IsString({
    message: 'Username must be a string',
  })
  @IsOptional()
  username?: string;

  @MaxLength(500, {
    message: 'Bio must be at most 500 characters',
  })
  @IsString({
    message: 'Bio must be a string',
  })
  @IsOptional()
  bio?: string;
}