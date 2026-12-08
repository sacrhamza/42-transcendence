import {
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  IsDefined,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(/^[a-zA-Z]+_?[A-Za-z0-9]+$/, {
    message: 'Invalid username format',
  })
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsString()
  profileImage?: string;
}