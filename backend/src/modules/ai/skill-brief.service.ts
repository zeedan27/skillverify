import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  AiEngineProvider,
  GenerateSkillBriefDto,
  JobStatus,
  Role,
  SkillGapBriefResponse,
  TokenPayload,
} from '@skillverify/shared';
import { Job, JobDocument } from '../jobs/schemas/job.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { TokensBdGatewayService } from './tokens-bd.service';

@Injectable()
export class SkillBriefService {
  private readonly logger = new Logger(SkillBriefService.name);

  // RULE-026: Strictly depends ONLY on Job + User metadata — never Quiz or QuizAttempt
  constructor(
    @InjectModel(Job.name) private readonly jobModel: Model<JobDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly tokensBdService: TokensBdGatewayService,
  ) {}

  async generateSkillGapBrief(
    user: TokenPayload,
    dto: GenerateSkillBriefDto,
  ): Promise<SkillGapBriefResponse> {
    const [job, applicant] = await Promise.all([
      this.jobModel.findById(dto.jobId).exec(),
      this.userModel.findById(user.sub).exec(),
    ]);

    if (!job) {
      throw new NotFoundException(`Job circular #${dto.jobId} not found`);
    }

    if (job.status === JobStatus.SUSPENDED && user.role !== Role.ADMIN) {
      throw new ForbiddenException('This job circular is currently suspended.');
    }

    const requiredSkills = (job.requiredSkills || []).map((s) => s.trim()).filter(Boolean);
    const applicantSkillSet = new Set(
      (applicant?.skills || []).map((s) => s.trim().toLowerCase()).filter(Boolean),
    );

    const matchedSkills: string[] = [];
    const missingSkills: string[] = [];

    for (const skill of requiredSkills) {
      if (applicantSkillSet.has(skill.toLowerCase())) {
        matchedSkills.push(skill);
      } else {
        missingSkills.push(skill);
      }
    }

    const matchPercent =
      requiredSkills.length > 0
        ? Math.round((matchedSkills.length / requiredSkills.length) * 100)
        : 100;

    const provider: AiEngineProvider = dto.provider || 'auto';
    this.tokensBdService.validateModelIfProvided(provider, dto.model);

    const ollama = this.tokensBdService.getOllamaConfig();

    if (provider === 'template') {
      return this.buildTemplateBrief(
        dto.jobId,
        job.title,
        matchPercent,
        matchedSkills,
        missingSkills,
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
          applicant?.headline || '',
          matchedSkills,
          missingSkills,
          matchPercent,
        );
        const res = await this.tokensBdService.chatJsonCompletion<any>({
          model: dto.model,
          systemPrompt,
          userPrompt,
          maxTokens: 2048,
          temperature: 0.3,
        });

        const sanitized = this.sanitizeBrief(
          res.data,
          dto.jobId,
          job.title,
          matchPercent,
          matchedSkills,
          missingSkills,
        );
        if (sanitized) {
          return {
            ...sanitized,
            source: 'tokens-bd',
            modelUsed: res.modelUsed,
            requestId: res.requestId,
          };
        }
        if (provider === 'tokens-bd') {
          throw new ServiceUnavailableException(
            'Tokens.bd returned an empty or invalid skill-gap study plan.',
          );
        }
      } catch (err: any) {
        if (provider === 'tokens-bd') throw err;
        this.logger.warn(`Tokens.bd skill-gap brief failed: ${err.message}`);
      }
    }

    if (provider === 'ollama-cloud' || provider === 'auto') {
      try {
        const { systemPrompt, userPrompt } = this.buildPrompts(
          job.title,
          job.description,
          applicant?.headline || '',
          matchedSkills,
          missingSkills,
          matchPercent,
        );
        const parsed = await this.tokensBdService.callOllamaJson<any>({
          model: ollama.cloudModel,
          systemPrompt,
          userPrompt,
          numPredict: 2048,
          temperature: 0.3,
          timeoutMs: 30_000,
        });
        const sanitized = this.sanitizeBrief(
          parsed,
          dto.jobId,
          job.title,
          matchPercent,
          matchedSkills,
          missingSkills,
        );
        if (sanitized) {
          return {
            ...sanitized,
            source: 'gemma4-cloud',
            modelUsed: ollama.cloudModel,
          };
        }
        if (provider === 'ollama-cloud') {
          throw new ServiceUnavailableException(
            'Ollama Cloud returned an empty skill-gap brief.',
          );
        }
      } catch (err: any) {
        if (provider === 'ollama-cloud') {
          throw err instanceof ServiceUnavailableException
            ? err
            : new ServiceUnavailableException(err?.message || 'Ollama Cloud unavailable');
        }
        this.logger.warn(`Ollama Cloud skill-gap brief failed: ${err.message}`);
      }
    }

