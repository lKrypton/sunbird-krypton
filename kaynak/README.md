# Değişen kod

`sunbird-0.8.2-krypton.patch`, [sunbird-tools/sunbird](https://github.com/sunbird-tools/sunbird) `2282a20` (0.8.2) üzerine yapılan bütün değişikliklerdir. 2026-12-13, Krypton. Lisans EUPL-1.2.

- `voice_card.rs`, `voice_join.rs`: ses simgesinin kartı, çift tıkla bağlanma
- `voice_names.rs`, `locate/voice_name.rs`: ses kanalındaki isimlere rol rengi
- `ui-desktop/windows.rs`: "bilgisayarla başla" ve `discord://` linkleri aynı sürümü açar
- `recovery.rs`: Discord güncellenince çıkan uyarının yazısı

Derlemek için:

```sh
git clone https://github.com/sunbird-tools/sunbird && cd sunbird
git checkout 2282a20 && git apply sunbird-0.8.2-krypton.patch
cargo build --locked --release -p phoenix-loader
```
