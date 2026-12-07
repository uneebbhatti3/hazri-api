import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ContactRole } from '../../generated/prisma/enums';

type TransformArgs = { value: unknown };

const trim = ({ value }: TransformArgs): unknown =>
  typeof value === 'string' ? value.trim() : value;

// HTML forms send "" (or null) for untouched optional inputs; treat both as "not given".
const emptyToUndefined = ({ value }: TransformArgs): unknown => {
  const trimmed = trim({ value });
  return trimmed === '' || trimmed === null ? undefined : trimmed;
};

export class CreateContactDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  schoolName: string;

  @IsEnum(ContactRole)
  role: ContactRole;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @Transform(({ value }: TransformArgs) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s-]{7,20}$/, {
    message: 'Enter a valid phone or WhatsApp number',
  })
  phone?: string;

  // Accepts 450 or "450" (number inputs often arrive as strings).
  @Transform((args: TransformArgs) => {
    const value = emptyToUndefined(args);
    return typeof value === 'string' ? Number(value) : value;
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  studentCount?: number;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}
