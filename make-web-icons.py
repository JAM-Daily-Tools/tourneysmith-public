"""Refresh raster icons on macOS from the app's launcher master."""

from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parent
master = root.parent / "tourneysmith/assets/branding/tourneysmith-icon-source.png"


def resize(size, output):
    run(["sips", "-Z", str(size), str(master), "--out", str(output)], check=True)


resize(72, root / "brand-mark.png")
resize(32, root / "favicon.png")
resize(180, root / "apple-touch-icon.png")

with TemporaryDirectory() as tmp:
    tile = Path(tmp) / "tile.png"
    resize(420, tile)
    run(["sips", "-p", "630", "1200", "--padColor", "F7F6F0", str(tile),
         "--out", str(root / "og-image.png")], check=True)
