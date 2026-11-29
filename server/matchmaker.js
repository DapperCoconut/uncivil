import crypto from 'node:crypto';
import { Room } from './room.js';
import { MAX_PLAYERS, DUEL, CORRUPT } from '../shared/constants.js';

let nextRoomId = 1;

export class Matchmaker {
  constructor() {
    this.rooms = new Map();
    // duel seats waiting to be taken: token -> {room, team, until}
    this.duelSeats = new Map();
  }

  status() {
    let players = 0, holding = 0;
    for (const r of this.rooms.values()) { players += r.humanCount(); if (r.siege) holding += r.humanCount(); }
    return { players, rooms: this.rooms.size, corrupted: holding };
  }

  openRoom(opts = {}) {
    const r = new Room(nextRoomId++, () => this.rooms.delete(r.id), { ...opts, startDuel: (seats) => this.openDuel(seats) });
    this.rooms.set(r.id, r);
    console.log(`[mm] opened ${opts.duel ? 'duel ' : opts.siege ? 'corrupted ' : ''}room ${r.id}`);
    return r;
  }

  // Prefer the public room with the most real players that still has space; otherwise open a new one.
  findRoom() {
    let best = null;
    for (const r of this.rooms.values()) {
      if (r.duel || r.siege || r.closed) continue;
      const h = r.humanCount();
      if (h >= MAX_PLAYERS) continue;
      if (!best || h > best.humanCount()) best = r;
    }
    return best || this.openRoom();
  }

  // Corrupted mode: the courthouse with the most soldiers holding it that still has room, or a new stand
  findSiege() {
    let best = null;
    for (const r of this.rooms.values()) {
      if (!r.siege || r.closed) continue;
      const h = r.humanCount();
      if (h >= CORRUPT.players) continue;
      if (!best || h > best.humanCount()) best = r;
    }
    return best || this.openRoom({ siege: true });
  }

  // a duel party is starting: a private room with no bots, and a seat (token) for each duelist on his side
  openDuel(seats) {
    const room = this.openRoom({ duel: { expect: seats.length } });
    const now = Date.now();
    for (const [k, v] of this.duelSeats) if (v.until < now) this.duelSeats.delete(k);
    const until = now + (DUEL.gather + 30) * 1000;
    return seats.map((s) => {
      const token = crypto.randomBytes(12).toString('hex');
      this.duelSeats.set(token, { room, team: s.team, until });
      return token;
    });
  }

  connect(ws) {
    let room = null;
    let player = null;
    ws.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      if (!msg || typeof msg.t !== 'string') return;
      if (!room) {
        if (msg.t !== 'join') return;
        // a duelist's seat in a duel room (if it is still open), else the public battle
        let team = -1;
        const seat = typeof msg.duel === 'string' ? this.duelSeats.get(msg.duel) : null;
        if (seat && seat.until > Date.now() && !seat.room.closed && this.rooms.has(seat.room.id)) {
          this.duelSeats.delete(msg.duel);
          room = seat.room;
          team = seat.team;
        } else room = msg.mode === 'corrupted' ? this.findSiege() : this.findRoom();
        player = room.addHuman(ws, String(msg.name || '').slice(0, 16), msg.purse, team);
        return;
      }
      room.onMessage(player, msg);
    });
    ws.on('close', () => {
      if (room && player) room.removeHuman(player);
    });
    ws.on('error', () => {});
  }
}
