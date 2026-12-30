// 7TV and BTTV emotes, plus converting Twitch messages into drawable parts.
const isGiphy = (url) => /^https:\/\/([a-z0-9-]+\.)?giphy\.com\//.test(url);

class Emotes {
  constructor(fetchFn = fetch) {
    this.fetch = fetchFn;
    this.map = new Map();
    this.run = 0; // discards a load if emotes were turned off or the channel changed meanwhile
  }

  async load(channelId) {
    const run = ++this.run;
    const get = async (url) => {
      try {
        const res = await this.fetch(url, { signal: AbortSignal.timeout(10000) });
        return res.ok ? await res.json() : null; // 404 = the channel does not use that service
      } catch { return null; }
    };
    const [sevenGlobal, sevenUser, bttvGlobal, bttvUser] = await Promise.all([
      get('https://7tv.io/v3/emote-sets/global'),
      get(`https://7tv.io/v3/users/twitch/${channelId}`),
      get('https://api.betterttv.net/3/cached/emotes/global'),
      get(`https://api.betterttv.net/3/cached/users/twitch/${channelId}`),
    ]);
    if (run !== this.run) return;
    const map = new Map();
    const bttv = (items) => {
      for (const e of items || []) map.set(e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`);
    };
    const seven = (items) => {
      for (const e of items || []) map.set(e.name, `https://cdn.7tv.app/emote/${e.id}/2x.webp`);
    };
    bttv(bttvGlobal);
    seven(sevenGlobal?.emotes);
    bttv(bttvUser?.sharedEmotes);
    bttv(bttvUser?.channelEmotes);
    seven(sevenUser?.emote_set?.emotes);
    this.map = map;
  }

  clear() {
    this.run++;
    this.map = new Map();
  }

  splitText(text) {
    const parts = [];
    for (const piece of text.split(/(\s+)/)) {
      if (!piece) continue;
      const url = this.map.get(piece);
      if (url) parts.push({ emote: url, text: piece });
      else if (parts.length && !parts.at(-1).emote) parts.at(-1).text += piece;
      else parts.push({ text: piece });
    }
    return parts;
  }

  fromEvent(event) {
    const strip = (s) => s.replace(/^\u0001ACTION /, '').replace(/\u0001$/, '');
    const parts = event.message.fragments.flatMap((f) => {
      if (f.type === 'emote' && f.emote) {
        const emote = `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(f.emote.id)}/default/dark/2.0`;
        return [{ emote, text: f.text }];
      }
      // Twitch only sends Giphy GIFs; any other address stays as text.
      if (f.type === 'gif' && isGiphy(f.gif?.url)) return [{ gif: f.gif.url, text: f.text }];
      return this.splitText(strip(f.text));
    });
    return {
      id: event.message_id,
      userId: event.chatter_user_id,
      login: event.chatter_user_login,
      name: event.chatter_user_name,
      color: event.color || '',
      text: strip(event.message.text),
      parts,
    };
  }
}

module.exports = { Emotes };
