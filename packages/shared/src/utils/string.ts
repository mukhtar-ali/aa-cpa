import { v4 as uuidv4 } from 'uuid';

export const createUniqueFilename = (filename: string): string => {
    return `${uuidv4()}-${filename}`;
};

/**
 * A uniformly random integer in [0, max) from the platform's cryptographic generator. Passwords and one-time codes must not
 * come from Math.random(), whose output can be predicted once enough of it has been seen. Rejection sampling avoids modulo bias.
 */
export const secureRandomInt = (max: number): number => {
    if (!Number.isInteger(max) || max < 1 || max > 0x100000000) throw new RangeError('max must be an integer from 1 to 2^32');
    const range = 0x100000000;
    const limit = range - (range % max);
    const buffer = new Uint32Array(1);
    do {
        globalThis.crypto.getRandomValues(buffer);
    } while (buffer[0]! >= limit);
    return buffer[0]! % max;
};

export const createRandomPassword = (length: number = 8): string => {
    const passwordLength = Math.max(length, 4);
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const special = '@$!%*?&';
    const allChars = lowercase + uppercase + numbers + special;
    const requiredChars = [
        lowercase.charAt(secureRandomInt(lowercase.length)),
        uppercase.charAt(secureRandomInt(uppercase.length)),
        numbers.charAt(secureRandomInt(numbers.length)),
        special.charAt(secureRandomInt(special.length)),
    ];
    const passwordChars = [...requiredChars];
    for (let i = requiredChars.length; i < passwordLength; i++) {
        passwordChars.push(allChars.charAt(secureRandomInt(allChars.length)));
    }
    for (let i = passwordChars.length - 1; i > 0; i--) {
        const j = secureRandomInt(i + 1);
        const temp = passwordChars[i]!;
        passwordChars[i] = passwordChars[j]!;
        passwordChars[j] = temp;
    }
    return passwordChars.join('');
};

export const createUniqueSlug = (text: string): string => {
    return text
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\w-]+/g, '')
        .replace(/--+/g, '-')
        .replace(/^-+/, '')
        .replace(/-+$/, '');
};

export const createUsername = (name: string): string => {
    const id = Math.floor(Math.random() * 10000);
    // Letters outside a-z (an Arabic name) are dropped, which left only "_1234"; fall back to "user" (ADM-40).
    const cleanName =
        name
            .toLowerCase()
            .replace(/\s+/g, '_')
            .replace(/[^\w_]/g, '')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '') || 'user';
    const maxLength = 100 - id.toString().length - 1; // the "_" before the number counts too
    return `${cleanName.slice(0, maxLength)}_${id}`;
};

export const createRandomOtp = (length: number = 6): string => {
    const digits = '0123456789';
    let otp = '';
    for (let i = 0; i < length; i++) {
        otp += digits.charAt(secureRandomInt(digits.length));
    }
    return otp;
};

export const getFileNameFromUrl = (url: string): string => {
    return new URL(url).pathname.split('/').pop() || 'No file name';
};

export const createNewUuid = (): string => uuidv4();
