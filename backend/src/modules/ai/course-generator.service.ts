import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  AiEngineProvider,
  CourseModule,
  CourseModuleType,
  GenerateCourseAiDto,
  GeneratedCourseResponse,
  Role,
  TokenPayload,
} from '@skillverify/shared';
import { Job, JobDocument } from '../jobs/schemas/job.schema';
import { TokensBdGatewayService } from './tokens-bd.service';

const RULE_024_COURSE_WARNING =
  'RULE-024: AI-generated grooming modules and checkpoints are unattached drafts. Review content and answer keys before publishing.';

@Injectable()
export class CourseGeneratorService {
  private readonly logger = new Logger(CourseGeneratorService.name);

  constructor(
    @InjectModel(Job.name) private readonly jobModel: Model<JobDocument>,
    private readonly tokensBdService: TokensBdGatewayService,
  ) {}

  async generateCourseDraft(
    user: TokenPayload,
    dto: GenerateCourseAiDto,
  ): Promise<GeneratedCourseResponse> {
    const job = await this.jobModel.findById(dto.jobId).exec();
    if (!job) {
      throw new NotFoundException(`Job circular #${dto.jobId} not found`);
    }

    if (job.employerId.toString() !== user.sub && user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Only the employer who posted this circular can generate grooming courses',
      );
    }

    const moduleCount = Math.min(Math.max(dto.moduleCount || 4, 3), 6);
    const includeCheckpoints = dto.includeCheckpoints !== false;
    const provider: AiEngineProvider = dto.provider || 'auto';
    const ollama = this.tokensBdService.getOllamaConfig();
    const fallbackWarnings: string[] = [];

    if (provider === 'template') {
      return this.buildTemplateResponse(
        job.title,
        job.requiredSkills || [],
        moduleCount,
        includeCheckpoints,
      );
    }

    if (
      provider === 'tokens-bd' ||
      (provider === 'auto' && this.tokensBdService.isConfigured())
    ) {
      try {
        const { systemPrompt, userPrompt } = this.buildPrompts(
          job.title,
          job.description,
          job.requiredSkills || [],
          moduleCount,
          includeCheckpoints,
        );
        const res = await this.tokensBdService.chatJsonCompletion<any>({
          model: dto.model,
          systemPrompt,
          userPrompt,
          maxTokens: 4096,
          temperature: 0.35,
        });

        const modules = this.sanitizeModules(
          res.data?.modules,
          moduleCount,
          includeCheckpoints,
          job.title,
          job.requiredSkills || [],
        );

        return {
          title:
            typeof res.data?.title === 'string' && res.data.title.trim()
              ? res.data.title.trim()
              : `${job.title} — Remediation Curriculum`,
          description:
            typeof res.data?.description === 'string' && res.data.description.trim()
              ? res.data.description.trim()
              : `Structured remedial grooming track for ${job.title}.`,
          modules,
          source: 'tokens-bd',
          modelUsed: res.modelUsed,
          requestId: res.requestId,
          usage: res.usage,
          warnings: [RULE_024_COURSE_WARNING],
        };
      } catch (err: any) {
        if (provider === 'tokens-bd') throw err;
        this.logger.warn(`Tokens.bd course generation failed: ${err.message}`);
        fallbackWarnings.push(`Tokens.bd unavailable (${err.message}); used fallback engine.`);
      }
    }

    if (provider === 'ollama-cloud' || provider === 'auto') {
      try {
        const parsed = await this.callOllama(
          ollama.host,
          ollama.cloudModel,
          job.title,
          job.description,
          job.requiredSkills || [],
          moduleCount,
          includeCheckpoints,
          35_000,
        );
        if (parsed) {
          return {
            title: parsed.title,
            description: parsed.description,
            modules: parsed.modules,
            source: 'gemma4-cloud',
            modelUsed: ollama.cloudModel,
            warnings: [...fallbackWarnings, RULE_024_COURSE_WARNING],
          };
        }
        if (provider === 'ollama-cloud') {
          throw new Error('Ollama Cloud returned an empty course draft.');
        }
      } catch (err: any) {
        if (provider === 'ollama-cloud') throw err;
        this.logger.warn(`Ollama Cloud course generation failed: ${err.message}`);
      }
    }

