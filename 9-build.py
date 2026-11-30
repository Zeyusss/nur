#!/usr/bin/env python3
"""Build index.html (one self-contained file) from src/.

    python3 build.py

No dependencies. The result is what GitHub Pages serves.
"""
import re
from pathlib import Path

root = Path(__file__).parent
src = root / "src"

css = (src / "fonts.css").read_text() + (src / "styles.css").read_text()
data = (src / "data.js").read_text().replace("export const", "const")
app = (src / "app.js").read_text()
app = re.sub(r"^import .*\n", "", app, flags=re.M).replace("export function mount", "function mount")

html = (src / "template.html").read_text()
html = html.replace("/*CSS*/", css).replace("/*JS*/", data + "\n" + app)
(root / "index.html").write_text(html)
print("index.html", len(html) // 1024, "KB")
