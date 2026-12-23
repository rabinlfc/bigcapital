import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ExtractDocumentDto {
  /** The file storage key of the uploaded document. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  documentKey: string;
}
