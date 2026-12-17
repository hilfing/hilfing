"""Export type outlines for the profile renderer. Requires fonttools[woff]."""
import json
import string
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def outlines(font):
    glyphs = font.getGlyphSet()
    chars = {}
    cmap = font.getBestCmap()
    for char in string.printable + "é·":
        if ord(char) not in cmap:
            continue
        glyph = glyphs[cmap[ord(char)]]
        pen = SVGPathPen(glyphs, ntos=lambda n: str(round(n)))
        glyph.draw(pen)
        chars[char] = [glyph.width, pen.getCommands()]
    return {"em": font["head"].unitsPerEm, "chars": chars}


root = Path(sys.argv[1])
fonts = root / "public/fonts"
body = TTFont(root / "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2")
print(json.dumps({
    "forge": outlines(TTFont(fonts / "HilFingForge-Bold.ttf")),
    "relay": outlines(TTFont(fonts / "HilFingRelay-Regular.ttf")),
    "body": outlines(instantiateVariableFont(body, {"wght": 640})),
    "bold": outlines(instantiateVariableFont(body, {"wght": 800})),
}))
