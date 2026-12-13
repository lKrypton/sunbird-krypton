// @description Ses simgesi: üstüne gelince kanaldakiler, çift tıklayınca bağlan
// @version 2.0.0
// @author Krypton
// @permissions gateway discord-read
(() => {
  const VOICE = [2, 13];
  const MASKED_NAME = "___hidden___";
  const ROWS = 8;
  const NAME_MAX = 22;
  const CDN = "https://cdn.discordapp.com";

  const GREEN = 0xff23a55a;
  const RED = 0xfff23f43;
  const svg = (path) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 30 30"><path d="${path}"/></svg>`;
  const SLASH = "M3.2 4.6 19.4 20.8 20.8 19.4 4.6 3.2z";
  const LOOKS = {
    open: { color: GREEN, svg: svg("M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z") },
    muted: { color: RED, svg: svg(`M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z ${SLASH}`) },
    deafened: { color: RED, svg: svg(`M12 1c-4.97 0-9 4.03-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h3c1.66 0 3-1.34 3-3v-7c0-4.97-4.03-9-9-9z ${SLASH}`) },
  };

  const pad = (id) => id.padStart(20, "0");
  const unpad = (id) => id.replace(/^0+/, "") || "0";
  const warn = (what) => (err) => phoenix.log.warn(what, err);

  // ---- Channels and servers ----

  // Cards and menus are drawn at once, so every voice channel's name is kept ready.
  const channels = new Map();
  const guilds = new Map();
  const keep = (c, guildId = c?.guild_id) => c?.id && VOICE.includes(c.type) && channels.set(c.id, { name: c.name, guildId });
  async function load() {
    const voice = await phoenix.stores.sql(
      "SELECT k, json_extract(CAST(v AS TEXT), '$.type') AS type, json_extract(CAST(v AS TEXT), '$.name') AS name FROM channels WHERE json_extract(CAST(v AS TEXT), '$.type') IN (2, 13)",
    );
    for (const { k, type, name } of voice) {
      const [guildId, id] = k.split(":").map(unpad);
      keep({ id, type, name }, guildId);
    }
    const rows = await phoenix.stores.sql(
      "SELECT k, json_extract(CAST(v AS TEXT), '$.properties.name') AS name, json_extract(CAST(v AS TEXT), '$.properties.icon') AS icon FROM guilds",
    );
    for (const { k, name, icon } of rows) guilds.set(unpad(k), { name, icon });
  }
  const hidden = (id) => !channels.get(id)?.name || channels.get(id).name === MASKED_NAME;
  const nameOf = (id) => (hidden(id) ? "Gizli kanal" : channels.get(id).name);

  // ---- Faces ----

  // Keyed "server:user", since a nickname and a picture can be the server's own.
  const faces = new Map();
  const asked = new Set();
  const faceKey = (user, guildId) => `${guildId ?? 0}:${user}`;
  const image = (path, hash) => `${CDN}/${path}/${hash}.webp?size=64`;
  function learn(id, guildId, user, member) {
    const avatar = member?.avatar ? image(`guilds/${guildId}/users/${id}/avatars`, member.avatar)
      : user?.avatar ? image(`avatars/${id}`, user.avatar)
      : `${CDN}/embed/avatars/${Number((BigInt(id) >> 22n) % 6n)}.png`;
    const name = member?.nick || user?.global_name || user?.username;
    if (name) faces.set(faceKey(id, guildId), { name, avatar });
    return !!name;
  }
  async function meet(channelId) {
    const { guildId } = [...calls.values()].find((call) => call.channelId === channelId) ?? {};
    const unknown = inside(channelId).map(([id]) => id).filter((id) => !faces.has(faceKey(id, guildId)) && !asked.has(faceKey(id, guildId)));
    if (!unknown.length) return;
    unknown.forEach((id) => asked.add(faceKey(id, guildId)));
    const marks = unknown.map(() => "?").join(",");
    const rows = async (table, keys) =>
      new Map((await phoenix.stores.sql(`SELECT k, CAST(v AS TEXT) AS v FROM ${table} WHERE k IN (${marks})`, ...keys)).map(({ k, v }) => [unpad(k.split(":").at(-1)), JSON.parse(v)]));
    const users = await rows("users", unknown.map(pad));
    const members = guildId ? await rows("members", unknown.map((id) => `${pad(guildId)}:${pad(id)}`)) : new Map();
    // Anyone not cached yet is asked for again later.
    for (const id of unknown) if (!learn(id, guildId, users.get(id) ?? members.get(id)?.user, members.get(id))) asked.delete(faceKey(id, guildId));
    card?.update();
  }

  // ---- Who is where ----

  // Discord's cache has no voice states, so they are kept from the events.
  const calls = new Map();
  const drawn = new Set();
  // This login's own session: a call on the phone, or one a restart cut off, is not here.
  let session;
  const inside = (channelId) => [...calls].filter(([, call]) => call.channelId === channelId);
  function redraw(user) {
    if (!drawn.has(user)) return;
    names?.update(user);
    authors?.update(user);
  }
  function set(state, guildId = state?.guild_id, channelId = state?.channel_id) {
    const id = state?.user_id;
    if (!id) return;
    const before = calls.get(id);
    if (state.member?.user) learn(id, guildId, state.member.user, state.member);
    if (channelId) {
      calls.set(id, {
        channelId,
        guildId: guildId ?? undefined,
        session: state.session_id,
        muted: !!(state.self_mute || state.mute || state.suppress),
        deafened: !!(state.self_deaf || state.deaf),
        live: !!state.self_stream,
        camera: !!state.self_video,
      });
    } else if (before && before.guildId === (guildId ?? undefined)) calls.delete(id);
    else return;
    redraw(id);
    card?.update();
  }
  function end(gone) {
    for (const [id, call] of [...calls]) if (gone(call)) { calls.delete(id); redraw(id); }
    card?.update();
  }
  const setGuild = (g) => (g?.voice_states ?? []).forEach((s) => set(s, g.id ?? g.guild_id ?? g.properties?.id));
  const on = (name, run) => phoenix.gateway[name] && phoenix.on(phoenix.gateway[name], run);
  on("ready", (d) => (session = d?.session_id));
  on("readySupplemental", (d) => {
    // Every server's calls as of login, so it replaces what a reconnect missed.
    end((call) => call.guildId);
    (d?.guilds ?? []).forEach(setGuild);
  });
  on("guildCreate", setGuild);
  on("initialGuild", setGuild);
  on("guildDelete", (d) => d?.unavailable || end((call) => call.guildId === d?.id));
  on("voiceStateUpdate", (d) => set(d));
  on("voiceStateUpdateBatch", (d) => (d?.voice_states ?? []).forEach((s) => set(s, s.guild_id ?? d.guild_id)));
  on("passiveUpdateV2", (d) => {
    (d?.updated_voice_states ?? []).forEach((s) => set(s, d.guild_id));
    (d?.removed_voice_states ?? []).forEach((id) => set({ user_id: String(id) }, d.guild_id));
  });
  on("callCreate", (d) => (d?.voice_states ?? []).forEach((s) => set(s, undefined, s.channel_id ?? d.channel_id)));
  on("callDelete", (d) => d?.unavailable || end((call) => call.channelId === d?.channel_id));
  on("channelCreate", (c) => keep(c));
  on("channelUpdate", (c) => keep(c));

  // ---- The icon and its card ----

  function icon({ userId }) {
    drawn.add(userId);
    const call = calls.get(userId);
    if (!call) return null;
    meet(call.channelId).catch(warn("people in voice could not be read"));
    const { svg, color } = LOOKS[call.deafened ? "deafened" : call.muted ? "muted" : "open"];
    return { voice: true, color, icons: [{ svg, color }] };
  }
  const names = phoenix.ui.addMemberDecoration?.({ render: icon });
  const authors = phoenix.ui.addMessageHeaderDecoration?.({ render: icon });

  let me;
  phoenix.discord?.me?.().then((user) => (me = user?.id)).catch(warn("own user could not be read"));

  const short = (name) => ([...name].length > NAME_MAX ? `${[...name].slice(0, NAME_MAX - 1).join("").trimEnd()}…` : name);
  const rank = ({ live, muted, deafened }) => (live ? 0 : deafened ? 3 : muted ? 2 : 1);
  function describe(userId) {
    const at = calls.get(userId);
    if (!at) return null;
    const { channelId, guildId } = at;
    const server = guilds.get(guildId);
    const people = inside(channelId)
      .map(([id, call]) => ({ id, call, ...(faces.get(faceKey(id, guildId)) ?? { name: "…" }) }))
      .sort((a, b) => rank(a.call) - rank(b.call) || a.name.localeCompare(b.name, "tr"));
    const mine = calls.get(me);
    const here = mine?.channelId === channelId && (!session || mine.session === session);
    const closed = !!guildId && hidden(channelId);
    const fits = people.length <= ROWS ? people.length : ROWS - 1;
    const rest = people.slice(fits);
    return {
      channelId,
      title: guildId ? nameOf(channelId) : "Özel arama",
      subtitle: [server?.name, `${people.length} kişi`].filter(Boolean).join(" · "),
      icon: server?.icon ? image(`icons/${guildId}`, server.icon) : undefined,
      letter: [...(server?.name ?? "♪")][0],
      hidden: closed,
      // Private calls are joined from their own chat.
      here: here || closed || !guildId,
      hint: here ? "Zaten buradasın" : closed ? "Bu kanal sana kapalı" : guildId ? "Çift tıkla, bağlan" : "Özel görüşmede",
      people: people.slice(0, fits).map(({ id, name, avatar, call }) => ({
        name: short(name),
        avatar,
        tag: id === me ? "sen" : undefined,
        muted: call.muted && !call.deafened,
        deafened: call.deafened,
        camera: call.camera,
        live: call.live ? "YAYIN" : undefined,
      })),
      more: rest.length ? `+${rest.length} kişi daha` : undefined,
      faces: rest.map(({ avatar }) => avatar).filter(Boolean).slice(0, 4),
    };
  }
  const card = phoenix.ui.addVoiceCard?.(describe);

  // ---- The right click row ----

  function showPeople(channelId) {
    const guildId = channels.get(channelId)?.guildId;
    const people = inside(channelId).map(([id]) => faces.get(faceKey(id, guildId))?.name ?? id);
    phoenix.ui.openPage({
      title: `${nameOf(channelId)} (${people.length})`,
      sections: [
        { type: "text", title: guilds.get(guildId)?.name ?? "Sunucu", text: people.sort((a, b) => a.localeCompare(b, "tr")).join("\n") || "Şu an kimse yok" },
        { type: "buttons", buttons: [{ label: "Kanala git", onPress: () => go(channelId) }] },
      ],
    });
  }
  function go(channelId) {
    const guildId = channels.get(channelId)?.guildId;
    if (guildId) phoenix.ui.openUrl(`discord://-/channels/${guildId}/${channelId}`);
    else phoenix.ui.toast("Bu kanal açılamıyor");
  }
  const people = (id) =>
    void meet(id).then(() => showPeople(id)).catch((err) => {
      phoenix.log.warn("voice channel could not be read", err);
      phoenix.ui.toast("Kanaldakiler okunamadı");
    });
  const withVoice = (run) => ({ id }) => {
    const at = calls.get(id)?.channelId;
    if (at) run(at);
    else phoenix.ui.toast("Sesten çıkmış");
  };
  phoenix.ui.addMenuAction?.({
    target: "user",
    label: "Hangi seste?",
    priority: -10,
    visible: ({ id }) => !!calls.get(id)?.guildId,
    children: [
      { label: "Seste", onPress: withVoice(people) },
      { label: "Kimler var", onPress: withVoice(people) },
      { label: "Kanala git", onPress: withVoice(go) },
    ],
    relabel({ id }) {
      const { channelId, guildId } = calls.get(id) ?? {};
      return [[nameOf(channelId), guilds.get(guildId)?.name].filter(Boolean).join(" · "), `Kimler var (${inside(channelId).length})`, "Kanala git"];
    },
  });
  load().then(() => card?.update()).catch(warn("voice channels could not be read"));
})();
