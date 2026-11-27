import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { ApiResponse, AuthTokens } from '@skillverify/shared';
import {
  ForgotPasswordRequestDto,
  LoginRequestDto,
  RefreshTokenRequestDto,
  RegisterApplicantRequestDto,
  RegisterEmployerRequestDto,
  ResetPasswordRequestDto,
} from './dto/auth.dto';

const AUTH_THROTTLE = {
  default: {
    limit: Number(process.env.THROTTLE_LIMIT_AUTH || 10),
    ttl: Number(process.env.THROTTLE_TTL_MS || 60000),
  },
};

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register/applicant')
  @Throttle(AUTH_THROTTLE)
  async registerApplicant(
    @Body() dto: RegisterApplicantRequestDto,
  ): Promise<ApiResponse<{ user: any; tokens: AuthTokens }>> {
    const result = await this.authService.registerApplicant(dto);
    return {
      success: true,
      data: result,
      message: 'Applicant registered successfully',
      timestamp: new Date().toISOString(),
    };
  }

  @Post('register/employer')
  @Throttle(AUTH_THROTTLE)
  async registerEmployer(
    @Body() dto: RegisterEmployerRequestDto,
  ): Promise<ApiResponse<{ user: any; tokens: AuthTokens }>> {
    const result = await this.authService.registerEmployer(dto);
    return {
      success: true,
      data: result,
      message: 'Employer registered successfully',
      timestamp: new Date().toISOString(),
    };
  }

  @Post('login')
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginRequestDto,
  ): Promise<ApiResponse<{ user: any; tokens: AuthTokens }>> {
    const result = await this.authService.login(dto);
    return {
      success: true,
      data: result,
      message: 'Login successful',
      timestamp: new Date().toISOString(),
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenRequestDto): Promise<ApiResponse<AuthTokens>> {
    const tokens = await this.authService.refreshToken(dto.refreshToken);
    return {
      success: true,
      data: tokens,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('forgot-password')
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordRequestDto): Promise<ApiResponse<any>> {
    const result = await this.authService.forgotPassword(dto);
    return {
      success: true,
      data: result,
      message: result.message,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('reset-password')
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordRequestDto): Promise<ApiResponse<any>> {
    const result = await this.authService.resetPassword(dto);
    return {
      success: true,
      data: null,
      message: result.message,
      timestamp: new Date().toISOString(),
    };
  }
}
