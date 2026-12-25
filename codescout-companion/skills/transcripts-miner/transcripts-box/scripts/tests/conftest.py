"""Keep these tests out of a plain `pytest` of the repository. To run them, name this folder or the box."""
import sys
from pathlib import Path

sys.dont_write_bytecode = True
BOX = Path(__file__).resolve().parents[2]


def pytest_ignore_collect(collection_path, config):
    named = ((config.invocation_params.dir / str(arg).split("::")[0]).resolve() for arg in config.args)
    return None if any(path == BOX or BOX in path.parents for path in named) else True
