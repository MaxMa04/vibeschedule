import { IsDefined, IsString, MaxLength } from 'class-validator';

// "@name", "name" or a profile link; empty or "none" clears it
export class IntegrationHandleDto {
  @IsString()
  @IsDefined()
  @MaxLength(200)
  handle: string;
}
