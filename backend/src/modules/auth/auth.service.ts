import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import {
  RegisterApplicantDto,
  RegisterEmployerDto,
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  Role,
  TokenPayload,
  AuthTokens,
  UserStatus,
} from '@skillverify/shared';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

const LEGACY_JWT_PLACEHOLDER = 'skillverify_jwt_super_secret_key_2026_cse4181';
const LEGACY_REFRESH_PLACEHOLDER = 'skillverify_jwt_refresh_secret_key_2026_cse4181';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  onModuleInit() {
    if (this.configService.get<string>('NODE_ENV') === 'production') {
      const jwtSecret = this.configService.get<string>('JWT_SECRET');
      const refreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET');
      if (
        !jwtSecret ||
        jwtSecret === LEGACY_JWT_PLACEHOLDER ||
        !refreshSecret ||
        refreshSecret === LEGACY_REFRESH_PLACEHOLDER
      ) {
        throw new Error(
          'Production boot aborted: JWT_SECRET and JWT_REFRESH_SECRET must be set to non-placeholder secrets.',
        );
      }
    }
  }

  private sanitizeUser(user: any) {
    const obj = typeof user?.toObject === 'function' ? user.toObject() : { ...user };
    delete obj.passwordHash;
    delete obj.resetPasswordTokenHash;
    delete obj.resetPasswordExpiresAt;
    return obj;
  }

  async registerApplicant(dto: RegisterApplicantDto): Promise<{ user: any; tokens: AuthTokens }> {
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      role: Role.APPLICANT,
      fullName: dto.fullName,
      phone: dto.phone,
    });

    const tokens = await this.generateTokens(user._id.toString(), user.email, user.role);
    return { user: this.sanitizeUser(user), tokens };
  }

  async registerEmployer(dto: RegisterEmployerDto): Promise<{ user: any; tokens: AuthTokens }> {
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      role: Role.EMPLOYER,
      companyName: dto.companyName,
      companyWebsite: dto.companyWebsite,
      contactPerson: dto.contactPerson,
      phone: dto.phone,
    });

    const tokens = await this.generateTokens(user._id.toString(), user.email, user.role);
    return { user: this.sanitizeUser(user), tokens };
  }

  async login(dto: LoginDto): Promise<{ user: any; tokens: AuthTokens }> {
    const email = (dto.email || '').trim().toLowerCase();
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account suspended. Please contact platform administrator.');
    }

    if (user.status === UserStatus.DELETED) {
      throw new UnauthorizedException('This account has been deleted.');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokens(user._id.toString(), user.email, user.role);
    return { user: this.sanitizeUser(user), tokens };
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      const refreshSecret =
        this.configService.get<string>('JWT_REFRESH_SECRET') || LEGACY_REFRESH_PLACEHOLDER;
      const payload = this.jwtService.verify<TokenPayload>(refreshToken, {
        secret: refreshSecret,
      });

      const user = await this.usersService.findById(payload.sub);
      if (
        !user ||
        user.status === UserStatus.SUSPENDED ||
        user.status === UserStatus.DELETED
      ) {
        throw new UnauthorizedException('Invalid refresh session');
      }

      return this.generateTokens(user._id.toString(), user.email, user.role);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string; resetToken?: string }> {
    const email = (dto.email || '').trim().toLowerCase();
    const user = await this.usersService.findByEmail(email);
    const genericMessage =
      'If an account exists with that email, password reset instructions have been generated.';

    if (!user) {
      return { message: genericMessage };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await this.usersService.setResetPasswordToken(user._id.toString(), tokenHash, expiresAt);

    const isDevPreview =
      (this.configService.get<string>('NODE_ENV') || process.env.NODE_ENV) === 'development' &&
      (this.configService.get<string>('ALLOW_DEV_RESET_TOKEN_PREVIEW') ||
        process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW) === 'true';

    if (isDevPreview) {
      return {
        message: 'Password reset token generated (development preview enabled). Valid for 15 minutes.',
        resetToken: rawToken,
      };
    }

    return { message: genericMessage };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    if (!dto.token || !dto.token.trim()) {
      throw new BadRequestException('Reset token is required');
    }

    const tokenHash = crypto.createHash('sha256').update(dto.token.trim()).digest('hex');
    await this.usersService.consumeResetPasswordToken(tokenHash, dto.newPassword);
    return { message: 'Password has been successfully reset. You may now log in.' };
  }

  private async generateTokens(userId: string, email: string, role: Role): Promise<AuthTokens> {
    const payload: TokenPayload = { sub: userId, email, role };

    const jwtSecret = this.configService.get<string>('JWT_SECRET') || LEGACY_JWT_PLACEHOLDER;
    const refreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET') || LEGACY_REFRESH_PLACEHOLDER;

    const accessToken = this.jwtService.sign(payload, {
      secret: jwtSecret,
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN') || '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: refreshSecret,
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d',
    });

    return { accessToken, refreshToken };
  }
}
