class_name JS
extends RefCounted
## JavaScript number behaviour the engine relies on, so GDScript gives bit-for-bit the same games as
## the TypeScript engine (src/game). Checked by tests/conformance.gd against fixtures made by TS.

const U32 := 0x100000000


## ToInt32 of a whole number (JS bit operators work on 32-bit signed ints)
static func i32(v: int) -> int:
	v = v & 0xffffffff
	return v - U32 if v >= 0x80000000 else v


## ToUint32 (x >>> 0)
static func u32(v: int) -> int:
	return v & 0xffffffff


## x >>> n
static func ushr(v: int, n: int) -> int:
	return (v & 0xffffffff) >> n


## Math.imul: 32-bit multiply without 64-bit overflow
static func imul(a: int, b: int) -> int:
	a = a & 0xffffffff
	b = b & 0xffffffff
	var ah := a >> 16
	var al := a & 0xffff
	var bh := b >> 16
	var bl := b & 0xffff
	var lo := al * bl
	var mid := ((ah * bl + al * bh) & 0xffff) << 16
	return i32(lo + mid)


## JS truthiness: null, false, 0 and "" are false
static func truthy(v: Variant) -> bool:
	match typeof(v):
		TYPE_NIL:
			return false
		TYPE_BOOL:
			return v
		TYPE_INT, TYPE_FLOAT:
			return v != 0
		TYPE_STRING, TYPE_STRING_NAME:
			return v != ""
	return true


## Math.round: halves go up (towards +infinity), unlike GDScript round()
static func jround(x: float) -> int:
	return floori(x + 0.5)


## Stable merge sort with a JS-style comparator (negative = a first). Array.sort in JS is stable;
## sort_custom in Godot is not, and ties would order differently.
static func stable_sort(a: Array, cmp: Callable) -> Array:
	var n := a.size()
	if n < 2:
		return a
	var src := a.duplicate()
	var dst := []
	dst.resize(n)
	var width := 1
	while width < n:
		var i := 0
		while i < n:
			var mid := mini(i + width, n)
			var hi := mini(i + 2 * width, n)
			var l := i
			var r := mid
			var k := i
			while l < mid and r < hi:
				if cmp.call(src[r], src[l]) < 0:
					dst[k] = src[r]
					r += 1
				else:
					dst[k] = src[l]
					l += 1
				k += 1
			while l < mid:
				dst[k] = src[l]
				l += 1
				k += 1
			while r < hi:
				dst[k] = src[r]
				r += 1
				k += 1
			i += 2 * width
		var t := src
		src = dst
		dst = t
		width *= 2
	for j in n:
		a[j] = src[j]
	return a


## JSON numbers come in as floats: whole ones become ints (TS keeps them as integers too)
static func ints(v: Variant) -> Variant:
	match typeof(v):
		TYPE_FLOAT:
			var f: float = v
			if f == floorf(f) and absf(f) < 9.0e15:
				return int(f)
			return f
		TYPE_ARRAY:
			var a: Array = v
			for i in a.size():
				a[i] = ints(a[i])
			return a
		TYPE_DICTIONARY:
			var d: Dictionary = v
			for k in d.keys():
				d[k] = ints(d[k])
			return d
	return v


static func load_json(path: String) -> Variant:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		push_error("cannot open " + path)
		return null
	return ints(JSON.parse_string(f.get_as_text()))
