"""ご近所冒険隊の，幼稚園の門の前（はじめて自由に歩ける所）の状態を作る（下画面の確認用）： python3 games/gokinjo/states.py  → .cache/gokinjo/gate.st"""
import os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_town as c
c.story(); pickle.dump(c.n.save_state(), open(os.path.join(c.ROOT, ".cache", "gokinjo", "gate.st"), "wb")); print("位置", c.w(0x16957), c.w(0x16959))
