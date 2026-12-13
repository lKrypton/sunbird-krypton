// @description Mesajdaki resim, video ve embedleri gizler, istersen geri getirir (HideMedia)
// @version 1.0.0
// @author Krypton
// @permissions gateway discord messages
(() => {
  const LIMIT = 300;
  const NONE = { attachments: [], embeds: [], sticker_items: [] };
  const hidden = new Set(phoenix.storage.get("hidden") ?? []);

  const hasMedia = (m) => !!(m?.attachments?.length || m?.embeds?.length || m?.sticker_items?.length);
  const save = () => phoenix.storage.set("hidden", [...hidden].slice(-LIMIT));

  // Reads the history only while something is hidden, so a normal channel load costs nothing.
  let stopHistory = null;
  function watchHistory() {
    if (hidden.size && !stopHistory) {
      stopHistory = phoenix.discord.onResponse({ method: "GET", pathPrefix: "/channels/", pathIncludes: "/messages" }, (res) => {
        if (res.status !== 200 || ![...hidden].some((id) => res.body.includes(id))) return;
        const list = res.json();
        if (!Array.isArray(list)) return;
        return { body: list.map((m) => (hidden.has(m.id) ? { ...m, ...NONE } : m)) };
      });
    } else if (!hidden.size && stopHistory) {
      stopHistory();
      stopHistory = null;
    }
  }

  // Link previews arrive as a later edit, which would bring the media back.
  phoenix.hook(phoenix.gateway.messageUpdate, {
    before(m) {
      if (hidden.has(m?.id) && hasMedia(m)) Object.assign(m, NONE);
    },
  });

  const note = phoenix.ui.addMessageAccessory({
    render: ({ messageId }) => (hidden.has(messageId) ? { text: "Medya gizlendi", color: 0xff949ba4 } : null),
  });

  function hide({ message, messageId }) {
    hidden.add(messageId);
    save();
    watchHistory();
    phoenix.messages.updateLocal({ ...message, ...NONE });
    note.update?.(messageId);
  }

  async function show({ channelId, messageId, message }) {
    const channel = message?.channel_id ?? channelId;
    hidden.delete(messageId);
    save();
    watchHistory();
    note.update?.(messageId);
    const res = await phoenix.discord.get(`/channels/${channel}/messages?limit=1&around=${messageId}`);
    const fresh = res.ok ? res.json().find((m) => m.id === messageId) : null;
    if (fresh) phoenix.messages.updateLocal(fresh);
    else phoenix.ui.toast("Medya kanalı yeniden açınca görünecek");
  }

  phoenix.ui.addMessageAction({
    label: "Medyayı gizle",
    visible: ({ message, messageId }) => !hidden.has(messageId) && hasMedia(message),
    onPress: hide,
  });
  phoenix.ui.addMessageAction({
    label: "Medyayı göster",
    visible: ({ messageId }) => hidden.has(messageId),
    onPress: (ctx) =>
      void show(ctx).catch((err) => {
        phoenix.log.warn("show failed", err);
        phoenix.ui.toast("Medya geri alınamadı, kanalı yeniden aç");
      }),
  });
  watchHistory();
})();
