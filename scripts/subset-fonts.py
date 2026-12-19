"""Regenerate the landing page fonts on the VPS with fonttools==4.60.1 and brotli==1.1.0."""

from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

fonts = Path(__file__).resolve().parents[1] / "public" / "fonts"
# Keep printable ASCII, Portuguese accents in both cases, currency spacing
# and editorial punctuation. The full original faces remain CSS fallbacks.
extra = "áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ  ©ªº°·–—‘’“”•…€−"
codepoints = set(range(32, 127)) | set(map(ord, extra))

for source in ("inter-v3", "newsreader-1"):
    original = fonts / (source + ".woff2")
    font = TTFont(original, recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=codepoints)
    subsetter.subset(font)
    output = BytesIO()
    font.save(output)
    data = output.getvalue()
    hash_id = sha256(data).hexdigest()[:12]
    path = fonts / f"{source.split('-')[0]}-{hash_id}.woff2"
    path.write_bytes(data)
    print(path.name, original.stat().st_size, "to", len(data), "bytes")
