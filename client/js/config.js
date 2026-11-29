// Where the game server lives.
//
// The copy of the client on GitHub Pages talks to the home server at PAGES_SERVER.
// Everywhere else (local dev with `npm run dev`, or the page served by the home server itself)
// it talks to the same host that served the page, so local work never touches production.
//
// PAGES_SERVER must be https: Pages is served over https, and browsers block plain ws:// from it.
const PAGES_SERVER = 'https://uncivil.example.com';

const onPages = location.hostname.endsWith('.github.io');
const base = onPages ? PAGES_SERVER.replace(/\/+$/, '') : '';
const sameHost = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
export const WS_URL = (base ? base.replace(/^http/, 'ws') : sameHost) + '/ws';
export const STATUS_URL = base + '/status';
