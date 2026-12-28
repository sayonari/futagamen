"""解析用：タイトル（起動から約 1650 コマ後）→ モード選択 → 競技選択 → みのむし の開始まで進め，状態を残す"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at(); fr=[]
n.run(1700); save(n,"title")
n.press("start",5,90); fr.append(n.frame.copy()); save(n,"menu")
n.press("start",5,60); fr.append(n.frame.copy()); save(n,"gsel")
n.press("start",5,60); fr.append(n.frame.copy())
for k in range(15): n.run(40); fr.append(n.frame.copy())
save(n,"mino_wait")
sheet(fr,"mino.png",6)
