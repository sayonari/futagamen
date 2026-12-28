"""届かない分岐を長い分岐に直す（開発用）"""
import re,subprocess,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]
for _ in range(12):
    r=subprocess.run(['ca65','-g','-I','build','-I','src','--bin-include-dir','build','-o','build/game.o','src/main.s'],cwd=P,capture_output=True,text=True).stderr
    h=set(re.findall(r'(src/\w+\.s)\((\d+)\): Error: Range error',r))
    if not h:print(r[:3000]);break
    for f,n in h:
        q=P/f;L=q.read_text().split('\n');i=int(n)-1;o=L[i]
        L[i]=re.sub(r'\bb(eq|ne|mi|pl|cs|cc)\b',r'j\1',o,count=1)
        if L[i]==o:print('?',f,n,o)
        q.write_text('\n'.join(L))
