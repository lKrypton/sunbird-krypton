// @description Seçtiğin sticker hemen gitmez, sonraki mesajınla birlikte gider (StickerPaste)
// @version 1.0.0
// @author Krypton
// @permissions messages discord
(() => {
  const ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 3h14a2 2 0 0 1 2 2v9h-5a2 2 0 0 0-2 2v5H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm11 13h4.6L16 20.6V16Z"/></svg>';
  let waiting = null;
  let button = null;

  function clear() {
    waiting = null;
    button?.();
    button = null;
  }

  phoenix.messages.onStickerPick((id, { channelId }) => {
    // Picking the same sticker again sends it on its own, as Discord would.
    if (waiting?.id === id && waiting.channelId === channelId) {
      clear();
      return;
    }
    clear();
    waiting = { id, channelId };
    button = phoenix.ui.addComposerButton({
      icon: ICON,
      label: "Sticker hazır, vazgeçmek için tıkla",
      tint: 0xff23a55a,
      onPress: clear,
    });
    phoenix.ui.toast("Sticker hazır, mesajınla gidecek. Tek göndermek için tekrar seç.");
    return true;
  });

  phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/messages" }, (req) => {
    if (!waiting || req.path.split("?")[0] !== `/channels/${waiting.channelId}/messages`) return;
    const body = req.json();
    if (!body || body.sticker_ids?.length) return;
    const { id } = waiting;
    clear();
    return { body: { ...body, sticker_ids: [id] } };
  });
})();
