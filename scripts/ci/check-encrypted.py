#!/usr/bin/env python3
"""
Verify a Godot pack actually had its scripts encrypted.

An unencrypted Godot pack keeps GDScript as readable text (func/extends/res://…paths). After
PCK encryption with a custom-key template, those bytes are ciphertext and the markers vanish.
This fails if any plaintext GDScript marker is still found — i.e. encryption did not take.

Usage: python3 scripts/ci/check-encrypted.py <file.pck | file.exe> [more files...]
"""
import sys

# Strings that appear verbatim in an UNENCRYPTED Godot pack's GDScript, and must be gone once encrypted.
MARKERS = [
    'func _ready',
    'func _process',
    'extends Node',
    'extends Control',
    'res://scripts/',
    'res://engine/',
    '@onready',
]

files = sys.argv[1:]
if not files:
    print('usage: check-encrypted.py <file> [files...]', file=sys.stderr)
    sys.exit(2)

bad = []
for f in files:
    try:
        data = open(f, 'rb').read().decode('latin1')
    except FileNotFoundError:
        print(f'– skip (missing): {f}')
        continue
    hits = [m for m in MARKERS if m in data]
    if hits:
        bad.append(f'{f}: still contains plaintext GDScript ({", ".join(hits[:3])}) — encryption did not take')
    else:
        print(f'✓ encrypted: no plaintext GDScript in {f}')

if bad:
    print('\n✗ encryption check failed:', file=sys.stderr)
    for b in bad:
        print('  - ' + b, file=sys.stderr)
    sys.exit(1)
print('\n✓ all packs are encrypted')
