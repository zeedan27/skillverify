import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { Role } from '@skillverify/shared';
import { AiController } from './ai.controller';

describe('AiController (Slice 3.6C)', () => {
  let controller: AiController;
  let mockTokensBdService: any;
  let mockQuizGenerator: any;
  let mockCourseGenerator: any;
  let mockSkillBrief: any;
  const reflector = new Reflector();

  beforeEach(() => {
    mockTokensBdService = {
      getGatewayStatus: jest.fn(async ({ redactBilling }: { redactBilling?: boolean }) => ({
        tokensBd: {
          configured: true,
          reachable: true,
          defaultModel: 'deepseek-ai/deepseek-v4.1-flash-1017',
          planName: redactBilling ? null : 'Pro Monthly',
          planTier: redactBilling ? null : 'monthly',
          walletBalanceUsd: redactBilling ? null : 12.5,
          monthlySpendCapUsd: redactBilling ? null : 25,
          models: [],
        },
        ollama: {
          host: 'http://127.0.0.1:11434',
          cloudModel: 'gemma4:31b-cloud',
          localModel: 'llama3:latest',
        },
      })),
    };
    mockQuizGenerator = {
      generateQuestions: jest.fn().mockResolvedValue({
        questions: [],
        source: 'template',
      }),
    };
    mockCourseGenerator = {
      generateCourseDraft: jest.fn().mockResolvedValue({
        title: 'Draft Course',
        description: 'Desc',
        modules: [],
        source: 'template',
      }),
    };
    mockSkillBrief = {
      generateSkillGapBrief: jest.fn().mockResolvedValue({
        jobId: 'job-1',
        matchPercent: 75,
        matchedSkills: ['TypeScript'],
        missingSkills: ['NestJS'],
        summary: 'Summary',
        studySteps: [],
        source: 'template',
      }),
    };

    controller = new (AiController as any)(
      mockQuizGenerator,
      mockCourseGenerator,
      mockSkillBrief,
      mockTokensBdService,
    );
  });

  it('GET /api/ai/status redacts billing fields for APPLICANT and preserves them for EMPLOYER/ADMIN', async () => {
    const appStatus = await (controller as any).getStatus({
      sub: 'app-1',
      email: 'a@test.com',
      role: Role.APPLICANT,
    });
    expect(mockTokensBdService.getGatewayStatus).toHaveBeenCalledWith({ redactBilling: true });
    expect(appStatus.data.tokensBd.walletBalanceUsd).toBeNull();
    expect(appStatus.data.tokensBd.monthlySpendCapUsd).toBeNull();

    const empStatus = await (controller as any).getStatus({
      sub: 'emp-1',
      email: 'e@test.com',
      role: Role.EMPLOYER,
    });
    expect(mockTokensBdService.getGatewayStatus).toHaveBeenCalledWith({ redactBilling: false });
    expect(empStatus.data.tokensBd.walletBalanceUsd).toBe(12.5);
  });

  it('enforces @Roles metadata and delegates generate-course and skill-gap-brief endpoints', async () => {
    const statusRoles = reflector.get<Role[]>(ROLES_KEY, (AiController.prototype as any).getStatus);
    const courseRoles = reflector.get<Role[]>(
      ROLES_KEY,
      (AiController.prototype as any).generateCourse,
    );
    const briefRoles = reflector.get<Role[]>(
      ROLES_KEY,
      (AiController.prototype as any).generateSkillBrief,
    );

    expect(statusRoles).toEqual([Role.APPLICANT, Role.EMPLOYER, Role.ADMIN]);
    expect(courseRoles).toEqual([Role.EMPLOYER, Role.ADMIN]);
    expect(briefRoles).toEqual([Role.APPLICANT, Role.ADMIN]);

    const courseRes = await (controller as any).generateCourse(
      { sub: 'emp-1', email: 'e@test.com', role: Role.EMPLOYER },
      { jobId: 'job-1', moduleCount: 4 },
    );
    expect(courseRes.success).toBe(true);
    expect(courseRes.data.title).toBe('Draft Course');

    const briefRes = await (controller as any).generateSkillBrief(
      { sub: 'app-1', email: 'a@test.com', role: Role.APPLICANT },
      { jobId: 'job-1' },
    );
    expect(briefRes.success).toBe(true);
    expect(briefRes.data.matchPercent).toBe(75);
  });
});
