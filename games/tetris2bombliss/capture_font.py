"""名前登録画面を .cache/tetris2bombliss/font_src.npy に撮る（build.py の GRAB を子プロセスでなく1つの手順として動かす）"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [H, os.path.join(R, "tools")]
import build
sys.argv = ["-c", os.path.join(R, "tools"), os.path.join(R, ".cache", "tetris2bombliss", "font_src.npy")]; exec(build.GRAB)
