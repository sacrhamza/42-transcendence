import {
  IsString,
  IsNotEmpty,
  MaxLength,
  Matches,
} from 'class-validator';

export class SendMessageDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/, {
    message: 'Receiver ID must be a positive integer',
  })
  @MaxLength(19)
  receiverId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, {
    message: 'Message cannot contain only whitespace',
  })
  @MaxLength(2000)
  message!: string;
}
