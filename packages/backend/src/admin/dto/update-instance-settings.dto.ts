import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min, ValidateIf } from 'class-validator';
import {
  LOG_RETENTION_DAY_OPTIONS,
  PROXY_LIMIT_BOUNDS,
  TIME_FORMAT_OPTIONS,
  type TimeFormat,
} from 'manifest-shared';

const { concurrencyMax, rateMaxRequests, ipRateMaxRequests } = PROXY_LIMIT_BOUNDS;

export class UpdateInstanceSettingsDto {
  @IsOptional()
  @IsBoolean()
  signupEnabled?: boolean;

  /** One of LOG_RETENTION_DAY_OPTIONS, or null to keep logs forever. */
  @IsOptional()
  @IsIn([...LOG_RETENTION_DAY_OPTIONS])
  logRetentionDays?: number | null;

  // Not @IsOptional: that would let `null` through to a NOT NULL column.
  @ValidateIf((_, value) => value !== undefined)
  @IsIn([...TIME_FORMAT_OPTIONS])
  timeFormat?: TimeFormat;

  /** Gateway limits; null goes back to the env var or built-in default. */
  @IsOptional()
  @IsInt()
  @Min(concurrencyMax.min)
  @Max(concurrencyMax.max)
  concurrencyMax?: number | null;

  @IsOptional()
  @IsInt()
  @Min(rateMaxRequests.min)
  @Max(rateMaxRequests.max)
  rateMaxRequests?: number | null;

  @IsOptional()
  @IsInt()
  @Min(ipRateMaxRequests.min)
  @Max(ipRateMaxRequests.max)
  ipRateMaxRequests?: number | null;
}
