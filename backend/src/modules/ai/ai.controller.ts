import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  AiGatewayStatusResponse,
  ApiResponse,
  GeneratedCourseResponse,
  GeneratedQuizResponse,
  Role,
  SkillGapBriefResponse,
  TokenPayload,
} from '@skillverify/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CourseGeneratorService } from './course-generator.service';
import {
  GenerateCourseAiRequestDto,
  GenerateQuizAiRequestDto,
  GenerateSkillBriefRequestDto,
} from './dto/ai.dto';
import { QuizGeneratorService } from './quiz-generator.service';
import { SkillBriefService } from './skill-brief.service';
import { TokensBdGatewayService } from './tokens-bd.service';

const AI_THROTTLE = {
  default: {
    limit: Number(process.env.THROTTLE_LIMIT_AI || 10),
    ttl: Number(process.env.THROTTLE_TTL_MS || 60000),
  },
};

@Controller('api/ai')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AiController {
  constructor(
    private readonly quizGeneratorService: QuizGeneratorService,
    private readonly courseGeneratorService: CourseGeneratorService,
    private readonly skillBriefService: SkillBriefService,
    private readonly tokensBdService: TokensBdGatewayService,
  ) {}

  @Get('status')
  @Roles(Role.APPLICANT, Role.EMPLOYER, Role.ADMIN)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async getStatus(
    @CurrentUser() user: TokenPayload,
  ): Promise<ApiResponse<AiGatewayStatusResponse>> {
    const status = await this.tokensBdService.getGatewayStatus({
      redactBilling: user.role === Role.APPLICANT,
    });
    return {
      success: true,
      data: status,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('generate-quiz')
  @Roles(Role.EMPLOYER, Role.ADMIN)
  @Throttle(AI_THROTTLE)
  async generateQuiz(
    @CurrentUser() user: TokenPayload,
    @Body() dto: GenerateQuizAiRequestDto,
  ): Promise<ApiResponse<GeneratedQuizResponse>> {
    const response = await this.quizGeneratorService.generateQuestions(user, dto);
    return {
      success: true,
      data: response,
      message: `Successfully generated ${response.questions.length} questions via ${response.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('generate-course')
  @Roles(Role.EMPLOYER, Role.ADMIN)
  @Throttle(AI_THROTTLE)
  async generateCourse(
    @CurrentUser() user: TokenPayload,
    @Body() dto: GenerateCourseAiRequestDto,
  ): Promise<ApiResponse<GeneratedCourseResponse>> {
    const response = await this.courseGeneratorService.generateCourseDraft(user, dto);
    return {
      success: true,
      data: response,
      message: `Successfully drafted ${response.modules.length} grooming modules via ${response.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('skill-gap-brief')
  @Roles(Role.APPLICANT, Role.ADMIN)
  @Throttle(AI_THROTTLE)
  async generateSkillBrief(
    @CurrentUser() user: TokenPayload,
    @Body() dto: GenerateSkillBriefRequestDto,
  ): Promise<ApiResponse<SkillGapBriefResponse>> {
    const response = await this.skillBriefService.generateSkillGapBrief(user, dto);
    return {
      success: true,
      data: response,
      message: `Generated skill-gap study plan via ${response.source}`,
      timestamp: new Date().toISOString(),
    };
  }
}
