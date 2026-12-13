// @description Bir DM'de sadece ilk okunmamış mesaj ses çıkarır (OnePingPerDM)
// @version 1.0.0
// @author ProffDea, hoangvu12
// @permissions gateway discord
(() => {
// Vencord skips the sound and notification inside Discord's NotificationStore. Phoenix decides that
// in Rust, so this marks later messages SUPPRESS_NOTIFICATIONS, the flag `@silent` messages carry,
// before Phoenix handles them. The flag stays on the message in Phoenix's cache.
const SUPPRESS_NOTIFICATIONS = 1 << 12;
const DM = 1;
const GROUP_DM = 3;
// Phoenix keys channels `<guild>:<channel>`, zero-padded to 20 digits, with DMs under guild zero.
const DM_GUILD = "00000000000000000000";

const settings = phoenix.settings.define({
  channelToAffect: {
    type: "select",
    title: "Hangi DM'ler",
    options: [
      { value: "both_dms", label: "Hepsi" },
      { value: "user_dm", label: "Kişiler" },
      { value: "group_dm", label: "Gruplar" },
    ],
    default: "both_dms",
  },
  allowMentions: {
    type: "switch",
    title: "Etiketlenince yine ses çıksın",
    description: "DM zaten okunmamış olsa bile",
    default: false,
  },
  allowEveryone: {
    type: "switch",
    title: "@everyone ve @here yine ses çıkarsın",
    description: "Grup sohbetlerinde",
    default: false,
  },
});

/// Whether `message` should arrive silent. `unread` is whether its DM already held an unread
/// message from someone else when it came in.
function silence(
  message                        ,
  unread         ,
  me               ,
  options          = settings,
)          {
  if (!unread) return false;
  const type = message.channel_type ?? types.get(message.channel_id);
  if (type !== DM && type !== GROUP_DM) return false;
  if (type === DM && options.channelToAffect === "group_dm") return false;
  if (type === GROUP_DM && options.channelToAffect === "user_dm") return false;
  if (options.allowMentions && me && message.mentions?.some((user) => user.id === me)) return false;
  if (options.allowEveryone && message.mention_everyone) return false;
  return true;
}

const unpad = (id        ) => id.replace(/^0+/, "") || "0";
const after = (a        , b        ) => BigInt(a) > BigInt(b);

// DM channel id to the newest message seen since it was last read.
const unread = new Map                ();
const types = new Map                ();
let me                = null;

void phoenix.discord.me().then((user) => {
  me = user?.id ?? null;
});

// A DM is unread when its newest message is past the ack. A DM with no ack is left counted as
// read, so the doubt goes to pinging.
void phoenix.stores
  .sql     (
    `SELECT substr(ch.k, 22) AS c,
            json_extract(ch.v, '$.type') AS t,
            json_extract(ch.v, '$.last_message_id') AS last,
            json_extract(r.v, '$.last_message_id') AS rs,
            json_extract(r.v, '$.ack_message_id') AS ack
       FROM channels ch LEFT JOIN read_states r ON r.k = substr(ch.k, 22)
      WHERE substr(ch.k, 1, 20) = ?`,
    DM_GUILD,
  )
  .then((rows) => {
    for (const row of rows) {
      const id = unpad(row.c);
      if (row.t != null) types.set(id, row.t);
      const last = row.rs && row.last && after(row.rs, row.last) ? row.rs : row.last || row.rs;
      if (last && row.ack && after(last, row.ack) && !unread.has(id)) unread.set(id, last);
    }
  })
  .catch((error) => phoenix.log.warn("reading read states failed", error));

function read(channel        , upTo         ) {
  const newest = unread.get(channel);
  if (newest && (!upTo || !after(newest, upTo))) unread.delete(channel);
}

phoenix.hook(phoenix.gateway.messageCreate, {
  before(message) {
    if (message.guild_id) return;
    const channel = message.channel_id;
    if (me && message.author?.id === me) {
      unread.delete(channel);
      return;
    }
    const was = unread.has(channel);
    unread.set(channel, message.id);
    if (silence(message, was, me)) message.flags = (message.flags ?? 0) | SUPPRESS_NOTIFICATIONS;
  },
});

const ack = phoenix.gateway["messageAck"]                                                                        ;
if (ack) phoenix.on(ack, ({ channel_id, message_id }) => read(channel_id, message_id));

// Discord may not echo this session's own acks back over the gateway, so watch them go out too.
phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/ack" }, (req) => {
  const match = /^\/channels\/(\d+)\/messages\/(\d+)\/ack/.exec(req.path);
  if (match) read(match[1], match[2]);
});
phoenix.discord.onRequest({ method: "POST", pathPrefix: "/read-states/ack-bulk" }, (req) => {
  const body = req.json                                                                ();
  for (const state of body?.read_states ?? []) read(state.channel_id, state.message_id);
});
})();
