import { ArgumentsHost, BadRequestException, Catch, ExceptionFilter, PayloadTooLargeException } from '@nestjs/common';
import { MulterError } from 'multer';
import { HttpExceptionFilter } from './exception.filter';

/**
 * Upload library errors as client errors. Nest maps them by message text, and multer 2 words some of them differently
 * ("Unexpected file field"), so a wrong form field name used to surface as a 500. The error code is stable.
 */
@Catch(MulterError)
export class UploadExceptionFilter implements ExceptionFilter {
    private readonly http = new HttpExceptionFilter();

    catch(error: MulterError, host: ArgumentsHost) {
        const exception =
            error.code === 'LIMIT_FILE_SIZE'
                ? new PayloadTooLargeException(error.message)
                : new BadRequestException(error.field ? `${error.message}: ${error.field}` : error.message);
        this.http.catch(exception, host);
    }
}
