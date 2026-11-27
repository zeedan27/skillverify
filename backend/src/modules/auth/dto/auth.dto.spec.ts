import { BadRequestException, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserStatus, Role } from '@skillverify/shared';
import { JwtStrategy } from '../strategies/jwt.strategy';
import { LoginRequestDto, RegisterApplicantRequestDto } from './auth.dto';

describe('Auth Boundary DTOs & JwtStrategy (Slice 3.5C)', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  describe('class-validator DTO enforcement', () => {
    it('rejects unknown fields on LoginRequestDto (forbidNonWhitelisted)', async () => {
      await expect(
        pipe.transform(
          { email: 'user@test.com', password: 'Password123', role: 'admin' },
          { type: 'body', metatype: LoginRequestDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects invalid email and short password on RegisterApplicantRequestDto', async () => {
      await expect(
        pipe.transform(
          { email: 'not-an-email', password: '123', fullName: 'A', phone: '' },
          { type: 'body', metatype: RegisterApplicantRequestDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('accepts valid LoginRequestDto payload', async () => {
      const transformed = await pipe.transform(
        { email: 'user@test.com', password: 'Password123' },
        { type: 'body', metatype: LoginRequestDto },
      );
      expect(transformed.email).toBe('user@test.com');
    });
  });

  describe('JwtStrategy active-account enforcement', () => {
    it('rejects SUSPENDED and DELETED users and allows ACTIVE users', async () => {
      const mockConfig = {
        get: jest.fn().mockReturnValue('test_secret'),
      } as unknown as ConfigService;

      const mockUsersService: any = {
        findById: jest.fn(),
      };

      const strategy = new JwtStrategy(mockConfig, mockUsersService);
      const payload = { sub: 'u1', email: 'u@test.com', role: Role.APPLICANT };

      mockUsersService.findById.mockResolvedValueOnce({
        _id: 'u1',
        status: UserStatus.SUSPENDED,
      });
      await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);

      mockUsersService.findById.mockResolvedValueOnce({
        _id: 'u1',
        status: UserStatus.DELETED,
      });
      await expect(strategy.validate(payload)).rejects.toThrow(UnauthorizedException);

      mockUsersService.findById.mockResolvedValueOnce({
        _id: 'u1',
        status: UserStatus.ACTIVE,
      });
      await expect(strategy.validate(payload)).resolves.toEqual(payload);
    });
  });
});
