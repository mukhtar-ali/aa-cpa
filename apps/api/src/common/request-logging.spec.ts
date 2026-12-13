import { createServer, request, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import pinoHttp from 'pino-http';
import { requestLogRedaction } from './request-logging';

/** Sends one request through the real logger and returns what was written, both for the request line and a log call inside it. */
async function logged(path: string, headers: Record<string, string>) {
    let output = '';
    const stream = new Writable({
        write(chunk, _encoding, done) {
            output += chunk.toString();
            done();
        },
    });
    const logger = pinoHttp({ ...requestLogRedaction }, stream);
    const seen: Record<string, unknown> = {};
    const server: Server = createServer((req, res) => {
        logger(req, res);
        req.log.info('inside the handler');
        res.setHeader('set-cookie', 'refresh=secret-set-cookie; HttpOnly');
        res.setHeader('location', '/files/get?key=a.pdf&sig=secret-location');
        res.on('finish', () => Object.assign(seen, { authorization: req.headers.authorization, referer: req.headers.referer, url: req.url }));
        res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    await new Promise<void>((resolve, reject) => {
        request({ host: '127.0.0.1', port, path, headers }, (res) => res.resume().on('end', resolve))
            .on('error', reject)
            .end();
    });
    await new Promise<void>((resolve) => server.close(() => resolve()));
    return { output, seen };
}

describe('request log redaction', () => {
    const headers = {
        authorization: 'Bearer secret-access',
        cookie: 'refresh=secret-cookie',
        'x-csrf-token': 'secret-csrf',
        'x-preview-token': 'secret-preview',
        'x-web-server-key': 'secret-web-server',
        referer: 'https://admin.example.com/reset?token=secret-referer',
        'user-agent': 'probe-agent',
    };
    const path = '/api/files/download?key=a.pdf&exp=1&sig=secret-signature&token=secret-query';

    it('writes no credential or signed link, in the request line or in logs made during the request', async () => {
        const { output } = await logged(path, headers);

        expect(output.trim().split('\n')).toHaveLength(2);
        expect(output).not.toContain('secret-');
    });

    it('keeps what is needed to follow a request', async () => {
        const { output } = await logged(path, headers);

        expect(output).toContain('/api/files/download?key=a.pdf&exp=1&sig=[Redacted]&token=[Redacted]');
        expect(output).toContain('probe-agent');
        expect(output).toContain('https://admin.example.com/reset?token=[Redacted]');
    });

    it('leaves the live request untouched', async () => {
        const { seen } = await logged(path, headers);

        expect(seen).toEqual({ authorization: headers.authorization, referer: headers.referer, url: path });
    });
});
