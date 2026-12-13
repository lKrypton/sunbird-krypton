// @description Mesajdaki özel emojinin kodunu kopyalar (CopyEmojiMarkdown)
// @version 1.0.0
// @author HappyEnderman, Vishnya, hoangvu12
// @permissions discord
(() => {
// Vencord adds "Copy Emoji Markdown" to the emoji's own right-click menu. Phoenix has no menu on a
// single emoji, so this is an entry in the message menu that offers the custom emoji in the text
// and the reactions, picked with `choose` when there are several. Vencord's menu only appears on
// custom emoji too, so its "copy unicode" option has nothing to do here.

const settings = phoenix.settings.define({
  reactions: {
    type: "switch",
    title: "Tepkileri de kat",
    description: "Tepki olarak verilen özel emojiler de listelensin",
    default: true,
  },
});

const EMOJI = /<(a?):(\w+):(\d{17,20})>/g;

const markdown = (emoji             ) => `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;

/// The distinct custom emoji in `message`'s text, then in its reactions when `reactions` is set.
function customEmoji(message                             , reactions = true)                {
  if (!message) return [];
  const found = new Map                     ();
  for (const [, animated, name, id] of (message.content ?? "").matchAll(EMOJI)) {
    if (!found.has(id)) found.set(id, { name, id, animated: animated === "a" });
  }
  if (reactions) {
    for (const { emoji } of message.reactions ?? []) {
      if (emoji.id && emoji.name && !found.has(emoji.id)) {
        // Vencord strips the `~1` suffix Discord adds to duplicate names.
        found.set(emoji.id, { name: emoji.name.replace(/~\d+$/, ""), id: emoji.id, animated: !!emoji.animated });
      }
    }
  }
  return [...found.values()];
}

async function copy(ctx                        ) {
  const emoji = customEmoji(ctx.message, settings.reactions);
  let picked = emoji[0];
  if (emoji.length > 1) {
    const index = await phoenix.ui.choose({ title: "Hangi emoji?", options: emoji.map((e) => `:${e.name}:`) });
    if (index < 0) return;
    picked = emoji[index];
  }
  if (!picked) return;
  phoenix.ui.copy(markdown(picked));
  phoenix.ui.toast("Emoji kodu kopyalandı");
}

phoenix.ui.addMessageAction({
  label: "Emoji kodunu kopyala",
  icon: "message.actions.copy_text",
  visible: (ctx) => customEmoji(ctx.message, settings.reactions).length > 0,
  onPress: (ctx) =>
    void copy(ctx).catch((error) => {
      phoenix.log.error("copying emoji markdown failed", error);
      phoenix.ui.toast("Emoji kopyalanamadı");
    }),
});
})();
