"""Run ub-mode tools with the bundled, offline tree-sitter 0.10 parsers.

Only adapts parser loading; complexity, duplication and mutation analysis are
performed by the original tools without changes to their scoring rules.
"""
import importlib
import sys
import tree_sitter_language_pack as languages


def ensure_parsers(names):
    for name in names:
        languages.get_parser(name)


if not hasattr(languages, "download"):
    languages.download = ensure_parsers

tool = sys.argv.pop(1)
if tool not in {"crapper", "dryer", "mutator"}:
    raise SystemExit("Usa crapper, dryer o mutator.")
importlib.import_module(f"{tool}.cli").main()
