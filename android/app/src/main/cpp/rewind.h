// 巻き戻しのための，保存状態の控え．Android の部品を使わないので，PC だけで試験できる（tests/rewind/）．GPLv3
//   いちばん新しい状態だけをそのまま持ち，それより前は「1つ新しい状態との違い」だけを環状の置き場にためる．
//   古い物から捨てればよく，戻るときは違いを1つずつ当てていく．置き場は cap バイトを超えない（使った所しかメモリを取らない）
#pragma once
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <vector>

class Rewind {
public:
    ~Rewind() { free(arena); }
    // cap＝置き場の上限，most＝ためる数の上限．前の控えは捨てる
    void setup(size_t cap_, size_t most_) { release(); cap = cap_; most = most_; }
    void clear() { q.clear(); head = used_ = 0; has_ = false; }
    void release() { clear(); free(arena); arena = nullptr; std::vector<uint8_t>().swap(cur); std::vector<uint8_t>().swap(next); std::vector<uint8_t>().swap(enc); }
    // 次の状態を書く場所．n は状態の大きさ（前と違えば，前の控えは使えないので捨てる）
    uint8_t* slot(size_t n) { if (n != size_) { clear(); size_ = n; } size_t w = (n + 3) & ~size_t(3); if (next.size() != w) next.assign(w, 0); return next.data(); }
    // slot に書いた状態を加える．tag＝いっしょに覚えておく数（押していたボタン）
    void commit(uint32_t tag) {
        if (has_ && cur.size() == next.size()) {
            encode(); uint8_t* p = place(enc.size()); if (p) { memcpy(p, enc.data(), enc.size()); q.push_back({size_t(p - arena), enc.size(), tag_}); used_ += enc.size(); while (q.size() > most) drop(); } else clear();
        }
        cur.swap(next); tag_ = tag; has_ = true;
    }
    // 1つ前へ．もう無ければ false（いまの状態はそのまま）
    bool back() {
        if (q.empty()) return false;
        E e = q.back(); q.pop_back(); used_ -= e.len; head = e.off; const uint8_t* p = arena + e.off; const uint8_t* end = p + e.len; uint8_t* o = cur.data();
        while (p < end) { size_t skip = num(p), lit = num(p); o += skip * 4; for (size_t i = 0; i < lit; i++, o += 4, p += 4) { uint32_t a, b; memcpy(&a, o, 4); memcpy(&b, p, 4); a ^= b; memcpy(o, &a, 4); } }
        tag_ = e.tag; return true;
    }
    bool has() const { return has_; }
    const uint8_t* state() const { return cur.data(); }
    size_t size() const { return size_; }
    uint32_t tag() const { return tag_; }
    size_t count() const { return q.size(); }                              // 戻れる数
    size_t used() const { return used_; }                                  // 違いの合計
    size_t memory() const { return used_ + cur.capacity() + next.capacity() + enc.capacity(); }

private:
    struct E { size_t off, len; uint32_t tag; };
    std::vector<uint8_t> cur, next, enc; std::deque<E> q; uint8_t* arena = nullptr; size_t cap = 0, most = 0, head = 0, used_ = 0, size_ = 0; uint32_t tag_ = 0; bool has_ = false;

    void drop() { used_ -= q.front().len; q.pop_front(); }
    // 置き場の続きに len バイト空ける．かぶる古い物は捨てる
    uint8_t* place(size_t len) {
        if (len > cap / 2) return nullptr; if (!arena && !(arena = (uint8_t*)malloc(cap))) return nullptr; if (q.empty()) head = 0;
        if (head + len > cap) { while (!q.empty() && q.front().off >= head) drop(); head = 0; }
        while (!q.empty() && q.front().off >= head && q.front().off < head + len) drop();
        uint8_t* p = arena + head; head += len; return p;
    }
    static size_t num(const uint8_t*& p) { size_t v = 0; int s = 0; while (*p & 0x80) { v |= size_t(*p++ & 0x7F) << s; s += 7; } return v | size_t(*p++) << s; }
    static uint8_t* put(uint8_t* o, size_t v) { while (v > 0x7F) { *o++ = uint8_t(v) | 0x80; v >>= 7; } *o++ = uint8_t(v); return o; }
    // cur と next の違い（4 バイトずつの排他的論理和）を「同じ数，違う数，違い…」の並びにする
    void encode() {
        size_t n = cur.size() / 4, i = 0; enc.resize(n * 4 + n + 32); const uint8_t *a = cur.data(), *b = next.data(); uint8_t* o = enc.data();
        auto same = [&](size_t k) { return !memcmp(a + k * 4, b + k * 4, 4); };
        while (true) {
            size_t s = i; while (i + 16 <= n && !memcmp(a + i * 4, b + i * 4, 64)) i += 16; while (i < n && same(i)) i++;
            if (i >= n) break;
            size_t l = i; while (i < n && !same(i)) i++;
            o = put(put(o, l - s), i - l); for (size_t k = l; k < i; k++, o += 4) { uint32_t x, y; memcpy(&x, a + k * 4, 4); memcpy(&y, b + k * 4, 4); x ^= y; memcpy(o, &x, 4); }
        }
        if (o == enc.data()) o = put(put(o, 0), 0);                        // まったく同じでも，1つぶんとして数える
        enc.resize(size_t(o - enc.data()));
    }
};
