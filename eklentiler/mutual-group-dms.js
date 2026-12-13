// @description Bir kişiyle ortak olduğun grup sohbetlerini sağ tık menüsünde gösterir (MutualGroupDMs)
// @version 1.0.0
// @author Krypton
// @permissions gateway
(() => {
  const GROUP_DM = 3;
  const STALE_MS = 60_000;
  let groups = [];
  let readAt = 0;

  async function load() {
    readAt = Date.now();
    const rows = await phoenix.stores.sql(
      "SELECT CAST(v AS TEXT) AS v FROM channels WHERE json_extract(v, '$.type') = ?",
      GROUP_DM,
    );
    groups = rows.map(({ v }) => JSON.parse(v)).map((c) => ({
      id: c.id,
      name: c.name,
      ids: c.recipient_ids?.length ? c.recipient_ids : (c.recipients ?? []).map((u) => u.id),
      people: (c.recipients ?? []).map((u) => u.global_name || u.username).filter(Boolean),
    }));
  }
  const fail = (err) => phoenix.log.warn("group chats could not be read", err);
  const shared = (userId) => groups.filter((g) => g.ids.includes(userId));
  const title = (g) => g.name || g.people.join(", ") || "İsimsiz grup";

  phoenix.ui.addMenuAction?.({
    target: "user",
    label: "Ortak gruplar",
    visible({ id, currentUserId }) {
      // The menu cannot wait, so a stale list is refreshed for the next opening.
      if (Date.now() - readAt > STALE_MS) load().catch(fail);
      return id !== currentUserId && shared(id).length > 0;
    },
    onPress({ id }) {
      const list = shared(id);
      const page = phoenix.ui.openPage({
        title: `Ortak gruplar (${list.length})`,
        sections: list.flatMap((g) => [
          { type: "text", title: title(g), text: `${g.ids.length + 1} üye${g.people.length ? `: ${g.people.join(", ")}` : ""}` },
          {
            type: "buttons",
            buttons: [{
              label: "Grubu aç",
              onPress() {
                page.close();
                phoenix.ui.openUrl(`discord://-/channels/@me/${g.id}`);
              },
            }],
          },
        ]),
      });
    },
  });
  load().catch(fail);
})();
