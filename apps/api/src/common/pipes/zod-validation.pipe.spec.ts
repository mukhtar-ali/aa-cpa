import { HttpException } from '@nestjs/common';
import { ContactRequestSchema } from '@repo/shared';
import { CustomZodValidationPipe } from './zod-validation.pipe';

describe('CustomZodValidationPipe', () => {
    it('returns structured errors with field, message, and zod issue code while preserving error strings', () => {
        const pipe = new CustomZodValidationPipe(ContactRequestSchema);
        let thrown: HttpException | undefined;
        try {
            pipe.transform({
                fullName: 'a'.repeat(101),
                mobile: '123',
                email: 'not-an-email',
                message: 'short',
                consent: true,
                website: '',
                startedAt: Date.now() - 5000,
            });
        } catch (err) {
            thrown = err as HttpException;
        }

        expect(thrown).toBeInstanceOf(HttpException);
        const body = thrown!.getResponse() as {
            statusCode: number;
            message: string;
            errors: Array<{ field: string; message: string; code: string }>;
            error: string[];
        };
        expect(body.statusCode).toBe(400);
        expect(body.message).toBe('Validation failed');
        expect(body.errors).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ field: 'fullName', code: 'too_big' }),
                expect.objectContaining({ field: 'mobile', code: 'invalid_format' }),
                expect.objectContaining({ field: 'email', code: 'invalid_format' }),
                expect.objectContaining({ field: 'message', code: 'too_small' }),
            ]),
        );
        expect(body.error.some((line) => line.startsWith('fullName:'))).toBe(true);
    });
});
