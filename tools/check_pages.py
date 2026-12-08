#!/usr/bin/env python3
"""
Pre-deploy check for every src/*.html (no arguments; exits 0 when none
exist). From the saskit scaffold. Apps Script page delivery failed on three things, so this
blocks all three:
  1. non-ASCII characters (write them as \\uXXXX in JS, &#NNNN; in HTML, \\XXXX in CSS)
  2. a double slash anywhere inside <script> (URLs and // comments): use /* */
     comments and build URLs with ["https:", "", "host", "path"].join("/")
  3. template scriptlets (<? ?>) in a page served with createHtmlOutputFromFile.
     Pages that are deliberately templates are listed in TEMPLATE_PAGES.
It also syntax-checks inline scripts with Node, if Node is installed.

  python3 tools/check_pages.py [--root DIR]   # --root is used by tests
"""
import glob, os, re, shutil, subprocess, sys, tempfile

# Pages (relative paths, forward slashes) that legitimately use <? ?> scriptlets.
# Pages served through createTemplateFromFile (scriptlets are legitimate
# there). List your template pages relative to the repo root.
TEMPLATE_PAGES = set()


def check(path, rel):
    html = open(path, encoding='utf-8').read()
    problems = []
    bad = [(i + 1, l) for i, l in enumerate(html.split('\n')) if any(ord(c) > 127 for c in l)]
    if bad:
        problems.append(f'{len(bad)} line(s) with non-ASCII characters, first at line {bad[0][0]}')
    for m in re.finditer(r'<script\b[^>]*>(.*?)</script>', html, re.S | re.I):
        js = m.group(1)
        start = html[:m.start(1)].count('\n') + 1
        for i, l in enumerate(js.split('\n')):
            if '//' in l:
                problems.append(f'double slash in script at line {start + i}: {l.strip()[:80]}')
        if shutil.which('node') and '<?' not in js:
            with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
                f.write(js)
            try:
                r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
            finally:
                os.unlink(f.name)
            if r.returncode:
                problems.append('JavaScript syntax error:\n' + r.stderr)
    if rel not in TEMPLATE_PAGES and ('<?' in html or '?>' in html):
        problems.append('template scriptlet (<? ?>) found and page is not in TEMPLATE_PAGES')
    return problems


def main(argv):
    root = os.getcwd()
    if '--root' in argv:
        root = os.path.abspath(argv[argv.index('--root') + 1])
    paths = sorted(glob.glob(os.path.join(root, 'src', '*.html')))
    failed = 0
    for p in paths:
        rel = os.path.relpath(p, root).replace(os.sep, '/')
        problems = check(p, rel)
        if problems:
            failed += 1
            print('FAIL ' + rel)
            for pr in problems:
                print(' - ' + pr)
        else:
            print('OK ' + rel)
    if not paths:
        print('No HTML pages to check.')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
