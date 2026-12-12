#!/usr/bin/env python3
"""MONTCADA WordPress mövzusunu yığır: sayt fayllarını mövzuya köçürür və zip düzəldir.

İstifadə:  python3 wordpress/build-theme.py
Nəticə:    wordpress/montcada-theme.zip  (WordPress → Görünüş → Mövzular → Yüklə)
"""
import os, shutil, zipfile, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
THEME = os.path.join(HERE, "montcada-theme")
SKIP = {".git", ".github", "wordpress", "locales", "README.md", ".gitignore"}


def build(dest_theme_dir):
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


def main():
    out_dir = sys.argv[1] if len(sys.argv) > 1 else None
    tmp = os.path.join(HERE, "_build", "montcada")
    if os.path.exists(os.path.dirname(tmp)):
        shutil.rmtree(os.path.dirname(tmp))
    shutil.copytree(THEME, tmp, ignore=shutil.ignore_patterns("site"))
    build(tmp)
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
