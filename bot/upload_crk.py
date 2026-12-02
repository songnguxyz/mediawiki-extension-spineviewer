#!/usr/bin/env python3
"""Upload the Spine sets of one character as Crk_<game file name> (contracts/bot-upload.md).

Dry run by default; --apply writes. Run `--self-check` for the offline check.
"""
import argparse
import hashlib
import os

EXTS = ('.skel', '.json', '.atlas', '.png')
PAGE_TEXT = '{{Spine file|game=Cookie Run: Kingdom|character=%s|source=datamine}}'


def target_name(path):
    return 'Crk_' + os.path.basename(path)


def sha1(path):
    with open(path, 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()


def decide(local_sha1, remote_sha1):
    """remote_sha1 is None when the file does not exist on the wiki."""
    if remote_sha1 is None:
        return 'uploaded'
    return 'skipped' if remote_sha1 == local_sha1 else 'updated'


def find_files(batch):
    return sorted(os.path.join(d, n) for d, _, ns in os.walk(batch) for n in ns if n.lower().endswith(EXTS))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('batch', nargs='?')
    ap.add_argument('--character')
    ap.add_argument('--apply', action='store_true', help='write to the wiki (default: dry run)')
    ap.add_argument('--self-check', action='store_true')
    a = ap.parse_args()
    if a.self_check:
        assert target_name('/x/y/cookie0679.skel') == 'Crk_cookie0679.skel'
        assert target_name('cookie0679_portrait.atlas') == 'Crk_cookie0679_portrait.atlas'
        assert decide('a', None) == 'uploaded'
        assert decide('a', 'a') == 'skipped'
        assert decide('a', 'b') == 'updated'
        print('ok')
        return
    if not a.batch or not a.character:
        ap.error('batch and --character are required')

    import pywikibot  # imported late so --self-check needs no wiki setup
    site = pywikibot.Site()
    site.login()  # Site() alone is anonymous; upload needs the bot account
    rows = []
    for path in find_files(a.batch):
        page = pywikibot.FilePage(site, 'File:' + target_name(path))
        remote = page.latest_file_info.sha1 if page.exists() else None
        action = decide(sha1(path), remote)
        if a.apply and action != 'skipped':
            site.upload(page, source_filename=path, comment='Update from datamine' if remote else 'Upload from datamine',
                        text=PAGE_TEXT % a.character, ignore_warnings=True if remote else ['was-deleted', 'exists-normalized'])  # harmless on new names; 'duplicate' still stops
        rows.append((action, page.title(with_ns=False)))
    print('%-10s %s' % ('action', 'file') + ('' if a.apply else '   (dry run, nothing written)'))
    for action, name in rows:
        print('%-10s %s' % (action, name))


if __name__ == '__main__':
    main()
