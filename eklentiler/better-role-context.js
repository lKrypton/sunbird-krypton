// @description Rollerin rengini, simgesini, ID'sini ve üyelerini gösterir: sunucuya ya da kişiye sağ tıkla (BetterRoleContext)
// @version 1.0.0
// @author Krypton
// @permissions gateway discord-read
(() => {
  const MAX_NAMES = 100;
  const pad = (id) => id.padStart(20, "0");
  const unpad = (id) => id.replace(/^0+/, "") || "0";
  const read = (sql, ...args) => phoenix.stores.sql(`SELECT k, CAST(v AS TEXT) AS v FROM ${sql}`, ...args);
  const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;
  const nameOf = (m) => m.nick || m.user?.global_name || m.user?.username || m.user_id;

  // The menu on a person does not say which server it is in, so the last channel used tells it.
  let lastChannel = null;
  phoenix.discord.onRequest({ pathPrefix: "/channels/" }, (req) => {
    lastChannel = /^\/channels\/(\d+)\//.exec(req.path)?.[1] ?? lastChannel;
  });
  async function currentGuild() {
    if (!lastChannel) return null;
    const [row] = await phoenix.stores.sql("SELECT k FROM channels WHERE k LIKE ? LIMIT 1", `%:${pad(lastChannel)}`);
    return row ? unpad(row.k.split(":")[0]) : null;
  }

  async function loadGuild(id) {
    const [row] = await read("guilds WHERE k = ?", pad(id));
    if (!row) return null;
    const { properties, roles } = JSON.parse(row.v);
    const list = Object.values(roles ?? {}).filter((r) => r.id !== id).sort((a, b) => b.position - a.position);
    return { id, name: properties?.name ?? id, roles: list };
  }

  function colors(role) {
    const c = role.colors ?? {};
    return [c.primary_color || role.color, c.secondary_color, c.tertiary_color].filter(Boolean).map(hex);
  }

  function copy(text, what) {
    phoenix.ui.copy(text);
    phoenix.ui.toast(`${what} kopyalandı`);
  }

  async function showMembers(guild, role) {
    const rows = await read("members WHERE k LIKE ?", `${pad(guild.id)}:%`);
    const people = rows.map((r) => JSON.parse(r.v)).filter((m) => m.roles?.includes(role.id)).map(nameOf).sort();
    const more = people.length > MAX_NAMES ? `\n+${people.length - MAX_NAMES} kişi daha` : "";
    phoenix.ui.openPage({
      title: `${role.name} (${people.length})`,
      sections: [
        { type: "text", text: "Sadece Discord'un sana yüklediği üyeler görünür, büyük sunucularda liste eksik olabilir." },
        { type: "text", title: "Üyeler", text: people.slice(0, MAX_NAMES).join("\n") + more || "Yüklenmiş üye yok" },
      ],
    });
  }

  function sections(guild, role) {
    const tones = colors(role);
    const about = [tones.length ? `Renk ${tones.join(" → ")}` : "Rengi yok", role.unicode_emoji && `Simge ${role.unicode_emoji}`, `ID ${role.id}`];
    const buttons = [];
    if (tones.length) buttons.push({ label: "Rengi kopyala", onPress: () => copy(tones[0], tones[0]) });
    if (role.icon) {
      const url = `https://cdn.discordapp.com/role-icons/${role.id}/${role.icon}.png?size=256`;
      buttons.push({ label: "Simgeyi aç", onPress: () => phoenix.ui.openUrl(url) });
      buttons.push({ label: "Simge linkini kopyala", onPress: () => copy(url, "Simge linki") });
    }
    buttons.push({ label: "ID'yi kopyala", onPress: () => copy(role.id, "Rol ID'si") });
    buttons.push({ label: "Üyeler", onPress: () => run(showMembers(guild, role)) });
    return [{ type: "text", title: role.name, text: about.filter(Boolean).join(" · ") }, { type: "buttons", buttons }];
  }

  async function ofGuild(id) {
    const guild = await loadGuild(id);
    if (!guild?.roles.length) return phoenix.ui.toast("Bu sunucunun rolleri yüklenmemiş");
    const picked = await phoenix.ui.choose({
      title: `${guild.name} rolleri (${guild.roles.length})`,
      options: guild.roles.map((r) => [r.name, colors(r)[0]].filter(Boolean).join("  ")),
    });
    if (picked >= 0) phoenix.ui.openPage({ title: guild.name, sections: sections(guild, guild.roles[picked]) });
  }

  async function ofPerson(userId) {
    const rows = await phoenix.stores.sql("SELECT CAST(v AS TEXT) AS v, k FROM members WHERE substr(k, 22) = ?", pad(userId));
    const members = rows.map((r) => ({ guildId: unpad(r.k.split(":")[0]), ...JSON.parse(r.v) })).filter((m) => m.roles?.length);
    if (!members.length) return phoenix.ui.toast("Bu kişinin rolleri yüklenmemiş");
    const here = await currentGuild();
    let member = members.length === 1 ? members[0] : members.find((m) => m.guildId === here);
    if (!member) {
      const guilds = await Promise.all(members.map((m) => loadGuild(m.guildId)));
      member = members[await phoenix.ui.choose({ title: "Hangi sunucudaki rolleri?", options: guilds.map((g, i) => g?.name ?? members[i].guildId) })];
      if (!member) return;
    }
    const guild = await loadGuild(member.guildId);
    if (!guild) return phoenix.ui.toast("Bu sunucu henüz yüklenmemiş");
    const roles = guild.roles.filter((r) => member.roles.includes(r.id));
    phoenix.ui.openPage({ title: `${nameOf(member)} · ${guild.name} (${roles.length} rol)`, sections: roles.flatMap((r) => sections(guild, r)) });
  }

  const run = (task) =>
    void task.catch((err) => {
      phoenix.log.warn("roles failed", err);
      phoenix.ui.toast("Roller okunamadı");
    });

  phoenix.ui.addMenuAction?.({ target: "guild", label: "Roller", onPress: ({ id }) => run(ofGuild(id)) });
  phoenix.ui.addMenuAction?.({ target: "user", label: "Rolleri göster", onPress: ({ id }) => run(ofPerson(id)) });
})();
