import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { User } from '../users/schemas/user.schema';
import { Role, UserStatus } from '@skillverify/shared';

describe('AuthService & UsersService Security (Slice 3.4)', () => {
  let authService: AuthService;
  let usersService: UsersService;
  let mockUsersService: any;
  let mockJwtService: any;
  let mockConfigService: any;
  let mockUserModel: any;

  const originalEnv = { ...process.env };

  beforeEach(async () => {
    process.env = { ...originalEnv };

    mockUsersService = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      findById: jest.fn(),
      setResetPasswordToken: jest.fn().mockResolvedValue(undefined),
      consumeResetPasswordToken: jest.fn().mockResolvedValue(undefined),
      resetPassword: jest.fn(),
    };

    mockJwtService = {
      sign: jest.fn().mockReturnValue('signed-jwt'),
      verify: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn((key: string) => process.env[key]),
    };

    mockUserModel = {
      findOne: jest.fn(),
      findOneAndUpdate: jest.fn(),
      findByIdAndUpdate: jest.fn(),
    };

    const authModule: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    const usersModule: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
      ],
    }).compile();

    authService = authModule.get<AuthService>(AuthService);
    usersService = usersModule.get<UsersService>(UsersService);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('Password Reset Token Hashing & No HTTP Leak', () => {
    it('stores SHA-256 token hash and omits resetToken from HTTP response by default', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW;

      mockUsersService.findByEmail.mockResolvedValue({
        _id: 'user-1',
        email: 'user@test.com',
        role: Role.APPLICANT,
      });

      const res = await authService.forgotPassword({ email: 'user@test.com' });

      expect(res.resetToken).toBeUndefined();
      expect(mockUsersService.setResetPasswordToken).toHaveBeenCalledTimes(1);
      const [userId, tokenHash, expiresAt] =
        mockUsersService.setResetPasswordToken.mock.calls[0];
      expect(userId).toBe('user-1');
      expect(tokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(expiresAt).toBeInstanceOf(Date);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('exposes resetToken ONLY when NODE_ENV=development and ALLOW_DEV_RESET_TOKEN_PREVIEW=true', async () => {
      process.env.NODE_ENV = 'development';
      process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW = 'true';

      mockUsersService.findByEmail.mockResolvedValue({
        _id: 'user-1',
        email: 'user@test.com',
        role: Role.APPLICANT,
      });

      const res = await authService.forgotPassword({ email: 'user@test.com' });

      expect(res.resetToken).toMatch(/^[a-f0-9]{64}$/);
      const [, storedHash] = mockUsersService.setResetPasswordToken.mock.calls[0];
      const expectedHash = crypto
        .createHash('sha256')
        .update(res.resetToken!)
        .digest('hex');
      expect(storedHash).toBe(expectedHash);
    });

    it('hashes submitted reset token with SHA-256 and delegates single-use consumption', async () => {
      const rawToken = 'a'.repeat(64);
      const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      await authService.resetPassword({ token: rawToken, newPassword: 'NewPassword123' });

      expect(mockUsersService.consumeResetPasswordToken).toHaveBeenCalledWith(
        expectedHash,
        'NewPassword123',
      );
    });

    it('propagates BadRequestException when reset token is expired or replayed', async () => {
      mockUsersService.consumeResetPasswordToken.mockRejectedValue(
        new BadRequestException('Reset token has expired or is invalid. Please request a new one.'),
      );

      await expect(
        authService.resetPassword({ token: 'bad-token', newPassword: 'NewPassword123' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('UsersService.consumeResetPasswordToken atomically claims and clears token via findOneAndUpdate', async () => {
      mockUserModel.findOneAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'user-1' }),
      });

      await expect(
        usersService.consumeResetPasswordToken('a'.repeat(64), 'StrongPass123'),
      ).resolves.toBeUndefined();

      expect(mockUserModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
      const [filter, update] = mockUserModel.findOneAndUpdate.mock.calls[0];
      expect(filter.resetPasswordTokenHash).toBe('a'.repeat(64));
      expect(update.$unset).toEqual({
        resetPasswordTokenHash: 1,
        resetPasswordExpiresAt: 1,
      });

      mockUserModel.findOneAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      await expect(
        usersService.consumeResetPasswordToken('a'.repeat(64), 'StrongPass123'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Refresh Token Account Status Enforcement', () => {
    it('rejects DELETED and SUSPENDED users on refreshToken', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 'user-1', email: 'u@test.com', role: Role.APPLICANT });

      mockUsersService.findById.mockResolvedValueOnce({
        _id: 'user-1',
        status: UserStatus.DELETED,
      });
      await expect(authService.refreshToken('valid-refresh')).rejects.toThrow(
        UnauthorizedException,
      );

      mockUsersService.findById.mockResolvedValueOnce({
        _id: 'user-1',
        status: UserStatus.SUSPENDED,
      });
      await expect(authService.refreshToken('valid-refresh')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('Public Portfolio Slug Validation & Conflict Check (RULE-023)', () => {
    it('normalizes valid publicSlug and persists update', async () => {
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockUserModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'user-1',
          isPublic: true,
          publicSlug: 'alex_mercer-dev',
        }),
      });

      const updated = await usersService.updateProfile('user-1', {
        isPublic: true,
        publicSlug: '  Alex_Mercer-Dev ',
      });

      expect(updated.publicSlug).toBe('alex_mercer-dev');
      expect(mockUserModel.findOne).toHaveBeenCalledWith({
        publicSlug: 'alex_mercer-dev',
        _id: { $ne: 'user-1' },
      });
    });

    it('rejects invalid publicSlug format with BadRequestException', async () => {
      await expect(
        usersService.updateProfile('user-1', { publicSlug: 'bad slug!!' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate publicSlug with ConflictException (409)', async () => {
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'other-user' }),
      });

      await expect(
        usersService.updateProfile('user-1', { publicSlug: 'taken-slug' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('JWT Secret Startup Enforcement (Important #1)', () => {
    it('throws in production when secrets are missing, < 32 chars, or legacy placeholders', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      delete process.env.JWT_REFRESH_SECRET;
      expect(() => authService.onModuleInit()).toThrow();

      process.env.JWT_SECRET = 'short-secret';
      process.env.JWT_REFRESH_SECRET = 'a'.repeat(32);
      expect(() => authService.onModuleInit()).toThrow();

      process.env.JWT_SECRET = 'skillverify_jwt_super_secret_key_2026_cse4181';
      process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
      expect(() => authService.onModuleInit()).toThrow();
    });

    it('throws in staging or unset NODE_ENV when secrets are missing or placeholders', () => {
      process.env.NODE_ENV = 'staging';
      delete process.env.JWT_SECRET;
      delete process.env.JWT_REFRESH_SECRET;
      expect(() => authService.onModuleInit()).toThrow();

      delete process.env.NODE_ENV;
      process.env.JWT_SECRET = 'skillverify_jwt_super_secret_key_2026_cse4181';
      process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
      expect(() => authService.onModuleInit()).toThrow();
    });

    it('succeeds in production/staging with >= 32-char non-placeholder secrets and in development/test fallback', () => {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'x'.repeat(32);
      process.env.JWT_REFRESH_SECRET = 'y'.repeat(32);
      expect(() => authService.onModuleInit()).not.toThrow();

      process.env.NODE_ENV = 'development';
      delete process.env.JWT_SECRET;
      delete process.env.JWT_REFRESH_SECRET;
      expect(() => authService.onModuleInit()).not.toThrow();

      process.env.NODE_ENV = 'test';
      expect(() => authService.onModuleInit()).not.toThrow();
    });
  });
});
