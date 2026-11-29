import {
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

// a channel without a connection, see pending.channel.ts
export class OfflineChannelDto {
  /** one of the platforms in pfm.platforms.ts, e.g. tiktok or instagram */
  @IsString()
  platform: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  /** the handle on the platform, without @ */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  username?: string | null;

  /** profile picture, an https URL (e.g. from the media library) */
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  picture?: string | null;

  @IsOptional()
  @IsString()
  appId?: string | null;
}
