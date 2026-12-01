import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// the numbers the public profile shows, see offline.feed.ts
export class OfflineFeedMetricsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  views?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  likes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  comments?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  shares?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  saves?: number;
}

export class OfflineFeedPostDto {
  /** the post on the platform: TikTok video id, Instagram shortcode */
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  id: string;

  @IsDateString()
  postedAt: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  caption?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  thumbnail?: string | null;

  @ValidateNested()
  @Type(() => OfflineFeedMetricsDto)
  metrics: OfflineFeedMetricsDto;
}

// what a collector read from the public profile of a channel without a
// connection (PUT /public/v1/integrations/:id/feed)
export class OfflineFeedDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => OfflineFeedPostDto)
  posts: OfflineFeedPostDto[];
}
