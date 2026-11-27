import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  AiEngineProvider,
  GenerateCourseAiDto,
  GenerateQuizAiDto,
  GenerateSkillBriefDto,
} from '@skillverify/shared';

const AI_PROVIDERS: AiEngineProvider[] = [
  'auto',
  'tokens-bd',
  'ollama-cloud',
  'ollama-local',
  'template',
];

class DifficultyMixDto {
  @IsNumber()
  @Min(0)
  easy: number;

  @IsNumber()
  @Min(0)
  medium: number;

  @IsNumber()
  @Min(0)
  hard: number;
}

export class GenerateQuizAiRequestDto implements GenerateQuizAiDto {
  @IsMongoId()
  @IsNotEmpty()
  jobId: string;

  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(20)
  count?: number;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => DifficultyMixDto)
  difficultyMix?: DifficultyMixDto;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  multiRatio?: number;

  @IsOptional()
  @IsIn(AI_PROVIDERS)
  provider?: AiEngineProvider;

  @IsOptional()
  @IsString()
  model?: string;
}

export class GenerateCourseAiRequestDto implements GenerateCourseAiDto {
  @IsMongoId()
  @IsNotEmpty()
  jobId: string;

  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(6)
  moduleCount?: number;

  @IsOptional()
  @IsBoolean()
  includeCheckpoints?: boolean;

  @IsOptional()
  @IsIn(AI_PROVIDERS)
  provider?: AiEngineProvider;

  @IsOptional()
  @IsString()
  model?: string;
}

export class GenerateSkillBriefRequestDto implements GenerateSkillBriefDto {
  @IsMongoId()
  @IsNotEmpty()
  jobId: string;

  @IsOptional()
  @IsIn(AI_PROVIDERS)
  provider?: AiEngineProvider;

  @IsOptional()
  @IsString()
  model?: string;
}
