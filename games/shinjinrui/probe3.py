import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import find_stage as F
fr=[]
for a,v in ((0xBB,3),(0xBC,4)):
    F.after(a,v); fr.append(F.n.frame.copy()); F.n.run(200); fr.append(F.n.frame.copy()); print("%02X"%a, F.n.ram[0xBB], F.n.ram[0xBC])
sheet(fr,"stage.png",4)