    if (provider === 'ollama-local' || provider === 'auto') {
      try {
        const { systemPrompt, userPrompt } = this.buildPrompts(
          job.title,
          job.description,
          applicant?.headline || '',
          matchedSkills,
          missingSkills,
          matchPercent,
        );
        const parsed = await this.tokensBdService.callOllamaJson<any>({
          model: ollama.localModel,
          systemPrompt,
          userPrompt,
          numPredict: 2048,
          temperature: 0.3,
          timeoutMs: 20_000,
        });
        const sanitized = this.sanitizeBrief(
          parsed,
          dto.jobId,
          job.title,
          matchPercent,
          matchedSkills,
          missingSkills,
        );
        if (sanitized) {
          return {
            ...sanitized,
            source: 'llama3-local',
            modelUsed: ollama.localModel,
          };
        }
        if (provider === 'ollama-local') {
          throw new ServiceUnavailableException(
            'Ollama Local returned an empty skill-gap brief.',
          );
        }
      } catch (err: any) {
        if (provider === 'ollama-local') {
          throw err instanceof ServiceUnavailableException
            ? err
            : new ServiceUnavailableException(err?.message || 'Ollama Local unavailable');
        }
        this.logger.warn(`Ollama Local skill-gap brief failed: ${err.message}`);
      }
    }

    return this.buildTemplateBrief(
      dto.jobId,
      job.title,
      matchPercent,
      matchedSkills,
      missingSkills,
    );
  }

  private buildPrompts(
    jobTitle: string,
    description: string,
    applicantHeadline: string,
    matchedSkills: string[],
    missingSkills: string[],
    matchPercent: number,
  ) {
    const systemPrompt =
      'You are a Technical Career Coach on SkillVerify. Provide an honest, concise study plan based ONLY on public role requirements and the candidate profile. Return ONLY valid JSON.';

    const userPrompt = `Role: ${jobTitle}
Role Overview: ${description || jobTitle}
Candidate Headline: ${applicantHeadline || 'Software Applicant'}
Profile Match: ${matchPercent}%
Matched Skills: ${matchedSkills.join(', ') || 'None yet'}
Missing Skills: ${missingSkills.join(', ') || 'None (deepen mastery)'}

Return JSON strictly adhering to:
{
  "summary": "2-3 concise sentences diagnosing readiness and priority areas.",
  "studySteps": [
    {
      "skill": "Skill name",
      "priority": "high" | "medium" | "low",
      "focusTopics": ["Topic 1", "Topic 2"],
      "practiceTask": "One concrete hands-on exercise."
    }
  ]
}`;

    return { systemPrompt, userPrompt };
  }

  private sanitizeBrief(
    raw: any,
    jobId: string,
    jobTitle: string,
    matchPercent: number,
    matchedSkills: string[],
    missingSkills: string[],
  ): Omit<SkillGapBriefResponse, 'source'> | null {
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    const rawSteps = Array.isArray(raw.studySteps) ? raw.studySteps : [];
    const studySteps = rawSteps
      .filter((s: any) => s && typeof s.skill === 'string' && s.skill.trim().length > 0)
      .slice(0, 6)
      .map((s: any, idx: number) => ({
        skill: s.skill.trim(),
        priority: (['high', 'medium', 'low'].includes(s.priority)
          ? s.priority
          : idx < missingSkills.length
          ? 'high'
          : 'medium') as 'high' | 'medium' | 'low',
        focusTopics:
          Array.isArray(s.focusTopics) && s.focusTopics.length > 0
            ? s.focusTopics.slice(0, 4).map((t: any) => String(t).trim())
            : ['Core concepts', 'Edge-case handling'],
        practiceTask:
          typeof s.practiceTask === 'string' && s.practiceTask.trim()
            ? s.practiceTask.trim()
            : `Build a small focused exercise demonstrating ${s.skill.trim()}.`,
      }));

    if (studySteps.length === 0) {
      return null;
    }

    const fallback = this.buildTemplateBrief(
      jobId,
      jobTitle,
      matchPercent,
      matchedSkills,
      missingSkills,
    );

    const summary =
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : fallback.summary;

    return {
      jobId,
      matchPercent,
      matchedSkills,
      missingSkills,
      summary,
      studySteps,
    };
  }

  private buildTemplateBrief(
    jobId: string,
    jobTitle: string,
    matchPercent: number,
    matchedSkills: string[],
    missingSkills: string[],
  ): SkillGapBriefResponse {
    const targetSkills =
      missingSkills.length > 0
        ? missingSkills
        : matchedSkills.length > 0
        ? matchedSkills.slice(0, 2)
        : [jobTitle];

    const studySteps = targetSkills.map((skill, idx) => {
      const priority: 'high' | 'medium' | 'low' =
        missingSkills.length > 0
          ? idx === 0
            ? 'high'
            : idx < 3
            ? 'medium'
            : 'low'
          : 'low';
      return {
        skill,
        priority,
        focusTopics: [
          `${skill} core patterns & error boundaries`,
          `${skill} testing, security & performance trade-offs`,
        ],
        practiceTask: `Implement a timed 30-minute mini-module using ${skill} with automated boundary tests.`,
      };
    });

    const summary =
      missingSkills.length > 0
        ? `Your profile currently matches ${matchPercent}% of ${jobTitle} requirements. Focus first on closing gaps in ${missingSkills.slice(0, 3).join(', ')} before taking the proctored assessment.`
        : `Your profile covers ${matchPercent}% of the listed skills for ${jobTitle}. Use these targeted revision tasks to sharpen edge-case fluency before attempting the assessment.`;

    return {
      jobId,
      matchPercent,
      matchedSkills,
      missingSkills,
      summary,
      studySteps,
      source: 'template',
      modelUsed: 'skillverify-template-v1',
    };
  }
}
