"""Shared helpers: parse lirik.txt exactly as given."""
import re, unicodedata

# section labels: "(Chorus)", "[Chorus]" or a bare label line such as "Pre-Chorus", "Final Chorus", "Bridge"
SECTION_RE = re.compile(
    r"(?:intro|outro|interlude|instrumental|hook|bridge|refrain|(?:pre[- ]?)?chorus|(?:final |last )?chorus"
    r"|(?:final |last )?hook|verse(?: ?\d+)?|korus|rangkap(?: ?\d+)?|jambatan)(?: ?\d+)?", re.I)


def section_label(t):
    """Return the section name if this lyric-file line is a label, else None."""
    m = re.fullmatch(r"[(\[](.+)[)\]]", t)
    if m:
        return m.group(1).strip()
    if SECTION_RE.fullmatch(t.strip().rstrip(":")):
        return t.strip().rstrip(":")
    # "Bridge (Breakdown)", "Chorus [x2]": a label followed by a note in brackets
    m = re.fullmatch(r"(.+?)\s*[(\[][^()\[\]]*[)\]]", t.strip().rstrip(":"))
    if m and SECTION_RE.fullmatch(m.group(1)):
        return m.group(1)
    return None


def norm(s):
    s = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s if c.isalpha())


def parse_lyrics(path):
    lines, section, verse_n, blank_run, kind = [], None, 0, 2, None
    for raw in open(path, encoding="utf-8").read().split("\n"):
        t = raw.strip()
        if not t:
            blank_run += 1
            continue
        lab = section_label(t)
        if lab:
            section = lab
            blank_run = 0
            continue
        auto_verse = section is None or section.lower().startswith("verse")
        if section is None or blank_run >= 2 or (blank_run == 1 and auto_verse):
            if auto_verse:
                verse_n += 1
                section = f"Verse {verse_n}"
            else:
                section = "Bridge"
        blank_run = 0
        low = section.lower()
        kind = "chorus" if re.match(r"^(final )?chorus", low) else ("pre" if "pre" in low else "verse")
        lines.append({"text": t, "section": section, "kind": kind})
    return lines
