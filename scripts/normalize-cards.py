#!/usr/bin/env python3
"""Normalize reference card classes across public pages."""
import re
from pathlib import Path

files = [
    Path("src/app/about/page.tsx"),
    Path("src/app/compare/page.tsx"),
    Path("src/components/history/history-explorer.tsx"),
]

for f in files:
    s = f.read_text(encoding="utf-8")
    orig = s
    # Full-card pattern: card-glass ... border border-white/40 ... dark:border-white/10
    s = s.replace("card-glass", "card-flat")
    s = s.replace("rounded-3xl", "rounded-[1.25rem] sm:rounded-[1.4rem]")
    s = s.replace("rounded-2xl border border-white/40", "rounded-2xl")
    s = re.sub(r"\s+border border-white/40", "", s)
    s = re.sub(r"\s+dark:border-white/10", "", s)
    # Inner dividers -> reference hairline
    s = s.replace("border-b border-white/40", "border-b hairline")
    s = s.replace("border-t border-white/40", "border-t hairline")
    s = s.replace("bg-white/30", "bg-[#F3F7FC]")
    if s != orig:
        f.write_text(s, encoding="utf-8")
        print(f"updated {f}")
    else:
        print(f"no change {f}")
