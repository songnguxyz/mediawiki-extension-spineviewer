#!/usr/bin/env python3
"""Upload one Spine set with the names and page text of Special:UploadSpine (contracts/upload.md).

upload_spine.py <folder> --game Crk --set default --character "Pure Vanilla Cookie" [--license NAME] [--apply]

Dry run by default; --apply writes. Equal SHA-1s are skipped. `--self-check` runs the offline check.
"""
import argparse
import hashlib
import json
import os
import re

MESSAGES = ('spineviewer-upload-basename', 'spineviewer-upload-pagetext',
            'spineviewer-upload-summary-new', 'spineviewer-upload-summary-update')


def fill(pattern, *args):
    return pattern.replace('$1', args[0]).replace('$2', args[1]).replace('$3', args[2] if len(args) > 2 else '')


def drop_suffix(character, suffix):
    return character[:-len(suffix)] if suffix and len(suffix) < len(character) and character.endswith(suffix) else character


def atlas_pages(text):
    """Page file names of an atlas: the first line of every block (the one after a blank line)."""
    pages, first = [], True
    for line in text.lstrip('﻿').splitlines():
        if not line.strip():
            first = True
        elif first:
            pages.append(line.strip())
            first = False
    return pages


def plan(files, pages, base):
    """files: {file name: path}. Returns [(wiki name, path)]; raises ValueError naming what is wrong."""
    skels = [n for n in files if n.lower().endswith(('.skel', '.json'))]
    atlases = [n for n in files if n.lower().endswith('.atlas')]
    if len(skels) != 1 or len(atlases) != 1:
        raise ValueError('need exactly one skeleton and one atlas, found %d and %d' % (len(skels), len(atlases)))
    out = [(base + os.path.splitext(skels[0])[1].lower(), files[skels[0]]), (base + '.atlas', files[atlases[0]])]
    pngs = {n.lower(): p for n, p in files.items() if n.lower().endswith('.png')}
    for k, page in enumerate(pages, 1):
        if page.lower() not in pngs:
            raise ValueError('texture %s named by the atlas is not in the folder' % page)
        out.append(('%s.png' % base if k == 1 else '%s %d.png' % (base, k), pngs.pop(page.lower())))
    if pngs:
        raise ValueError('texture not in the atlas: ' + ', '.join(pngs))
    return out


def sha1(path):
    with open(path, 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()


def decide(local_sha1, remote_sha1):
    """remote_sha1 is None when the file does not exist on the wiki."""
    if remote_sha1 is None:
        return 'uploaded'
    return 'skipped' if remote_sha1 == local_sha1 else 'updated'


def self_check():
    assert fill('$1 $2 $3 spine', 'Crk', 'Pure Vanilla', 'default') == 'Crk Pure Vanilla default spine'
    assert drop_suffix('Pure Vanilla Cookie', ' Cookie') == 'Pure Vanilla'
    assert drop_suffix('GingerBrave', ' Cookie') == 'GingerBrave'
    assert atlas_pages('﻿a.png\nsize:8,8\n\nb.png\nsize:4,4\n') == ['a.png', 'b.png']
    p = plan({'x.skel': '1', 'x.atlas': '2', 'A.png': '3', 'b.png': '4'}, ['a.png', 'b.png'], 'Crk P default spine')
    assert [n for n, _ in p] == ['Crk P default spine.skel', 'Crk P default spine.atlas',
                                 'Crk P default spine.png', 'Crk P default spine 2.png']
    for bad in ({'x.skel': '1'}, {'x.skel': '1', 'x.atlas': '2'}, {'x.skel': '1', 'x.atlas': '2', 'a.png': '3', 'c.png': '4'}):
        try:
            plan(bad, ['a.png'], 'B')
        except ValueError:
            continue
        raise AssertionError(bad)
    assert [decide('a', None), decide('a', 'a'), decide('a', 'b')] == ['uploaded', 'skipped', 'updated']
    print('ok')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folder', nargs='?')
    ap.add_argument('--game', help='game prefix without "_", e.g. Crk')
    ap.add_argument('--character')
    ap.add_argument('--set', default='default')
    ap.add_argument('--name', help='file-name part; default: character minus the game dropSuffix')
    ap.add_argument('--license', default='', help='license template name')
    ap.add_argument('--apply', action='store_true', help='write to the wiki (default: dry run)')
    ap.add_argument('--self-check', action='store_true')
    a = ap.parse_args()
    if a.self_check:
        return self_check()
    if not (a.folder and a.game and a.character):
        ap.error('folder, --game and --character are required')

    import pywikibot  # imported late so --self-check needs no wiki setup
    site = pywikibot.Site()
    site.login()  # Site() alone is anonymous; upload needs the bot account
    entry = json.loads(pywikibot.Page(site, 'MediaWiki:Spine-libraries.json').text).get(a.game + '_')
    if entry is None:
        ap.error('%s_ is not in MediaWiki:Spine-libraries.json' % a.game)
    msgs = {m['name']: m['*'] for m in site.simple_request(
        action='query', meta='allmessages', ammessages='|'.join(MESSAGES), amlang=site.lang).submit()['query']['allmessages']}
    name = a.name or drop_suffix(a.character, entry.get('dropSuffix', ''))
    base = fill(msgs['spineviewer-upload-basename'], a.game, name, a.set)
    files = {n: os.path.join(d, n) for d, _, ns in os.walk(a.folder) for n in ns}
    atlas = next((p for n, p in files.items() if n.lower().endswith('.atlas')), None)
    with open(atlas, encoding='utf-8') if atlas else open(os.devnull) as f:
        pages = atlas_pages(f.read())
    try:
        planned = plan(files, pages, base)
    except ValueError as e:
        raise SystemExit('refused: %s' % e)
    text = fill(msgs['spineviewer-upload-pagetext'], entry['game'], a.character,
                '{{Template:%s}}' % a.license if a.license else '')
    print('%-10s %s' % ('action', 'file') + ('' if a.apply else '   (dry run, nothing written)'))
    for wiki_name, path in planned:
        page = pywikibot.FilePage(site, 'File:' + wiki_name)
        remote = page.latest_file_info.sha1 if page.exists() else None
        action = decide(sha1(path), remote)
        if a.apply and action != 'skipped':
            comment = msgs['spineviewer-upload-summary-' + ('update' if remote else 'new')]
            # 'duplicate' still stops: the same bytes under another name need a human
            site.upload(page, source_filename=path, comment=comment, text=text,
                        ignore_warnings=True if remote else ['was-deleted', 'exists-normalized'])
        print('%-10s %s' % (action, wiki_name))


if __name__ == '__main__':
    main()
