import { BadRequestException, ForbiddenException, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { CourseModuleType, Role } from '@skillverify/shared';
import { Job } from '../jobs/schemas/job.schema';
import { User } from '../users/schemas/user.schema';
import { CourseGeneratorService } from './course-generator.service';
import { GenerateQuizAiRequestDto } from './dto/ai.dto';
import { SkillBriefService } from './skill-brief.service';
import { TokensBdGatewayService } from './tokens-bd.service';

describe('CourseGeneratorService & SkillBriefService (Slice 3.6B)', () => {
  let courseService: CourseGeneratorService;
  let skillBriefService: SkillBriefService;
  let mockJobModel: any;
  let mockUserModel: any;

  beforeEach(async () => {
    mockJobModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'job-1',
          employerId: 'emp-1',
          title: 'Fullstack TypeScript Engineer',
          description: 'Build NestJS APIs and React SPAs with MongoDB.',
          requiredSkills: ['TypeScript', 'NestJS', 'MongoDB', 'React'],
          location: 'Dhaka',
        }),
      }),
    };

    mockUserModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'app-1',
          fullName: 'Alex Mercer',
          headline: 'Frontend Developer',
          skills: ['TypeScript', 'React'],
          experience: [{ company: 'Acme', title: 'Junior Dev', isCurrent: true }],
        }),
      }),
    };

    const gateway = new TokensBdGatewayService({
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseGeneratorService,
        SkillBriefService,
        { provide: getModelToken(Job.name), useValue: mockJobModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: TokensBdGatewayService, useValue: gateway },
      ],
    }).compile();

    courseService = module.get<CourseGeneratorService>(CourseGeneratorService);
    skillBriefService = module.get<SkillBriefService>(SkillBriefService);
  });

  describe('CourseGeneratorService.generateCourseDraft', () => {
    it('rejects non-owning employers with ForbiddenException', async () => {
      const otherEmployer = { sub: 'emp-2', email: 'other@test.com', role: Role.EMPLOYER };
      await expect(
        courseService.generateCourseDraft(otherEmployer, { jobId: 'job-1' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('clamps moduleCount (3..6), attaches RULE-019 checkpoints, and emits RULE-024 warning', async () => {
      const owner = { sub: 'emp-1', email: 'owner@test.com', role: Role.EMPLOYER };

      const draft = await courseService.generateCourseDraft(owner, {
        jobId: 'job-1',
        moduleCount: 99,
        includeCheckpoints: true,
        provider: 'template',
      });

      expect(draft.source).toBe('template');
      expect(draft.modules).toHaveLength(6);
      expect(draft.modules[0].order).toBe(1);
      expect(
        draft.modules.every((m) =>
          [CourseModuleType.TEXT, CourseModuleType.VIDEO, CourseModuleType.FILE].includes(m.type),
        ),
      ).toBe(true);
      expect(draft.modules.every((m) => Boolean(m.checkpoint?.questions?.length))).toBe(true);
      expect(draft.warnings?.some((w) => w.includes('RULE-024'))).toBe(true);

      const noCheckpointDraft = await courseService.generateCourseDraft(owner, {
        jobId: 'job-1',
        moduleCount: 1,
        includeCheckpoints: false,
        provider: 'template',
      });
      expect(noCheckpointDraft.modules).toHaveLength(3);
      expect(noCheckpointDraft.modules.every((m) => m.checkpoint === undefined)).toBe(true);
    });
  });

  describe('SkillBriefService.generateSkillGapBrief (RULE-026)', () => {
    it('computes matchedSkills/missingSkills from Job + User only and produces prioritized studySteps', async () => {
      const applicant = { sub: 'app-1', email: 'app@test.com', role: Role.APPLICANT };

      const brief = await skillBriefService.generateSkillGapBrief(applicant, {
        jobId: 'job-1',
        provider: 'template',
      });

      expect(brief.jobId).toBe('job-1');
      expect(brief.matchPercent).toBe(50);
      expect(brief.matchedSkills).toEqual(['TypeScript', 'React']);
      expect(brief.missingSkills).toEqual(['NestJS', 'MongoDB']);
      expect(brief.studySteps.length).toBeGreaterThanOrEqual(2);
      expect(brief.studySteps[0].priority).toBe('high');
      expect(brief.studySteps[0].focusTopics.length).toBeGreaterThan(0);
      expect(brief.studySteps[0].practiceTask.length).toBeGreaterThan(0);
      expect(brief.source).toBe('template');
    });

    it('validates MongoId on AI DTOs and rejects empty LLM course/brief outputs without misattributing source', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          { jobId: 'bad-id' },
          { type: 'body', metatype: GenerateQuizAiRequestDto },
        ),
      ).rejects.toThrow(BadRequestException);

      const originalFetch = global.fetch;
      try {
        // Mock Ollama returning empty modules -> explicit ollama-cloud must throw 503, not return source='gemma4-cloud'
        global.fetch = jest.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ response: JSON.stringify({ title: 'Empty', modules: [] }) }),
        }) as any;

        const owner = { sub: 'emp-1', email: 'owner@test.com', role: Role.EMPLOYER };
        await expect(
          courseService.generateCourseDraft(owner, {
            jobId: 'job-1',
            provider: 'ollama-cloud',
          }),
        ).rejects.toThrow(ServiceUnavailableException);

        // In auto mode, empty LLM modules fall back to template (never attributed to gemma4-cloud)
        const autoFallback = await courseService.generateCourseDraft(owner, {
          jobId: 'job-1',
          provider: 'auto',
        });
        expect(autoFallback.source).toBe('template');
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});
