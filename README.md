# Karayel

**Claude Opus 5.6 ile tek promptluk oyun denemesi.** İlk istek tek cümleydi: sınırlarını zorlayan, uzun soluklu, fotogerçekçi bir three.js oyunu. Kodun tamamını model yazdı. Gerilim, dövüş ve rota işaretleri sonradan birkaç kısa geri bildirimle eklendi.

![Ana menü](docs/menu.jpg)

Karga Adası, Ekim 1987. Eski bekçi kayıp, beş gece boyunca fenerin ışığı sende. Tarayıcıda çalışan, tek kişilik, hikayeli bir fener bekçiliği oyunu (three.js, WebGL2).

| Fener | Dövüş |
| --- | --- |
| ![Gemiyi ışıkla geçirmek](docs/fener.jpg) | ![İşaret fişeği](docs/dovus.jpg) |

## Çalıştırma

[Node.js](https://nodejs.org) ve güçlü bir ekran kartı gerekir (RTX 5070 Ti ile denendi). Repo yaklaşık 240 MB doku ve model içerir.

```
git clone https://github.com/halitgoymen/karayel.git
cd karayel
npm install
npm run dev
```

Sonra http://localhost:5190 adresini aç. Windows'ta `Karayel.bat` dosyasına çift tıklamak da yeter.

## Kontroller

Fare ile bak, W A S D yürü, Shift koş, E kullan, F el feneri, sağ tık güçlü ışın, sol tık fişek at, Tab defter, Esc duraklat.
Lambanın başında: fareyle ışığı çevir, R basılı tut pompala, Boşluk sis düdüğü, X ayrıl.
Hepsi Ayarlar ekranından değişir. Oyun kolu da çalışır.

## Dosyalar

- `src/gfx`: görüntü hattı (GTAO, hacimsel sis ve ışık, TAA, bloom, otomatik pozlama, AgX)
- `src/world`: gökyüzü, FFT okyanus, arazi, yapılar, yağmur ve parçacıklar
- `src/game`: oyuncu, çarpışma, gemiler, hikaye, arayüz
- `src/audio`: sentezlenen efektler, müzik, telsiz filtresi
- `tools`: gemi rotası benzetimi (`routes.mjs`)

## Test

- `node tools/routes.mjs`: gemi rotalarını iyi, orta, dikkatsiz ve ışıksız oyuncuyla oynatır.
- `?qa=1&phase=N`: N. bölümden başlar (0-10), kaydı değiştirmez. `&bot=1&fast=4` kendi kendine oynar.

## Kaynaklar

- Dokular ve modeller: Poly Haven (CC0)
- Yazı tipleri: Spectral, Spectral SC, Caveat (SIL OFL)
- Konuşmalar: yerel yapay zeka seslendirmesi (VoxCPM2). Efektler ve müzik kodla üretilir, kayıt değildir.

## Dövüş

`src/game/foes.js`. Boğulanlar sudan çıkar, ışık onları yakar. Üç tür var: sıradan, hızlı (ışıktan yana kaçar), iri (iki kat ışık ister). Kuleye tırmananları fenerin ışını düşürür. Dalgalar `story.js` içinde `g.foes.start({...})` ile başlar; `must: true` olanlar temizlenmeden uyunmaz. Düşmek bölümü başa sarmaz.
Denge ve hata testi (`?qa=1&phase=1` sayfasında): `import('/src/game/qa.js')` sonra `suite(K)` (insan gibi dövüşen iki oyuncu) ve `things(K)` (kapı, soba, fare).

## Gerilim anları

`src/game/dread.js`. Oyuncuya zarar vermez, hikayeyi durdurmaz. Ayarlardan kapanır. Figür hep eski fenere bakar, finalin ipucudur.
