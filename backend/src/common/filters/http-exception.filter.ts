import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiError } from '@skillverify/shared';

function redactSensitiveText(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/([a-z][a-z0-9+.-]*:\/\/[^:/@\s]+:)([^@\s]+)(@)/gi, '$1[REDACTED]$3')
    .replace(/-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/([A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)\s*=\s*)([^\s,;]+)/gi, '$1[REDACTED]')
    .replace(
      /((?:"|')?[a-z0-9_]*(?:key|secret|token|password)(?:"|')?\s*:\s*(?:"|')?)([^"',}\s]+)((?:"|')?)/gi,
      '$1[REDACTED]$3',
    );
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse: any =
      exception instanceof HttpException ? exception.getResponse() : null;

    const isProd = process.env.NODE_ENV === 'production';
    let message = 'Internal server error';
    let errors: Record<string, string[]> | undefined;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (exceptionResponse && typeof exceptionResponse === 'object') {
      if (Array.isArray(exceptionResponse.message)) {
        message = exceptionResponse.message[0] || message;
        errors = { validation: exceptionResponse.message };
      } else if (typeof exceptionResponse.message === 'string' && exceptionResponse.message) {
        message = exceptionResponse.message;
      }
    } else if (!isProd && exception instanceof Error) {
      message = exception.message;
    }

    const timestamp = new Date().toISOString();
    const method = request?.method || 'UNKNOWN';
    const rawUrl = request?.originalUrl || request?.url || 'unknown';
    const path = rawUrl.split('?')[0];
    const requestIdHeader =
      request?.headers?.['x-request-id'] || request?.headers?.['x-tokens-request-id'];
    const rawRequestId = Array.isArray(requestIdHeader)
      ? requestIdHeader[0]
      : requestIdHeader;
    const requestId = rawRequestId
      ? String(rawRequestId).replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64) || undefined
      : undefined;

    const logMessage = redactSensitiveText(
      exception instanceof Error ? exception.message : message,
    );
    const level = status >= 500 ? 'error' : 'warn';
    const logPayload = JSON.stringify({
      level,
      statusCode: status,
      method,
      path,
      requestId,
      message: logMessage,
      errorName: exception instanceof Error ? exception.name : 'UnknownError',
      timestamp,
    });

    if (status >= 500) {
      this.logger.error(logPayload);
    } else if (status >= 400) {
      this.logger.warn(logPayload);
    }

    const errorPayload: ApiError = {
      success: false,
      statusCode: status,
      message,
      errors,
      timestamp,
    };

    response.status(status).json(errorPayload);
  }
}
