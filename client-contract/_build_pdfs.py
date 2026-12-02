#!/usr/bin/env python3
import html, re, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FILES = ["SERVICE_AGREEMENT.md"]
CSS = """
@page {
  size: A4;
  margin: 16mm 16mm 18mm 16mm;
  @bottom-left {
    content: "Service Agreement  ·  Ecosyz Core Solutions Private Limited and Norion India Pvt. Ltd.";
    font-family: "Times New Roman", Times, serif;
    font-size: 8pt;
    color: #444;
  }
  @bottom-right {
    content: "Page " counter(page);
    font-family: "Times New Roman", Times, serif;
    font-size: 8pt;
    color: #444;
  }
}
body { font-family: "Times New Roman", Times, serif; color: #111; line-height: 1.45; margin: 0; font-size: 11pt; }
header.letterhead { text-align: center; padding: 0 0 8px; margin: 0 0 14px; border-bottom: 1.5px solid #111; }
header.letterhead .co { font-size: 13pt; font-weight: 700; letter-spacing: 0.04em; margin: 0; text-transform: uppercase; }
header.letterhead .brand { font-size: 10pt; font-style: italic; margin: 2px 0 6px; }
header.letterhead .meta, header.letterhead .addr { font-size: 8.5pt; margin: 1px 0; color: #222; }
.doctitle { text-align: center; margin: 14px 0 16px; }
.doctitle h1 { font-size: 16pt; letter-spacing: 0.08em; margin: 0 0 4px; font-weight: 700; }
.doctitle .sub { font-size: 11pt; margin: 0; }
h1 { font-size: 16pt; }
h2 { font-size: 13pt; margin: 1.25em 0 0.4em; border-bottom: 1px solid #111; padding-bottom: 0.15em; }
h3 { font-size: 11.5pt; margin: 1em 0 0.3em; }
p { margin: 0.45em 0; }
ul, ol { margin: 0.35em 0 0.6em; padding-left: 1.2em; }
blockquote { margin: 0.8em 0; padding: 8px 12px; background: #f7f1e8; border-left: 3px solid #6e1d1d; }
table { width: 100%; border-collapse: collapse; margin: 0.7em 0 1em; font-size: 9.5pt; }
th, td { border: 1px solid #cfc6ba; padding: 4px 6px; vertical-align: top; text-align: left; }
th { background: #f3eee6; }
"""

def inline(text):
    text = html.escape(text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)
    return text

def is_sep(line):
    return bool(re.match(r"^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$", line))

def split_row(line):
    line = line.strip()
    if line.startswith("|"): line = line[1:]
    if line.endswith("|"): line = line[:-1]
    return [c.strip() for c in line.split("|")]

def convert(md, title):
    lines = md.replace("\r\n","\n").split("\n")
    out, i, skipped = [], 0, False
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("#"):
            level = len(line) - len(line.lstrip("#"))
            if level == 1 and not skipped:
                skipped = True
                i += 1
                continue
            level = min(level, 3)
            out.append(f"<h{level}>{inline(line[level:].strip())}</h{level}>")
            i += 1
            continue
        if line.strip() == "---":
            out.append("<hr>"); i += 1; continue
        if line.startswith(">"):
            buf = []
            while i < len(lines) and lines[i].startswith(">"):
                buf.append(lines[i].lstrip(">").strip()); i += 1
            out.append("<blockquote><p>" + inline(" ".join(buf)) + "</p></blockquote>")
            continue
        if "|" in line and i + 1 < len(lines) and is_sep(lines[i+1]):
            header = split_row(line); i += 2; rows = []
            while i < len(lines) and "|" in lines[i] and lines[i].strip():
                rows.append(split_row(lines[i])); i += 1
            out.append("<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in header) + "</tr></thead><tbody>")
            for row in rows:
                cells = row + [""] * (len(header) - len(row))
                out.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in cells[:len(header)]) + "</tr>")
            out.append("</tbody></table>")
            continue
        if re.match(r"^[-*] ", line):
            out.append("<ul>")
            while i < len(lines) and re.match(r"^[-*] ", lines[i]):
                out.append("<li>" + inline(lines[i][2:].strip()) + "</li>"); i += 1
            out.append("</ul>"); continue
        if re.match(r"^\d+\.\s", line):
            out.append("<ol>")
            while i < len(lines) and re.match(r"^\d+\.\s", lines[i]):
                out.append("<li>" + inline(re.sub(r"^\d+\.\s", "", lines[i])) + "</li>"); i += 1
            out.append("</ol>"); continue
        buf = [line]; i += 1
        while i < len(lines) and lines[i].strip() and not lines[i].startswith(("#", ">", "|", "-")) and not re.match(r"^\d+\.\s", lines[i]) and lines[i].strip() != "---":
            buf.append(lines[i]); i += 1
        parts = []
        for idx, raw in enumerate(buf):
            parts.append(inline(raw.strip()))
            if idx < len(buf) - 1:
                parts.append("<br>" if raw.endswith("  ") else " ")
        out.append("<p>" + "".join(parts) + "</p>")
    body = "\n".join(out)
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>{html.escape(title)}</title><style>{CSS}</style></head><body>
<header class="letterhead">
<p class="co">Ecosyz Core Solutions Private Limited</p>
<p class="brand">Open Idea</p>
<p class="meta">CIN U62020UP2024PTC207909 &nbsp;·&nbsp; PAN AAICE3563F &nbsp;·&nbsp; GST 09AKZPY9739M1ZE</p>
<p class="addr">Registered Office: 8125, 8th Floor, Gaur City Mall Office Space, Sector 4, Greater Noida West, Gautam Buddha Nagar, Uttar Pradesh 201318</p>
</header>
<div class="doctitle">
<h1>SERVICE AGREEMENT</h1>
<p class="sub">For the Bhojpatra website, mobile applications, and support</p>
</div>
{body}</body></html>"""

def main():
    html_dir = ROOT / "_html"
    html_dir.mkdir(exist_ok=True)
    for name in FILES:
        md = (ROOT / name).read_text(encoding="utf-8")
        title = md.splitlines()[0].lstrip("# ").strip()
        html_path = html_dir / (Path(name).stem + ".html")
        html_path.write_text(convert(md, title), encoding="utf-8")
        pdf = ROOT / (Path(name).stem + ".pdf")
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={pdf}", html_path.as_uri()], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        print(pdf.name)

if __name__ == "__main__":
    main()
