# MONTCADA — WordPress mövzusu və admin panel

Bu qovluqda saytı idarə edən admin panel var. Sayt dizaynı dəyişmir: eyni HTML/CSS/JS faylları
WordPress-in içində işləyir, mətnlər, məhsullar, şəkillər və layihələr isə admin paneldən gəlir.

## Zip faylını yığmaq
```
python3 wordpress/build-theme.py
```
Nəticə: `wordpress/montcada-theme.zip`

## Quraşdırmaq (test saytında)
1. WordPress admin → Görünüş (Appearance) → Mövzular (Themes) → Əlavə et → Mövzu yüklə → `montcada-theme.zip`.
2. "Aktivləşdir" düyməsini bas.
3. Parametrlər (Settings) → Daimi keçidlər (Permalinks) → "Yazı adı" seç → Yadda saxla.
4. Sol menyuda **MONTCADA** bölməsi açılır. Parametrlər bölməsində DeepL açarını yaz.

## Admin paneldə
- **Məhsullar** — əlavə et, redaktə et, sil; avtomatik və ya əl ilə sıralama.
- **Saytın mətnləri** — hər mətn AZ/RU/EN, hər birində "Avtomatik tərcümə" quşu.
- **Şəkillər və kartlar** — saytdakı istənilən şəkli dəyiş və ya geri qaytar.
- **Layihələr** — decking layihələrinin şəkil və videoları.
- **Parametrlər** — WhatsApp, telefonlar, e-poçt, DeepL açarı.
