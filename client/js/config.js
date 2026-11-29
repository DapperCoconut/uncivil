// Where the game server lives.
//  - '' (empty): the same host that served this page. That is the local setup: `npm start`, then open http://localhost:3000.
//  - For the GitHub Pages copy, the address of your own server, e.g. 'https://uncivil.example.com'.
//    The page is served over https, so the server has to be reachable over https/wss too (see DEPLOY.md).
export const SERVER = '';

const base = SERVER.replace(/\/+$/, '');
const sameHost = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
export const WS_URL = (base ? base.replace(/^http/, 'ws') : sameHost) + '/ws';
export const STATUS_URL = base + '/status';
