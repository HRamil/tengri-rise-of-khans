#!/usr/bin/env python3
"""
Turn on PCK/script encryption for one export preset, and point it at a custom template.

Godot encrypts the packed scripts only when (a) the export template was compiled with the
same SCRIPT_AES256_ENCRYPTION_KEY, (b) the preset enables encryption with an include filter,
and (c) GODOT_SCRIPT_ENCRYPTION_KEY is set at export time. This script does (b) and wires the
custom template, in CI only — the committed export_presets.cfg stays untouched so the normal
(official-template) builds keep working.

Usage: python3 scripts/ci/godot-encrypt-preset.py <preset-name> <custom-release-template-path> [include_filter]
Example: python3 scripts/ci/godot-encrypt-preset.py Windows /abs/godot.windows.template_release.x86_64.exe "*.gd"
"""
import sys

CFG = 'godot/export_presets.cfg'
name = sys.argv[1]
template = sys.argv[2]
include = sys.argv[3] if len(sys.argv) > 3 else '*.gd'

lines = open(CFG, encoding='utf-8').read().split('\n')

# Split into (header, body-lines) sections keyed by the [section] header.
sections: list[list[str]] = []
cur: list[str] = []
for ln in lines:
    if ln.startswith('[') and ln.rstrip().endswith(']'):
        if cur:
            sections.append(cur)
        cur = [ln]
    else:
        cur.append(ln)
if cur:
    sections.append(cur)


def header(sec):
    return sec[0].strip()


def find_preset_index(nm):
    """Return the [preset.N] section index whose name="nm"."""
    for i, sec in enumerate(sections):
        h = header(sec)
        if h.startswith('[preset.') and not h.endswith('.options]'):
            for ln in sec:
                if ln.strip() == f'name="{nm}"':
                    return i
    return None


def set_key(sec: list[str], key: str, value: str):
    """Set key=value in this section, replacing an existing line or inserting before the trailing blank."""
    for j, ln in enumerate(sec):
        if ln.split('=', 1)[0].strip() == key:
            sec[j] = f'{key}={value}'
            return
    # insert after the last non-empty line of the section
    insert_at = len(sec)
    while insert_at > 1 and sec[insert_at - 1].strip() == '':
        insert_at -= 1
    sec.insert(insert_at, f'{key}={value}')


pi = find_preset_index(name)
if pi is None:
    print(f'ERROR: preset "{name}" not found in {CFG}', file=sys.stderr)
    sys.exit(1)

# encryption flags live in the [preset.N] block
set_key(sections[pi], 'encrypt_pck', 'true')
set_key(sections[pi], 'encrypt_directory', 'true')
set_key(sections[pi], 'encryption_include_filters', f'"{include}"')
set_key(sections[pi], 'encryption_exclude_filters', '""')

# the custom template path lives in the matching [preset.N.options] block
opt_header = header(sections[pi]).rstrip(']') + '.options]'
oi = next((i for i, sec in enumerate(sections) if header(sec) == opt_header), None)
if oi is None:
    print(f'ERROR: options block {opt_header} not found', file=sys.stderr)
    sys.exit(1)
set_key(sections[oi], 'custom_template/release', f'"{template}"')

open(CFG, 'w', encoding='utf-8').write('\n'.join('\n'.join(sec) for sec in sections))
print(f'encryption enabled for preset "{name}" (filter {include}), custom template -> {template}')
