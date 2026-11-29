// WebSocket connection + server clock sync.
export class Net {
  constructor() {
    this.ws = null;
    this.handlers = {};
    this.offset = 0; // serverTime - clientTime
    this.bestRtt = Infinity;
    this.rtt = 0;
    this.connected = false;
    this.pingTimer = null;
  }
  on(type, fn) {
    this.handlers[type] = fn;
  }
  // duel: the token of a seat in a duel room (from 'duelGo'), if we are on our way to one
  // mode: 'corrupted' to hold the courthouse (the Fallen update), else the public war
  connect(name, purse, duel, mode) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      this.ws = ws;
      ws.onopen = () => {
        this.connected = true;
        this.send({ t: 'join', name, purse, duel, mode: mode || undefined });
        this.ping();
        this.pingTimer = setInterval(() => this.ping(), 2000);
        resolve();
      };
      ws.onerror = () => reject(new Error('Could not reach the server'));
      ws.onclose = () => {
        this.connected = false;
        clearInterval(this.pingTimer);
        this.handlers.close?.();
      };
      ws.onmessage = (ev) => {
        let m;
        try {
          m = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (m.t === 'pong') {
          const now = performance.now();
          const rtt = now - m.c;
          this.rtt = rtt;
          const est = m.s + rtt / 2 - (performance.timeOrigin + now);
          // trust low-latency samples most
          if (rtt < this.bestRtt * 1.3 || this.bestRtt === Infinity) {
            this.bestRtt = Math.min(this.bestRtt, rtt);
            this.offset = this.offset === 0 ? est : this.offset * 0.7 + est * 0.3;
          }
          return;
        }
        if (m.t === 'welcome' || m.t === 's') {
          // coarse sync until pongs arrive
          if (this.offset === 0) this.offset = m.n !== undefined ? m.n - Date.now() : m.now - Date.now();
        }
        this.handlers[m.t]?.(m);
      };
    });
  }
  ping() {
    this.send({ t: 'ping', c: performance.now() });
  }
  send(obj) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(obj));
  }
  serverNow() {
    return performance.timeOrigin + performance.now() + this.offset;
  }
  close() {
    this.ws?.close();
  }
}
