import { HttpException, HttpStatus, Injectable, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

export interface ValidationFieldError {
    field: string;
    message: string;
    code: string;
}

export function formatZodErrors(
    issues: ReadonlyArray<{ path: PropertyKey[]; message: string; code: string }>,
): ValidationFieldError[] {
    return issues.map((issue) => ({
        field: issue.path.join('.') || 'form',
        message: issue.message,
        code: issue.code,
    }));
}

@Injectable()
 
export class CustomZodValidationPipe<T = any> implements PipeTransform {
    // Accepts any zod schema (api, admin and @repo/shared all use zod 4).
    constructor(private readonly schema: z.ZodType) {}

    transform(value: unknown): T {
        if (value === undefined || value === null) {
            throw new HttpException(
                { statusCode: 400, message: 'Request body is required', errors: [] },
                HttpStatus.BAD_REQUEST,
            );
        }
        const result = this.schema.safeParse(value);
        if (!result.success) {
            const errors = formatZodErrors(result.error.issues);
            const error = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
            throw new HttpException(
                { statusCode: 400, message: 'Validation failed', errors, error },
                HttpStatus.BAD_REQUEST,
            );
        }
        return result.data as T;
    }
}
