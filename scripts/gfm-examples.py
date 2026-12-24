"""Extract test inputs from a local copy of https://github.github.com/gfm/ (0.29)."""
import html
import json
from pathlib import Path
import re
import sys

source = Path(sys.argv[1]).read_text(encoding="utf-8")
examples = []
for match in re.finditer(r'id="example-(\d+)">', source):
    block = source[match.start():].split('class="example"', 1)[0]
    pair = re.findall(r'<pre><code class="language-(?:markdown|html)">(.*?)</code></pre>', block, re.S)[:2]
    if len(pair) == 2:
        fields = [html.unescape(re.sub(r'</?span[^>]*>', '', part)).replace('→', '\t') for part in pair]
        examples.append([int(match[1]), *fields])

if [row[0] for row in examples] != list(range(1, 678)):
    sys.exit("Expected examples 1–677 from the 0.29-gfm specification")
print(json.dumps(examples))
