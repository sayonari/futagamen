"""拡張表示の実メモリ試験と撮影．プロジェクトルートから実行．"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"kage"))
from ext_testlib import run
if __name__ == "__main__": run("jajamarudai")
