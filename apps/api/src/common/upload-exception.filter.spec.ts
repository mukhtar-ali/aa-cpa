import { ArgumentsHost } from '@nestjs/common';
import { MulterError } from 'multer';
import { UploadExceptionFilter } from './upload-exception.filter';

function run(error: MulterError) {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as unknown as ArgumentsHost;
    new UploadExceptionFilter().catch(error, host);
    return { status: status.mock.calls[0][0], body: json.mock.calls[0][0] };
}

describe('UploadExceptionFilter', () => {
    it('answers 400 for a wrong form field name instead of 500', () => {
        const { status, body } = run(new MulterError('LIMIT_UNEXPECTED_FILE', 'file'));
        expect(status).toBe(400);
        expect(body.message).toContain('Unexpected file field');
    });

    it('answers 413 for a file over the limit', () => {
        expect(run(new MulterError('LIMIT_FILE_SIZE', 'image')).status).toBe(413);
    });

    it('answers 400 for other upload limits', () => {
        expect(run(new MulterError('LIMIT_FILE_COUNT')).status).toBe(400);
    });
});
