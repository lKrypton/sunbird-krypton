# Değişen kod

`sunbird-0.8.4-krypton.patch`, [sunbird-tools/sunbird](https://github.com/sunbird-tools/sunbird) `de41595` (0.8.4) üzerine yapılan bütün değişikliklerdir. 2026-12-16, Krypton. Lisans EUPL-1.2.

- `voice_card.rs`, `voice_join.rs`: ses simgesinin kartı, çift tıkla bağlanma
- `voice_names.rs`, `locate/voice_name.rs`: ses kanalındaki isimlere rol rengi
- `ui-desktop/windows.rs`: "bilgisayarla başla" ve `discord://` linkleri aynı sürümü açar
- `recovery.rs`: Discord güncellenince çıkan uyarının yazısı
- `locate/header.rs`, `locate/rows.rs`, `locate/settings.rs`: Discord 2.0.101652'de bulunamayan üç parça

Derlemek için:

```sh
git clone https://github.com/sunbird-tools/sunbird && cd sunbird
git checkout de41595 && git apply sunbird-0.8.4-krypton.patch
cargo build --locked --release -p phoenix-loader
```
