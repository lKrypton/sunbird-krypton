// @description "!onizle mesaj" yaz: mesaj gitmez, nasıl görüneceğini sadece sen görürsün (PreviewMessage)
// @version 1.1.0
// @author Krypton
// @permissions discord
(() => {
  // Not a "/" command: plugin commands crash Discord 2.0.101321 as its "/" list opens.
  const CALL = /^!(?:onizle|önizle)(?:\s+|$)/i;
  const ONLY_YOU = 1 << 6;
  const DISCORD_EPOCH = 1420070400000n;

  // Answers the send itself, so the request never leaves this PC.
  phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/messages" }, (req) => {
    const message = req.json();
    const content = message?.content;
    if (typeof content !== "string" || !CALL.test(content)) return;
    const text = content.replace(CALL, "").trim();
    if (!text) {
      phoenix.ui.toast("Önizlemek için: !onizle mesajın");
      return false;
    }
    return answer(req.path.split("/")[2], text, message.nonce);
  });

  async function answer(channelId, content, nonce) {
    try {
      const { id, username, global_name, avatar, discriminator } = await phoenix.discord.me();
      const body = {
        id: String((BigInt(Date.now()) - DISCORD_EPOCH) << 22n),
        channel_id: channelId,
        type: 0,
        content,
        nonce,
        flags: ONLY_YOU,
        author: { id, username, global_name, avatar, discriminator: discriminator ?? "0" },
        timestamp: new Date().toISOString(),
        edited_timestamp: null,
        attachments: [],
        embeds: [],
        mentions: [],
        mention_roles: [],
        mention_everyone: false,
        pinned: false,
        tts: false,
      };
      return { response: { status: 200, body } };
    } catch (err) {
      phoenix.log.warn("preview failed", err);
      return false;
    }
  }
})();
