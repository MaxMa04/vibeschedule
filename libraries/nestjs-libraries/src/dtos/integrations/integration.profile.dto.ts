import { IsOptional, IsString, MaxLength } from 'class-validator';

// name and picture of a channel by hand; the picture is a link we copy
export class IntegrationProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  picture?: string;
}

// one channel, or every connected TikTok channel without an id
export class RefreshProfilesDto {
  @IsOptional()
  @IsString()
  id?: string;
}
