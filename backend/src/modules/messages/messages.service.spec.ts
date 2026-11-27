import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { MessagesService } from './messages.service';
import { Message } from './schemas/message.schema';
import { Job } from '../jobs/schemas/job.schema';
import { QuizAttempt } from '../quiz/schemas/quiz-attempt.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { QuizAttemptState, Role } from '@skillverify/shared';

describe('MessagesService Thread Authorization (RULE-021)', () => {
  let service: MessagesService;
  let mockMessageModel: any;
  let mockJobModel: any;
  let mockAttemptModel: any;

  beforeEach(async () => {
    mockMessageModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([{ _id: 'msg1', body: 'Hello' }]),
        }),
      }),
    };

    mockJobModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'job1',
          employerId: 'emp1',
          title: 'Backend Engineer',
        }),
      }),
    };

    mockAttemptModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        { provide: getModelToken(Message.name), useValue: mockMessageModel },
        { provide: getModelToken(Job.name), useValue: mockJobModel },
        { provide: getModelToken(QuizAttempt.name), useValue: mockAttemptModel },
        {
          provide: NotificationsService,
          useValue: { notify: jest.fn().mockResolvedValue(null) },
        },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
  });

  it('allows a PASSED applicant to read thread with the owning employer', async () => {
    mockAttemptModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        jobId: 'job1',
        applicantId: 'app1',
        state: QuizAttemptState.PASSED,
      }),
    });

    const applicant = { sub: 'app1', email: 'app@test.com', role: Role.APPLICANT };
    const thread = await service.getThread(applicant, 'job1', 'emp1');

    expect(thread).toHaveLength(1);
    expect(mockAttemptModel.findOne).toHaveBeenCalledWith({
      jobId: 'job1',
      applicantId: 'app1',
      state: { $in: [QuizAttemptState.PASSED, QuizAttemptState.FINAL_PASSED] },
    });
  });

  it('rejects a non-passed applicant attempting to read a thread (RULE-021)', async () => {
    mockAttemptModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });

    const applicant = { sub: 'app1', email: 'app@test.com', role: Role.APPLICANT };
    await expect(service.getThread(applicant, 'job1', 'emp1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects an applicant attempting to read a thread with a non-owner partnerId', async () => {
    const applicant = { sub: 'app1', email: 'app@test.com', role: Role.APPLICANT };
    await expect(service.getThread(applicant, 'job1', 'emp-other')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a non-owning employer attempting to read a thread', async () => {
    const otherEmployer = { sub: 'emp2', email: 'other@test.com', role: Role.EMPLOYER };
    await expect(service.getThread(otherEmployer, 'job1', 'app1')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
