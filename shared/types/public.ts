import { SkillBadge } from './badge';
import { CourseModule } from './course';
import { CVQuizScore } from './cv';
import { QuizQuestion } from './quiz';

export interface PublicPortfolio {
  fullName: string;
  headline?: string;
  skills: string[];
  badges: SkillBadge[];
  verifiedScores: CVQuizScore[];
}

export interface JobMatch {
  jobId: string;
  matchPercent: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export type AiEngineProvider =
  | 'auto'
  | 'tokens-bd'
  | 'ollama-cloud'
  | 'ollama-local'
  | 'template';

export type AiGenerationSource =
  | 'tokens-bd'
  | 'gemma4-cloud'
  | 'llama3-local'
  | 'template';

export interface TokensModelOption {
  id: string;
  name: string;
  provider: string;
  contextWindow: string;
  usdPer1M: { input: number; output: number };
  bdtPer1M: { input: number; output: number };
  recommendedFor: string;
  availableOnKey?: boolean;
}

export interface AiGatewayStatusResponse {
  tokensBd: {
    configured: boolean;
    reachable: boolean;
    defaultModel: string;
    planName?: string | null;
    planTier?: string | null;
    walletBalanceUsd?: number | null;
    monthlySpendCapUsd?: number | null;
    models: TokensModelOption[];
    warning?: string;
  };
  ollama: {
    host: string;
    cloudModel: string;
    localModel: string;
  };
}

export interface GenerateQuizAiDto {
  jobId: string;
  count?: number;
  difficultyMix?: {
    easy: number;
    medium: number;
    hard: number;
  };
  multiRatio?: number;
  provider?: AiEngineProvider;
  model?: string;
}

export interface GeneratedQuizResponse {
  questions: Omit<QuizQuestion, '_id'>[];
  source: AiGenerationSource;
  modelUsed?: string;
  requestId?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  warnings?: string[];
}

export interface GenerateCourseAiDto {
  jobId: string;
  moduleCount?: number;
  includeCheckpoints?: boolean;
  provider?: AiEngineProvider;
  model?: string;
}

export interface GeneratedCourseResponse {
  title: string;
  description: string;
  modules: Omit<CourseModule, '_id'>[];
  source: AiGenerationSource;
  modelUsed?: string;
  requestId?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  warnings?: string[];
}

export interface GenerateSkillBriefDto {
  jobId: string;
  provider?: AiEngineProvider;
  model?: string;
}

export interface SkillGapBriefResponse {
  jobId: string;
  matchPercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  summary: string;
  studySteps: {
    skill: string;
    priority: 'high' | 'medium' | 'low';
    focusTopics: string[];
    practiceTask: string;
  }[];
  source: AiGenerationSource;
  modelUsed?: string;
  requestId?: string;
}
