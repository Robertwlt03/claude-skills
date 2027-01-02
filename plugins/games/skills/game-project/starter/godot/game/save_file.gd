class_name SaveFile
extends RefCounted
## Progress with a version number. An unreadable file falls back to the copy before it, an old one
## is brought forward, and one from a newer version of the game is never overwritten.

const VERSION: int = 2

var wins: int = 0
var best_seconds: float = 0.0  # 0 means no win yet

var _path: String
var _is_newer: bool = false


func _init(path: String) -> void:
	_path = path
	var data: Dictionary = _read(_path)
	if data.is_empty():
		data = _read(_spare())
	var version: int = int(_number(data, "version"))
	_is_newer = version > VERSION
	if data.is_empty() or _is_newer:
		return
	if version == 1:
		data = _from_version_1(data)
	wins = int(_number(data, "wins"))
	best_seconds = _number(data, "best_seconds")


## False when nothing was stored: the disk refused, or the file belongs to a newer version.
func add_win(seconds: float) -> bool:
	wins += 1
	best_seconds = seconds if best_seconds == 0.0 else minf(best_seconds, seconds)
	return _write()


func _write() -> bool:
	if _is_newer:
		return false
	# A new file first, so that a crash in the middle never leaves only half a save.
	var fresh: String = _path + ".new"
	var file: FileAccess = FileAccess.open(fresh, FileAccess.WRITE)
	if file == null:
		return false
	var data: Dictionary = {"version": VERSION, "wins": wins, "best_seconds": best_seconds}
	var is_stored: bool = file.store_string(JSON.stringify(data))
	file.close()
	if not is_stored or _read(fresh).is_empty():
		return false
	if not _read(_path).is_empty() and DirAccess.rename_absolute(_path, _spare()) != OK:
		return false
	return DirAccess.rename_absolute(fresh, _path) == OK


func _spare() -> String:
	return _path + ".spare"


# Never change an upgrade that was released; add the next one below it.
static func _from_version_1(old: Dictionary) -> Dictionary:
	var best: float = _number(old, "best")
	return {"version": 2, "wins": 1 if best > 0.0 else 0, "best_seconds": best}


## Empty when the file is missing, damaged or has no version.
static func _read(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	# JSON.parse_string() would log an error for a damaged file; this way it is only an answer.
	var parser: JSON = JSON.new()
	if parser.parse(FileAccess.get_file_as_string(path)) != OK:
		return {}
	if not parser.data is Dictionary:
		return {}
	var data: Dictionary = parser.data
	return data if _number(data, "version") >= 1.0 else {}


## JSON knows only one kind of number. Anything else, or less than zero, counts as 0.
static func _number(data: Dictionary, key: String) -> float:
	var value: Variant = data.get(key)
	if not (value is float or value is int):
		return 0.0
	var number: float = value
	return maxf(number, 0.0)
