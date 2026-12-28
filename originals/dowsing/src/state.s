; ---------------------------------------------------------------- 下画面とのやりとり（$0700〜$07FF）
.segment "STATE"
st_sig: .res 4          ; 00 'HDS2'
st_scene: .res 1        ; 04
st_layer: .res 1        ; 05
st_px: .res 2           ; 06
st_py: .res 2           ; 08
st_hp: .res 1           ; 0A
st_hpmax: .res 1        ; 0B
st_bat: .res 1          ; 0C
st_anim: .res 1         ; 0D
st_liq: .res 1          ; 0E
st_liqt: .res 1         ; 0F
st_liqk: .res 1         ; 10
st_got: .res 1          ; 11 この層の宝（6 ビット）
st_relic: .res 1        ; 12 ともしび（6 ビット）
st_total: .res 1        ; 13
st_last: .res 1         ; 14
st_fst: .res 1          ; 15 鑑定の段階 0 なし 1 発見 2 鑑定中 3 おわり
st_val: .res 2          ; 16
o_cmd: .res 1           ; 18
o_a0: .res 1
o_a1: .res 1
o_a2: .res 1
o_seq: .res 1           ; 1C
st_ack: .res 1          ; 1D
st_res: .res 1          ; 1E
st_valve: .res 1        ; 1F
dark: .res 1            ; 20
st_heat: .res 1         ; 21
st_air: .res 1          ; 22
mo_x: .res 1            ; 23
mo_y: .res 1            ; 24
mo_s: .res 1            ; 25
mo_q: .res 1            ; 26
st_ping: .res 1         ; 27
st_pcx: .res 1          ; 28
st_pcy: .res 1          ; 29
st_sid: .res 2          ; 2A
st_lang: .res 1         ; 2C
st_frame: .res 1        ; 2D
st_flags: .res 1        ; 2E 言葉：bit0 本人が選んだ（か記録にあった） bit1 端末の設定に合わせた
st_msg: .res 1          ; 2F
cat: .res 36            ; 30
evh: .res 1             ; 54
evx: .res 4             ; 55
evy: .res 4
evc: .res 4             ; 5D
st_seal: .res 1         ; 61
st_goal: .res 1         ; 62 とびらの状態
st_star: .res 6         ; 63
st_rsv: .res 22
mapidx: .res 1          ; 7F
mapwin: .res 128        ; 80
.assert o_cmd=$0718,error
.assert cat=$0730,error
.assert mapwin=$0780,error
