// @description Bir mesajdaki bütün spoilerları tek tıkla açar (RevealAllSpoilers)
// @version 1.0.0
// @author Krypton
// @permissions messages
(() => {
  // Code blocks come first so a || inside code stays as written.
  const PARTS = /```[\s\S]*?```|`[^`\n]+`|\|\|([\s\S]+?)\|\|/g;
  const IS_SPOILER = 1 << 3;
  const PREFIX = /^SPOILER_/;

  const open = (text) => (text ?? "").replace(PARTS, (all, inner) => inner ?? all);
  const isSpoilerFile = (f) => PREFIX.test(f.filename ?? "") || !!((f.flags ?? 0) & IS_SPOILER);
  const openFile = (f) =>
    isSpoilerFile(f) ? { ...f, filename: f.filename.replace(PREFIX, ""), flags: (f.flags ?? 0) & ~IS_SPOILER } : f;
  const hasSpoiler = (m) => !!m && (open(m.content) !== (m.content ?? "") || !!m.attachments?.some(isSpoilerFile));

  phoenix.ui.addMessageAction({
    label: "Bütün spoilerları aç",
    visible: ({ message }) => hasSpoiler(message),
    onPress({ message }) {
      if (!message) return;
      phoenix.messages.updateLocal({
        ...message,
        content: open(message.content),
        attachments: (message.attachments ?? []).map(openFile),
      });
    },
  });
})();
