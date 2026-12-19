import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class SearchUserDto {
  @Matches(/^[a-zA-Z][a-zA-Z0-9_-]*$/, {
    message:
      'Username must start with a letter and contain only letters, numbers, underscores, or hyphens',
  })
  @MaxLength(75, {
    message: 'Username cannot exceed 75 characters',
  })
  @IsString({
    message: 'Username must be a string',
  })
  @IsNotEmpty({
    message: 'Username cannot be empty',
  })
  username: string;
}