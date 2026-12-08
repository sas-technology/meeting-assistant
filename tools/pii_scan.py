#!/usr/bin/env python3
"""
Scan the repository for personal data and live IDs before committing.

  python3 tools/pii_scan.py                  # scan the repo
  python3 tools/pii_scan.py --root DIR       # scan another directory (used by tests)
  python3 tools/pii_scan.py --names FILE     # also check a PRIVATE list of real
                                             # names (one per line), kept outside the repo

Flags: emails (except example.org / example.com), Google Calendar IDs, numbers of
6+ digits (except the synthetic person IDs 999001-999099 and 86400000), and
script/sheet IDs by shape (a 1 followed by 40+ of A-Za-z0-9_-) outside *.tpl.
The placeholders <MAIN_SCRIPT_ID> and <MAIN_SHEET_ID> pass.
"""
import os, re, sys

SELF = os.path.join('tools', 'pii_scan.py')
SKIP_DIRS = {'.git', 'node_modules', '.superpowers', '.claude', '.build', '__pycache__'}
SKIP_FILES = {'package-lock.json', '.clasp.json'}  # .clasp.json is the local, gitignored link (ship_check proves it is never tracked)
# The plan quotes bad inputs (123456, 000007) as test cases: exempt from the
# six-digit-number rule only.
NUMBER_EXEMPT_DIRS = ('docs/superpowers/plans/',)
EMAIL = re.compile(r'[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})')
CAL_ID = re.compile(r'\bc_[0-9a-f]{20,}@group\.calendar\.google\.com')
LONG_ID = re.compile(r'(?<!\d)\d{6,}(?!\d)')
GOOGLE_ID = re.compile(r'(?<![A-Za-z0-9_-])(?:1[A-Za-z0-9_-]{40,}|AKfycb[A-Za-z0-9_-]{20,})(?![A-Za-z0-9_-])')
# Git commit SHAs (pinned actions) contain long digit runs.
GIT_SHA = re.compile(r'(?<![0-9A-Za-z])[0-9a-f]{40}(?![0-9A-Za-z])')
ALLOWED_NUMBERS = {'86400000'} | {str(n) for n in range(999001, 999100)}
ALLOWED_DOMAINS = {'example.org', 'example.com', 'group.calendar.google.com'}
# Shared team role mailboxes published in the org-standard SECURITY.md and
# CODE_OF_CONDUCT.md. They are not personal data. Add an address here only if it
# is a role mailbox that the org's standard files already publish.
ALLOWED_EMAILS = {'edtech@sas.edu.sg', 'ithelp@sas.edu.sg'}


def scan(root, names=()):
    hits = []
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS ]
        for fn in files:
            if fn in SKIP_FILES:
                continue
            p = os.path.join(dirpath, fn)
            rel = os.path.relpath(p, root)
            try:
                text = open(p, encoding='utf-8').read()
            except (UnicodeDecodeError, OSError):
                continue
            # In a linked git worktree (or submodule) .git is a file that
            # only points at the git directory, like the .git directory
            # skipped above; its path can hold a digit run. Never tracked.
            if fn == '.git' and text.startswith('gitdir: ') and text.count('\n') <= 1:
                continue
            is_tpl = fn.endswith('.tpl')
            for n, line in enumerate(text.split('\n'), 1):
                for m in EMAIL.finditer(line):
                    if (m.group(1).lower() not in ALLOWED_DOMAINS
                            and m.group(0).lower() not in ALLOWED_EMAILS):
                        hits.append((rel, n, 'email', m.group(0)))
                for m in CAL_ID.finditer(line):
                    hits.append((rel, n, 'calendar id', m.group(0)[:24] + '...'))
                if rel != SELF and not rel.replace(os.sep, '/').startswith(NUMBER_EXEMPT_DIRS):
                    for m in LONG_ID.finditer(GIT_SHA.sub(' ', line)):
                        if m.group(0) not in ALLOWED_NUMBERS:
                            hits.append((rel, n, 'long number', m.group(0)))
                if not is_tpl:
                    for m in GOOGLE_ID.finditer(line):
                        hits.append((rel, n, 'script/sheet id', m.group(0)[:8] + '...'))
                for name in names:
                    if name in line:
                        hits.append((rel, n, 'listed name', name))
    return hits


def main(argv):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    names = []
    if '--root' in argv:
        root = os.path.abspath(argv[argv.index('--root') + 1])
    if '--names' in argv:
        names = [n.strip() for n in open(argv[argv.index('--names') + 1], encoding='utf-8') if n.strip()]
    hits = scan(root, names)
    if hits:
        for h in hits:
            print(f'{h[0]}:{h[1]}  {h[2]}: {h[3]}')
        print(f'\n{len(hits)} possible PII hit(s). Review before committing.')
        return 1
    print('No PII found' + (f' (also checked {len(names)} listed names)' if names else '') + '.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
