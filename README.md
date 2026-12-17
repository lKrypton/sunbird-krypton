# Discord+

Discord yeni sürümüne (Rust) geçince Vencord çalışmaz oldu. Bu paket, aynı özellikleri yeni Discord'a geri getiriyor. Türkçe, tek tıkla kurulur, tek tıkla kalkar.

## Kurulum

1. [Son sürümden](https://github.com/lKrypton/sunbird-krypton/releases/latest) **Discord-Plus.zip** dosyasını indir.
2. Zip'i bir klasöre çıkart.
3. **Kur.bat**'a çift tıkla. "Windows bilgisayarınızı korudu" derse **Ek bilgi → Yine de çalıştır**.

Bitti. Bundan sonra Discord'u masaüstündeki **Discord+** simgesinden aç. Görev çubuğuna da onu sabitle.

**Güncelleme:** Yeni zip'i indirip Kur.bat'a tekrar bas. Ayarların durur.
**Kaldırma:** Kaldir.bat ya da Windows Ayarlar → Uygulamalar → Discord+.

Sadece 64 bit Windows 10 ve 11.

## Neler var

**Ses**
- Ses kanalındaki isimler rol renginde
- İsmin yanındaki ses simgesinin üstüne gelince o kanaldakiler açılır, çift tıklayınca bağlanırsın
- Göremediğin kanallar ve oradaki kişiler (sunucuya sağ tık)
- Aramada ne kadardır olduğun, yayın önizlemesini büyütme, sesli mesajı indirme

**Mesajlar**
- Silinen ve düzenlenen mesajlar
- Mesaj çevirme, mesaj linklerinin önizlemesi
- Çift tıkla yanıtla ya da düzenle
- Resim ve videoyu gizleme, bütün spoilerları açma
- GIF ve sticker seçince hemen gitmez, mesajına eklenir
- Sessiz mesaj, "yazıyor" yazısını gizleme
- `!onizle mesaj` yazınca mesajın nasıl görüneceğini sadece sen görürsün
- Emoji kodu, sticker linki ve dosya içeriği kopyalama, görselle arama
- Linklerden takip kodlarını silme

**Kişiler ve sunucular**
- Kim telefondan, kim bilgisayardan bağlı
- Birinin yetkileri, rollerin rengi, simgesi ve üyeleri
- Üye sayısı, sunucu bilgileri, ortak grup sohbetleri
- Arkadaşlıktan çıkarılınca ya da sunucudan atılınca haber verme
- Susturulanların kalan süresi
- Profil linki kopyalama, profil resmini kaydetme
- Engellediklerinin mesajlarını tamamen gizleme

**Diğer**
- Bütün sunucuları tek tuşla okundu yapma
- Bildirim sesini ayarlama, bir DM'den sadece ilk mesajda ses
- Oyun durumunu tek tuşla açıp kapatma
- Konuşurken Spotify durmaz
- Discord'un kullanım verisi toplamasını kapatma

İstemediğini Discord'da **Ayarlar → Sunbird → Plugins** kısmından kapatabilirsin.

## Defender engellerse

Açıcı dosya (`sunbird.exe`) imzasız ve işi gereği Discord'un içine kod yüklüyor. Bu yüzden bazı antivirüsler, Windows Defender dahil, onu riskli sayabiliyor. Dosya bizim değil, [Sunbird'ün resmî sürümü](https://github.com/sunbird-tools/sunbird/releases/tag/v0.8.2). Kurulum onu oradan indirir ve değişmemiş olduğunu kontrol eder.

Kurulum senin antivirüs ayarına dokunmaz. Güvenip güvenmemek sana kalmış. İzin vermek istersen: **Windows Güvenliği → Virüs ve tehdit koruması → Koruma geçmişi → ilgili kayıt → İzin ver**, sonra Kur.bat'a tekrar bas.

## Sorun olursa

- **Eklentiler yok:** Discord'u kendi simgesinden açmışsındır. Tamamen kapat, Discord+ simgesinden aç.
- **"Discord güncellendi" uyarısı:** Discord değişmiş, buranın da güncellenmesi gerekiyor. O zamana kadar Discord'un kendi simgesi normal çalışır.
- **Discord açılmıyor:** Discord'u kendi simgesinden aç. Discord'un dosyalarına dokunulmadığı için o hep çalışır.

## Bilmen gereken

Bu Discord'un resmî bir şeyi değil. Discord'un kuralları istemciyi değiştirmeye izin vermiyor. Kullanmak senin kararın.

## Kaynak ve lisans

[Sunbird](https://github.com/sunbird-tools/sunbird) 0.8.5 (ve sonrasındaki ana dal) üzerine kuruludur (EUPL-1.2). Değiştirdiğimiz yerler [kaynak/](kaynak) klasöründe, kodun tamamı her sürümün yanında `kaynak-kod.zip` olarak durur.

`eklentiler/` içindeki `.js` dosyaları GPL-3.0. Bir kısmı [Vencord](https://github.com/Vendicated/Vencord) ve [hoangvu12/sunbird-plugins](https://github.com/hoangvu12/sunbird-plugins) eklentilerinden uyarlandı, yazarları dosyaların başında. `.wasm` dosyaları Sunbird'ün kendi kataloğundan ya da kaynağından derlendi, EUPL-1.2 ([kaynak](https://github.com/sunbird-tools/sunbird/tree/main/plugins), [diğerleri](https://github.com/sunbird-tools/plugins)).

Discord, Discord Inc.'in markasıdır. Bu proje Discord ya da Sunbird ekibiyle bağlantılı değildir.
