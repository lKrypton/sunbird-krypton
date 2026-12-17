# Değişen kod

`sunbird-krypton.patch`, [sunbird-tools/sunbird](https://github.com/sunbird-tools/sunbird) `ca9144a` (0.8.5'ten sonraki ana dal) üzerine yapılan bütün değişikliklerdir. 2026-12-17, Krypton. Lisans EUPL-1.2.

- `voice_card.rs`, `voice_join.rs`: ses simgesinin kartı, çift tıkla bağlanma
- `voice_names.rs`, `locate/voice_name.rs`: ses kanalındaki isimlere rol rengi
- `ui-desktop/windows.rs`: "bilgisayarla başla" ve `discord://` linkleri aynı sürümü açar
- `recovery.rs`: Discord güncellenince çıkan uyarının yazısı
- `locate/header.rs`, `locate/rows.rs`, `locate/settings.rs`: Discord 2.0.101652'de bulunamayan üç parça

`read-all.wasm` ve `spotify-tweaks.wasm` aynı commit'in `plugins/` klasöründen `plugin-pack` ile derlendi.

Derlemek için:

```sh
git clone https://github.com/sunbird-tools/sunbird && cd sunbird
git checkout ca9144a && git apply sunbird-krypton.patch
cargo build --locked --release -p phoenix-loader
```
