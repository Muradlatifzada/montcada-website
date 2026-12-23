#!/usr/bin/env python3
"""MONTCADA WordPress mövzusunu yığır: sayt fayllarını mövzuya köçürür və zip düzəldir.

İstifadə:  python3 wordpress/build-theme.py
Nəticə:    wordpress/montcada-theme.zip  (WordPress → Görünüş → Mövzular → Yüklə)
"""
import os, shutil, zipfile, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
THEME = os.path.join(HERE, "montcada-theme")
SKIP = {".git", ".github", "wordpress", "locales", "README.md", ".gitignore",
        "a_refined_high_end_logo_banner_dark_forest_green.png"}  # istifadə olunmur


def refresh_light_theme():
    """style.css-in sonundakı açıq krem mövzu bölməsini (html.theme-light) yenidən yaradır."""
    import subprocess
    css = os.path.join(REPO, "style.css")
    tmp = css + ".light"
    subprocess.check_call([sys.executable, os.path.join(HERE, "tools-light-theme.py"), css, tmp])
    base = open(css, encoding="utf-8").read()
    mark = "/* ===== LIGHT THEME (auto) ===== */"
    if mark in base:
        base = base[:base.index(mark)].rstrip() + "\n\n"
    open(css, "w", encoding="utf-8").write(base + open(tmp, encoding="utf-8").read())
    os.remove(tmp)


def build(dest_theme_dir):
    refresh_light_theme()
    site = os.path.join(dest_theme_dir, "site")
    if os.path.exists(site):
        shutil.rmtree(site)
    os.makedirs(site)
    for name in os.listdir(REPO):
        if name in SKIP or name.startswith("."):
            continue
        src = os.path.join(REPO, name)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(site, name))
        else:
            shutil.copy2(src, os.path.join(site, name))


def optimize_images(site):
    """Böyük şəkilləri sıxır (keyfiyyət gözlə seçilmir, ölçü 4-5 dəfə kiçilir).
    GitHub-dakı orijinallara toxunmur — yalnız mövzunun içindəki nüsxələr."""
    try:
        from PIL import Image
    except ImportError:
        print("Pillow yoxdur, şəkillər sıxılmadı")
        return
    saved = 0
    for base, _, files in os.walk(site):
        for f in files:
            path = os.path.join(base, f)
            ext = f.lower().rsplit(".", 1)[-1]
            if ext not in ("webp", "jpg", "jpeg") or os.path.getsize(path) < 350_000:
                continue
            im = Image.open(path)
            im.load()
            if max(im.size) > 2000:
                im.thumbnail((2000, 2000))
            tmp = path + ".tmp"
            if ext == "webp":
                im.convert("RGB").save(tmp, "WEBP", quality=80, method=4)
            else:
                im.convert("RGB").save(tmp, "JPEG", quality=82, optimize=True, progressive=True)
            before, after = os.path.getsize(path), os.path.getsize(tmp)
            if after < before:
                os.replace(tmp, path)
                saved += before - after
            else:
                os.remove(tmp)
    print("Şəkillər sıxıldı: %.1f MB qənaət" % (saved / 1e6))


def main():
    out_dir = sys.argv[1] if len(sys.argv) > 1 else None
    tmp = os.path.join(HERE, "_build", "montcada")
    if os.path.exists(os.path.dirname(tmp)):
        shutil.rmtree(os.path.dirname(tmp))
    shutil.copytree(THEME, tmp, ignore=shutil.ignore_patterns("site"))
    build(tmp)
    optimize_images(os.path.join(tmp, "site"))
    zpath = os.path.join(HERE, "montcada-theme.zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(tmp):
            for f in files:
                full = os.path.join(base, f)
                z.write(full, os.path.join("montcada", os.path.relpath(full, tmp)))
    if out_dir:
        if os.path.exists(out_dir):
            shutil.rmtree(out_dir)
        shutil.copytree(tmp, out_dir)
    shutil.rmtree(os.path.dirname(tmp))
    print("Hazırdır:", zpath)


if __name__ == "__main__":
    main()
