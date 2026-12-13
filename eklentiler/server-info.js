// @description Sunucuya sağ tıklayınca bütün bilgilerini gösterir (ServerInfo)
// @version 1.0.0
// @author Ven, Nuckyz, hoangvu12
// @permissions gateway discord-read
(() => {
// Vencord's modal has tabs of friends, blocked and ignored users with avatars. Here it is one page
// of text, read from Phoenix's cache, with a server GET for live member counts. Friends, blocked
// and ignored users are only those whose membership Phoenix has cached; Vencord asks the gateway
// for the rest.

const DISCORD_EPOCH = 1420070400000n;
const pad = (id        ) => id.padStart(20, "0");

/// When a snowflake was made, in ms since the Unix epoch.
const snowflakeTime = (id        ) => Number((BigInt(id) >> 22n) + DISCORD_EPOCH);

const VERIFICATION = ["Yok", "Düşük", "Orta", "Yüksek", "En yüksek"];

/// Channel types by name, threads left out since the cache only holds the active ones.
const CHANNEL_TYPES                         = {
  0: "yazı",
  2: "ses",
  4: "kategori",
  5: "duyuru",
  13: "sahne",
  15: "forum",
  16: "medya",
};

/// What the page shows, gathered before it is laid out.

const date = (ms        ) => new Date(ms).toLocaleString();

function userName(user             , id                    )         {
  if (!id) return "bilinmiyor";
  if (!user?.username) return id;
  const tag = user.discriminator && user.discriminator !== "0" ? `#${user.discriminator}` : "";
  const name = `${user.username}${tag}`;
  return user.global_name && user.global_name !== user.username ? `${user.global_name} (${name}, ${id})` : `${name} (${id})`;
}

function channelLine(counts                        )         {
  const parts           = [];
  let total = 0;
  for (const [type, count] of Object.entries(counts)) {
    const name = CHANNEL_TYPES[Number(type)];
    if (!name) continue;
    parts.push(`${count} ${name}`);
    if (name !== "kategori") total += count;
  }
  return parts.length ? `${total} (${parts.join(", ")})` : "?";
}

/// The page's lines, as `[name, value]` pairs, from what was gathered.
function fields(info      )                     {
  const p = info.guild.properties ?? {};
  const members = info.counts?.members ?? info.guild.member_count;
  const roles = info.guild.roles?.length;
  return [
    ["Sahibi", userName(info.owner, p.owner_id)],
    ["Kuruluş", date(snowflakeTime(info.guildId))],
    ["Katıldığın tarih", info.guild.joined_at_ms ? date(info.guild.joined_at_ms) : "-"],
    [
      "Üye",
      members == null ? "?" : info.counts?.online != null ? `${members} (${info.counts.online} çevrimiçi)` : `${members}`,
    ],
    ["Özel link", p.vanity_url_code ? `discord.gg/${p.vanity_url_code}` : "-"],
    ["Dil", p.preferred_locale || "-"],
    ["Doğrulama seviyesi", VERIFICATION[p.verification_level ?? -1] ?? "?"],
    ["Takviye", `${p.premium_subscription_count ?? 0} (Seviye ${p.premium_tier ?? 0})`],
    ["Kanal", channelLine(info.channels)],
    // Minus @everyone, like Vencord.
    ["Rol", roles == null ? "?" : `${Math.max(0, roles - 1)}`],
    ["Emoji", `${info.guild.emojis?.length ?? 0}`],
    ["Sticker", `${info.guild.stickers?.length ?? 0}`],
  ];
}

function cdn(kind                     , guildId        , hash                           , size        ) {
  if (!hash) return null;
  const ext = hash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/${kind}/${guildId}/${hash}.${ext}?size=${size}`;
}

async function gather(guildId        )                       {
  const rows = await phoenix.stores.sql               (`SELECT CAST(v AS TEXT) AS v FROM guilds WHERE k = ?`, pad(guildId));
  if (!rows[0]) return null;
  const guild = JSON.parse(rows[0].v)         ;
  const ownerId = guild.properties?.owner_id;

  const [owner, channels, counts, people] = await Promise.all([
    ownerId ? lookupUser(ownerId) : Promise.resolve(null),
    phoenix.stores
      .sql                          (
        `SELECT json_extract(v, '$.type') AS t, count(*) AS n FROM channels
          WHERE substr(k, 1, 20) = ? GROUP BY t`,
        pad(guildId),
      )
      .then((list) => Object.fromEntries(list.map((row) => [row.t, row.n]))),
    liveCounts(guildId),
    relationshipsIn(guildId),
  ]);
  return { guildId, guild, owner, channels, counts, people };
}

async function lookupUser(id        )                       {
  const rows = await phoenix.stores.sql               (`SELECT CAST(v AS TEXT) AS v FROM users WHERE k = ?`, pad(id));
  if (rows[0]) return JSON.parse(rows[0].v)        ;
  const res = await phoenix.discord.get(`/users/${id}`).catch(() => null);
  return res?.ok ? res.json      () : null;
}

/// Approximate member and online counts from Discord, or null when it does not answer.
async function liveCounts(guildId        )                          {
  const res = await phoenix.discord.get(`/guilds/${guildId}?with_counts=true`).catch(() => null);
  if (!res?.ok) return null;
  const body = res.json                                                                            ();
  return { members: body.approximate_member_count, online: body.approximate_presence_count };
}

/// Friends, blocked and ignored users that Phoenix has cached as members of the server.
async function relationshipsIn(guildId        )                          {
  const rows = await phoenix.stores.sql                                                                        (
    `SELECT json_extract(r.v, '$.type') AS t,
            json_extract(r.v, '$.user_ignored') AS ignored,
            json_extract(r.v, '$.id') AS id,
            coalesce(json_extract(m.v, '$.nick'), json_extract(u.v, '$.global_name'),
                     json_extract(u.v, '$.username')) AS name
       FROM relationships r
       JOIN members m ON m.k = ? || ':' || r.k
       LEFT JOIN users u ON u.k = r.k`,
    pad(guildId),
  );
  const people                 = { friends: [], blocked: [], ignored: [] };
  for (const row of rows) {
    const name = row.name ?? row.id;
    if (row.t === 1) people.friends.push(name);
    if (row.t === 2) people.blocked.push(name);
    if (row.ignored) people.ignored.push(name);
  }
  return people;
}

function list(names          )         {
  return names.length ? names.sort((a, b) => a.localeCompare(b)).join("\n") : "Yok";
}

async function open(guildId        ) {
  const info = await gather(guildId);
  if (!info) {
    phoenix.ui.toast("Bu sunucu henüz yüklenmemiş");
    return;
  }
  const p = info.guild.properties ?? {};
  const icon = cdn("icons", guildId, p.icon, 512);
  const banner = cdn("banners", guildId, p.banner, 1024);
  const header = [p.name ?? guildId, p.description].filter(Boolean).join("\n\n");
  const links                       = [];
  if (icon) links.push({ label: "Simge linkini kopyala", icon: "res://ic_mana_browser_link", onPress: () => copy(icon) });
  if (banner) links.push({ label: "Afiş linkini kopyala", icon: "res://ic_mana_browser_link", onPress: () => copy(banner) });
  links.push({ label: "Sunucu ID'sini kopyala", icon: "message.actions.copy_id", onPress: () => copy(guildId) });

  const features = [...(p.features ?? [])].sort();
  phoenix.ui.openPage({
    title: p.name ?? "Sunucu bilgisi",
    sections: [
      { type: "text", text: header },
      { type: "text", title: "Bilgiler", text: fields(info).map(([k, v]) => `${k}: ${v}`).join("\n") },
      { type: "buttons", buttons: links },
      { type: "text", title: `Arkadaşların (${info.people.friends.length})`, text: list(info.people.friends) },
      { type: "text", title: `Engellediklerin (${info.people.blocked.length})`, text: list(info.people.blocked) },
      { type: "text", title: `Yok saydıkların (${info.people.ignored.length})`, text: list(info.people.ignored) },
      { type: "code", title: `Özellikler (${features.length})`, text: features.join("\n") || "Yok" },
    ],
  });
}

function copy(text        ) {
  phoenix.ui.copy(text);
  phoenix.ui.toast("Kopyalandı");
}

if (phoenix.ui.addMenuAction) {
  phoenix.ui.addMenuAction({
    target: "guild",
    label: "Sunucu bilgisi",
    icon: "res://ic_mana_circle_information",
    onPress({ id }) {
      open(id).catch((error) => {
        phoenix.log.warn("opening server info failed", error);
        phoenix.ui.toast("Sunucu bilgisi okunamadı");
      });
    },
  });
} else {
  phoenix.log.warn("this runtime has no server context menu");
}
})();
