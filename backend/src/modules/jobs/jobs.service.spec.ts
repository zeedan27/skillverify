import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { JobsService } from './jobs.service';
import { Job } from './schemas/job.schema';

describe('JobsService Regex Safety', () => {
  let service: JobsService;
  let mockJobModel: any;

  beforeEach(async () => {
    mockJobModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobsService,
        { provide: getModelToken(Job.name), useValue: mockJobModel },
      ],
    }).compile();

    service = module.get<JobsService>(JobsService);
  });

  it('escapes regex metacharacters in search, location, and skills filters without throwing', async () => {
    await expect(
      service.findAll({
        search: 'C++',
        location: 'Dhaka (Remote)',
        skills: ['C++', 'Node.js'],
      }),
    ).resolves.toEqual([]);

    expect(mockJobModel.find).toHaveBeenCalledTimes(1);
    const filter = mockJobModel.find.mock.calls[0][0];

    expect(filter.$or[0].title.$regex).toBe('C\\+\\+');
    expect(filter.$or[2].requiredSkills.$in[0].source).toBe('C\\+\\+');
    expect(filter.location.$regex).toBe('Dhaka \\(Remote\\)');
    expect(filter.requiredSkills.$in[0].source).toBe('C\\+\\+');
    expect(filter.requiredSkills.$in[1].source).toBe('Node\\.js');
  });
});
