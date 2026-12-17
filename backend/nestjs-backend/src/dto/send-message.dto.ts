import {
  IsString,
  IsNotEmpty,
  MaxLength,
  Matches,
} from 'class-validator';

export class SendMessageDto {
  @Matches(/^[1-9][0-9]*$/, {
    message: 'Receiver ID must be a positive integer',
  })
  @MaxLength(19, {
    message: 'Receiver ID must be at most 19 characters',
  })
  @IsString({
    message: 'Receiver ID must be a string',
  })
  @IsNotEmpty({
    message: 'Receiver ID is required',
  })
  receiverId!: string;

  @Matches(/\S/, {
    message: 'Message cannot contain only whitespace',
  })
  @MaxLength(2000, {
    message: 'Message must be at most 2000 characters',
  })
  @IsString({
    message: 'Message must be a string',
  })
  @IsNotEmpty({
    message: 'Message is required',
  })
  message!: string;
}