    if (provider === 'ollama-local' || provider === 'auto') {
      try {
        const parsed = await this.callOllama(
          ollama.host,
          ollama.localModel,
          job.title,
          job.description,
          job.requiredSkills || [],
          moduleCount,
          includeCheckpoints,
          25_000,
        );
        if (parsed) {
          return {
            title: parsed.title,
            description: parsed.description,
            modules: parsed.modules,
            source: 'llama3-local',
            modelUsed: ollama.localModel,
            warnings: [
              ...fallbackWarnings,
              `Generated using local ${ollama.localModel} fallback.`,
              RULE_024_COURSE_WARNING,
            ],
          };
        }
        if (provider === 'ollama-local') {
          throw new Error('Ollama Local returned an empty course draft.');
        }
      } catch (err: any) {
        if (provider === 'ollama-local') throw err;
        this.logger.warn(`Ollama Local course generation failed: ${err.message}`);
      }
    }

    return this.buildTemplateResponse(
      job.title,
      job.requiredSkills || [],
      moduleCount,
      includeCheckpoints,
      [
        ...fallbackWarnings,
        'AI engines unreachable. Domain-curated remediation curriculum generated as fallback.',
      ],
    );
  }

  private buildPrompts(
    jobTitle: string,
    description: string,
    skills: string[],
    moduleCount: number,
    includeCheckpoints: boolean,
  ) {
    const systemPrompt =
      'You are a Principal Engineering Educator creating remediation courses for SkillVerify. Return ONLY valid JSON.';
    const checkpointRule = includeCheckpoints
      ? 'Each module MUST include a "checkpoint" object with "minCorrect": 1 and "questions": [{ "text", "options" (4 strings), "correctIndex" (0-3), "explanation" }].'
      : 'Do NOT include checkpoint quizzes (omit "checkpoint").';

    const userPrompt = `Create a ${moduleCount}-module remedial grooming course for candidates preparing to retake the assessment for "${jobTitle}".
Role summary: ${description || jobTitle}
Target skills: ${skills.join(', ') || 'Software Engineering'}

Requirements:
- Exactly ${moduleCount} ordered modules (1..${moduleCount}).
- Use "type": "text" with thorough, practical study notes and concrete code/architecture checklists in "content.text".
- ${checkpointRule}
- Return JSON strictly matching:
{
  "title": "Course title",
  "description": "Concise learning objectives",
  "modules": [
    {
      "title": "Module 1: ...",
      "type": "text",
      "order": 1,
      "content": { "text": "Detailed study lesson..." },
      "checkpoint": {
        "minCorrect": 1,
        "questions": [
          {
            "text": "Verification question?",
            "options": ["A", "B", "C", "D"],
            "correctIndex": 0,
            "explanation": "Why A is right"
          }
        ]
      }
    }
  ]
}`;

    return { systemPrompt, userPrompt };
  }

  private async callOllama(
    host: string,
    model: string,
    jobTitle: string,
    description: string,
    skills: string[],
    moduleCount: number,
    includeCheckpoints: boolean,
    timeoutMs: number,
  ): Promise<{
    title: string;
    description: string;
    modules: Omit<CourseModule, '_id'>[];
  } | null> {
    const { systemPrompt, userPrompt } = this.buildPrompts(
      jobTitle,
      description,
      skills,
      moduleCount,
      includeCheckpoints,
    );
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${host}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: `${systemPrompt}\n\n${userPrompt}`,
          stream: false,
          format: 'json',
          options: { temperature: 0.35, num_predict: 4096 },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
      const payload: any = await response.json();
      if (!payload?.response) return null;
      const parsed = JSON.parse(payload.response);
      return {
        title:
          typeof parsed?.title === 'string' && parsed.title.trim()
            ? parsed.title.trim()
            : `${jobTitle} — Remediation Curriculum`,
        description:
          typeof parsed?.description === 'string' && parsed.description.trim()
            ? parsed.description.trim()
            : `Targeted grooming modules for ${jobTitle}.`,
        modules: this.sanitizeModules(
          parsed?.modules,
          moduleCount,
          includeCheckpoints,
          jobTitle,
          skills,
        ),
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  private sanitizeModules(
    rawModules: any,
    moduleCount: number,
    includeCheckpoints: boolean,
    jobTitle: string,
    skills: string[],
  ): Omit<CourseModule, '_id'>[] {
    const fallback = this.buildTemplateModules(
      jobTitle,
      skills,
      moduleCount,
      includeCheckpoints,
    );
    if (!Array.isArray(rawModules) || rawModules.length === 0) {
      return fallback;
    }

    const sanitized: Omit<CourseModule, '_id'>[] = [];
    for (let i = 0; i < moduleCount; i++) {
      const raw = rawModules[i];
      if (!raw || typeof raw.title !== 'string') {
        sanitized.push({ ...fallback[i], order: i + 1 });
        continue;
      }

      const rawType = raw.type;
      const hasHttpUrl =
        typeof raw?.content?.fileUrl === 'string' &&
        /^https?:\/\//i.test(raw.content.fileUrl);
      const type: CourseModuleType =
        (rawType === CourseModuleType.VIDEO || rawType === CourseModuleType.FILE) &&
        hasHttpUrl
          ? rawType
          : CourseModuleType.TEXT;

      const textBody =
        typeof raw?.content?.text === 'string' && raw.content.text.trim()
          ? raw.content.text.trim()
          : fallback[i].content.text;

      let checkpoint: Omit<CourseModule, '_id'>['checkpoint'];
      if (includeCheckpoints) {
        const rawQuestions = Array.isArray(raw?.checkpoint?.questions)
          ? raw.checkpoint.questions
          : [];
        const validQuestions = rawQuestions
          .filter(
            (q: any) =>
              q && typeof q.text === 'string' && Array.isArray(q.options) && q.options.length >= 2,
          )
          .slice(0, 2)
          .map((q: any) => {
            const opts = q.options.slice(0, 4).map((o: any) => String(o).trim());
            while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
            const correctIndex =
              typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4
                ? q.correctIndex
                : 0;
            return {
              text: q.text.trim(),
              options: opts,
              correctIndex,
              explanation:
                typeof q.explanation === 'string' && q.explanation.trim()
                  ? q.explanation.trim()
                  : 'Verified key concept from this remediation module.',
            };
          });

        checkpoint =
          validQuestions.length > 0
            ? {
                questions: validQuestions,
                minCorrect: Math.min(
                  Math.max(Number(raw?.checkpoint?.minCorrect || 1), 1),
                  validQuestions.length,
                ),
              }
            : fallback[i].checkpoint;
      }

      sanitized.push({
        title: raw.title.trim(),
        type,
        order: i + 1,
        content: {
          text: textBody,
          ...(type !== CourseModuleType.TEXT && hasHttpUrl
            ? {
                fileUrl: raw.content.fileUrl,
                fileName: raw.content.fileName,
              }
            : {}),
        },
        ...(includeCheckpoints && checkpoint ? { checkpoint } : {}),
      });
    }

    return sanitized;
  }

  private buildTemplateModules(
    jobTitle: string,
    skills: string[],
    moduleCount: number,
    includeCheckpoints: boolean,
  ): Omit<CourseModule, '_id'>[] {
    const skillPool =
      skills.length > 0 ? skills : ['System Architecture', 'Testing', 'Security', 'Performance'];

    return Array.from({ length: moduleCount }).map((_, idx) => {
      const skill = skillPool[idx % skillPool.length];
      return {
        title: `Module ${idx + 1}: Mastering ${skill} for ${jobTitle}`,
        type: CourseModuleType.TEXT,
        order: idx + 1,
        content: {
          text:
            `Remediation Focus: ${skill}\n\n` +
            `1. Core Design Patterns: Review idiomatic ${skill} architecture and boundary validation.\n` +
            `2. Production Pitfalls: Identify common failure modes, latency bottlenecks, and security gaps.\n` +
            `3. Applied Checklist: Practice implementing deterministic tests before attempting the final assessment.`,
        },
        ...(includeCheckpoints
          ? {
              checkpoint: {
                minCorrect: 1,
                questions: [
                  {
                    text: `Which practice best demonstrates production readiness in ${skill}?`,
                    options: [
                      'Validating boundaries and verifying behavior with automated tests',
                      'Skipping error handling to reduce code length',
                      'Sharing mutable global state across concurrent requests',
                      'Deploying unreviewed drafts directly to production',
                    ],
                    correctIndex: 0,
                    explanation: `Boundary validation and automated tests keep ${skill} implementations reliable under load.`,
                  },
                ],
              },
            }
          : {}),
      };
    });
  }

  private buildTemplateResponse(
    jobTitle: string,
    skills: string[],
    moduleCount: number,
    includeCheckpoints: boolean,
    extraWarnings: string[] = [],
  ): GeneratedCourseResponse {
    return {
      title: `${jobTitle} — Remediation & Readiness Course`,
      description: `Targeted ${moduleCount}-module grooming curriculum covering ${skills.join(', ') || 'core engineering fundamentals'}.`,
      modules: this.buildTemplateModules(jobTitle, skills, moduleCount, includeCheckpoints),
      source: 'template',
      modelUsed: 'skillverify-template-v1',
      warnings: [...extraWarnings, RULE_024_COURSE_WARNING],
    };
  }
}
