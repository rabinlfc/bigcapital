import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ClassifyAttachmentDto {
  /** The file name, sent apart as multipart file names lose their encoding. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  name?: string;

  /** The subject of the email the file is attached to. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;
}
