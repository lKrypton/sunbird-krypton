// @description Sesli mesajın indirme linkini tarayıcıda açar (VoiceDownload)
// @version 1.0.0
// @author puv, hoangvu12
// @permissions discord
(() => {
// Vencord puts a download button on the voice message player, which opens the file in the
// browser. Phoenix has no hook on the player and plugins cannot open links, so this is an entry in
// the message menu that copies the link, re-signed first when Discord's signature has expired.

const IS_VOICE_MESSAGE = 1 << 13;

/// The audio files of a voice message, none for any other message.
function voiceFiles(message                             )                       {
  if (!message || !((message.flags ?? 0) & IS_VOICE_MESSAGE)) return [];
  return (message.attachments ?? []).filter(
    (file) => file.waveform != null || file.duration_secs != null || (file.content_type ?? "").startsWith("audio/"),
  );
}

/// Whether a signed CDN link has expired by `now`. Its `ex` is the expiry in hex Unix seconds.
function expired(url        , now = Date.now())          {
  const ex = /[?&]ex=([0-9a-f]+)/i.exec(url)?.[1];
  return ex !== undefined && parseInt(ex, 16) * 1000 <= now + 60_000;
}

async function link(file                    )                  {
  if (!expired(file.url)) return file.url;
  const res = await phoenix.discord.post("/attachments/refresh-urls", { attachment_urls: [file.url] });
  return (res.ok && res.json           ().refreshed_urls?.[0]?.refreshed) || file.url;
}

async function copy(ctx                        ) {
  const [file] = voiceFiles(ctx.message);
  if (!file) return;
  try {
    phoenix.ui.openUrl (await link(file));
  } catch (error) {
    phoenix.log.warn("re-signing the voice message link failed", error);
    phoenix.ui.toast("Sesli mesaj indirilemedi");
  }
}

phoenix.ui.addMessageAction({
  label: "Sesli mesajı indir",
  icon: "res://ic_mana_browser_link",
  visible: (ctx) => voiceFiles(ctx.message).length > 0,
  onPress: (ctx) => void copy(ctx),
});
})();
