/**
 * Headers the web app's server sends to the API so the API can tell it apart from a visitor. The website renders every page on its
 * own server, so without them all visitors share that one address in the API's per-IP rate limits.
 */
export const WEB_SERVER_HEADERS = {
    /** The `WEB_SERVER_API_KEY` secret shared by the two apps. Server-side only; never sent from a browser. */
    key: 'x-web-server-key',
    /** Address of the visitor a request is made for (form posts). Believed only together with a valid key. */
    visitorIp: 'x-visitor-ip',
} as const;
