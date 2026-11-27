import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AiController } from './ai.controller';
import { CourseGeneratorService } from './course-generator.service';
import { QuizGeneratorService } from './quiz-generator.service';
import { SkillBriefService } from './skill-brief.service';
import { TokensBdGatewayService } from './tokens-bd.service';
import { Job, JobSchema } from '../jobs/schemas/job.schema';
import { User, UserSchema } from '../users/schemas/user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Job.name, schema: JobSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [AiController],
  providers: [
    TokensBdGatewayService,
    QuizGeneratorService,
    CourseGeneratorService,
    SkillBriefService,
  ],
  exports: [
    TokensBdGatewayService,
    QuizGeneratorService,
    CourseGeneratorService,
    SkillBriefService,
  ],
})
export class AiModule {}
