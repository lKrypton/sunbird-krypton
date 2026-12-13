// @description Sunucuya sağ tıklayınca göremediğin kanalları ve gizli seste kimlerin olduğunu gösterir (ShowHiddenChannels)
// @version 1.0.0
// @author Krypton
// @permissions gateway discord-read
(() => {
  const VIEW = 1n << 10n;
  const ADMIN = 1n << 3n;
  // Discord masks a channel you cannot see: this flag, and "___hidden___" for a name.
  const MASKED = 1 << 17;
  const MASKED_NAME = "___hidden___";
  const CATEGORY = 4;
  const VOICE = [2, 13];
  const THREADS = [10, 11, 12];
  const KINDS = { 0: "yazı", 2: "ses", 4: "kategori", 5: "duyuru", 13: "sahne", 15: "forum", 16: "medya" };

  const pad = (id) => id.padStart(20, "0");
  const json = (row) => (row ? JSON.parse(row.v) : null);
  const read = (sql, ...args) => phoenix.stores.sql(`SELECT CAST(v AS TEXT) AS v FROM ${sql}`, ...args);
  const opened = (id) => {
    const date = new Date(Number((BigInt(id) >> 22n) + 1420070400000n)).toISOString();
    return `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
  };

  // Who is in voice. Discord's cache has no voice states, so they are kept from the events.
  const inVoice = new Map();
  let complete = false;
  function setVoice(state, guildId = state?.guild_id) {
    if (!state?.user_id || !guildId) return;
    if (state.channel_id) inVoice.set(state.user_id, { guildId, channelId: state.channel_id });
    else if (inVoice.get(state.user_id)?.guildId === guildId) inVoice.delete(state.user_id);
  }
  const setGuild = (g) => (g?.voice_states ?? []).forEach((s) => setVoice(s, g.id ?? g.guild_id ?? g.properties?.id));
  const on = (name, run) => phoenix.gateway[name] && phoenix.on(phoenix.gateway[name], run);
  on("readySupplemental", (d) => {
    complete = true;
    (d?.guilds ?? []).forEach(setGuild);
  });
  on("guildCreate", setGuild);
  on("initialGuild", setGuild);
  on("voiceStateUpdate", (d) => setVoice(d));
  on("voiceStateUpdateBatch", (d) => (d?.voice_states ?? []).forEach((s) => setVoice(s, s.guild_id ?? d.guild_id)));
  on("passiveUpdateV2", (d) => {
    (d?.updated_voice_states ?? []).forEach((s) => setVoice(s, d.guild_id));
    (d?.removed_voice_states ?? []).forEach((id) => setVoice({ user_id: String(id) }, d.guild_id));
  });

  function everyoneAnd(guild, mine) {
    let bits = 0n;
    for (const r of guild.roles) if (r.id === guild.id || mine.includes(r.id)) bits |= BigInt(r.permissions ?? 0);
    return bits;
  }

  // Discord's order: @everyone, then the roles together, then the person.
  function canView(channel, guild, base, mine, me) {
    if (base & ADMIN) return true;
    const rules = channel.permission_overwrites ?? [];
    const apply = (bits, list) => {
      const sum = (key) => list.reduce((all, r) => all | BigInt(r[key] ?? 0), 0n);
      return (bits & ~sum("deny")) | sum("allow");
    };
    let bits = apply(base, rules.filter((r) => r.id === guild.id));
    bits = apply(bits, rules.filter((r) => r.id !== guild.id && mine.includes(r.id)));
    return !!(apply(bits, rules.filter((r) => r.id === me)) & VIEW);
  }

  async function names(ids, guildId) {
    const found = new Map();
    for (const id of ids) {
      const member = json((await read("members WHERE k = ?", `${pad(guildId)}:${pad(id)}`))[0]);
      const user = json((await read("users WHERE k = ?", pad(id)))[0]) ?? member?.user;
      found.set(id, member?.nick || user?.global_name || user?.username || id);
    }
    return found;
  }

  function describe(channel, guild, people) {
    const masked = channel.name === MASKED_NAME;
    const kind = KINDS[channel.type] ?? "başka";
    const parts = [masked ? `🔒 Gizli ${kind} kanalı` : `🔒 ${channel.name} (${kind})`, `açılış ${opened(channel.id)}`];
    if (!masked) {
      const roles = guild.roles.filter((r) => canView(channel, guild, everyoneAnd(guild, [r.id]), [r.id])).map((r) => r.name);
      if (roles.length) parts.push(`görenler: ${roles.join(", ")}`);
    }
    if (people.length) parts.push(`içeride: ${people.join(", ")}`);
    return parts.join(" · ");
  }

  async function open(guildId) {
    const [raw] = await read("guilds WHERE k = ?", pad(guildId));
    const me = await phoenix.discord.me();
    if (!raw || !me) return phoenix.ui.toast("Bu sunucu henüz yüklenmemiş");
    const data = json(raw);
    const guild = { id: guildId, roles: Object.values(data.roles ?? {}) };
    const mine = json((await read("members WHERE k = ?", `${pad(guildId)}:${pad(me.id)}`))[0])?.roles ?? [];
    const base = everyoneAnd(guild, mine) | (data.properties?.owner_id === me.id ? ADMIN : 0n);
    const channels = (await read("channels WHERE substr(k, 1, 20) = ?", pad(guildId))).map(json);
    const hidden = channels
      .filter((c) => !THREADS.includes(c.type) && ((c.flags ?? 0) & MASKED || !canView(c, guild, base, mine, me.id)))
      .sort((a, b) => a.position - b.position);

    const title = `Gizli kanallar · ${data.properties?.name ?? guildId}`;
    const rooms = hidden.filter((c) => c.type !== CATEGORY);
    if (!rooms.length) {
      return phoenix.ui.openPage({ title, sections: [{ type: "text", text: "Bu sunucuda senden gizlenen kanal yok." }] });
    }

    const ids = new Map();
    for (const [userId, at] of inVoice) if (at.guildId === guildId) ids.set(at.channelId, [...(ids.get(at.channelId) ?? []), userId]);
    const known = await names(rooms.flatMap((c) => (VOICE.includes(c.type) ? ids.get(c.id) ?? [] : [])), guildId);
    const line = (c) => describe(c, guild, (VOICE.includes(c.type) ? ids.get(c.id) ?? [] : []).map((id) => known.get(id)));

    const byId = new Map(channels.map((c) => [c.id, c]));
    const groups = new Map();
    for (const c of rooms) groups.set(c.parent_id ?? "", [...(groups.get(c.parent_id ?? "") ?? []), c]);
    const place = (id) => byId.get(id)?.position ?? -1;
    const busy = rooms.filter((c) => VOICE.includes(c.type) && ids.has(c.id));
    const about = [`${rooms.length} kanal senden gizli. Discord çoğunun adını göndermiyor, onlarda sadece tür ve açılış tarihi var.`];
    if (!complete) about.push("Seste olanlar eksik olabilir, Discord'u yeniden açınca tamamlanır.");

    phoenix.ui.openPage({
      title,
      sections: [
        { type: "text", text: about.join("\n") },
        ...(busy.length ? [{ type: "text", title: "Şu an gizli seste olanlar", text: busy.map(line).join("\n") }] : []),
        ...[...groups].sort(([a], [b]) => place(a) - place(b)).map(([id, list]) => {
          const name = byId.get(id)?.name;
          return { type: "text", title: !id ? "Kategorisiz" : !name || name === MASKED_NAME ? "Gizli kategori" : name, text: list.map(line).join("\n") };
        }),
      ],
    });
  }

  phoenix.ui.addMenuAction?.({
    target: "guild",
    label: "Gizli kanallar",
    onPress: ({ id }) =>
      void open(id).catch((err) => {
        phoenix.log.warn("hidden channels failed", err);
        phoenix.ui.toast("Gizli kanallar okunamadı");
      }),
  });
})();
