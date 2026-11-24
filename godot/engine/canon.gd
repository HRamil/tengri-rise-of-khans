class_name Canon
extends RefCounted
## Canonical JSON (same as canon() in scripts/conformance.ts): keys sorted, null left out,
## whole numbers without a fraction, other numbers with 6 decimals. Used to compare states.


static func text(v: Variant) -> String:
	match typeof(v):
		TYPE_NIL:
			return "null"
		TYPE_BOOL:
			return "true" if v else "false"
		TYPE_INT:
			return str(v)
		TYPE_FLOAT:
			var f: float = v
			if f == floorf(f) and absf(f) < 9.0e15:
				return str(int(f))
			return "%.6f" % f
		TYPE_STRING, TYPE_STRING_NAME:
			return JSON.stringify(String(v))
		TYPE_ARRAY:
			var parts := PackedStringArray()
			for x in v:
				parts.append(text(x))
			return "[" + ",".join(parts) + "]"
		TYPE_DICTIONARY:
			var d: Dictionary = v
			var keys: Array = []
			for k in d.keys():
				if d[k] != null:
					keys.append(String(k))
			keys.sort()
			var parts := PackedStringArray()
			for k in keys:
				parts.append(JSON.stringify(k) + ":" + text(d[k]))
			return "{" + ",".join(parts) + "}"
	return JSON.stringify(v)


static func hash16(v: Variant) -> String:
	return text(v).sha256_text().substr(0, 16)
