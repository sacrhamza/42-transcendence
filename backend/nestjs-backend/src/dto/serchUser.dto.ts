import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class SearchUserDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2, {
    message: 'Username must be at least 2 characters',
  })
  @MaxLength(75, {
    message: 'Username cannot exceed 75 characters',
  })
  @Matches(/^[a-zA-Z]+_?[A-Za-z0-9]+$/, {
    message: 'Invalid username format',
  })
  username: string;
}
