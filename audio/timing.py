"""Voice timing for music.py / sfx.py (reads the scene's timing.json, written by audio/voice.py).

    from timing import load
    T = load(__file__)                 # the scene folder of this script
    T.cuts[i], T.duration
    T.at('dropped the spoon')          # start of that phrase; T.at(..., 'end') for its end
    T.warp(t)                          # a time on the old cut (warp.json) -> the voice cut
"""
import json, os, re

NUM = {w: i for i, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split())}
NUM.update({w: 20 + 10 * i for i, w in enumerate('twenty thirty forty fifty sixty seventy eighty ninety'.split())}, hundred=100, thousand=1000)


def digits(ws):
    """a run of number words as the digits a transcript may hold: two thousand -> 2000, eighteen sixty -> 1860"""
    total = cur = 0; parts = []
    for i, w in enumerate(ws):
        n = NUM[w]
        if n == 1000: total += (cur or 1) * 1000; cur = 0
        elif n == 100: cur = (cur or 1) * 100
        else: cur += n
        if i and n < 10 and 20 <= NUM[ws[i - 1]] < 100: parts[-1] += n
        else: parts.append(n)
    return {str(total + cur), ''.join(map(str, parts))}


norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())


class Timing:
    def __init__(self, d):
        self.dir = d
        t = json.load(open(os.path.join(d, 'timing.json'), encoding='utf-8'))
        self.__dict__.update(t)
        w = os.path.join(d, 'warp.json')
        self._w = json.load(open(w)) if os.path.exists(w) else None

    def at(self, phrase, edge='start', after=0.0):
        q = [norm(x) for x in phrase.split() if norm(x)]; W = [norm(w[0]) for w in self.words]
        for i in range(len(W)):                        # first the exact number, so "two hundred" never lands on a "17"
            if self.words[i][1] < after: continue
            k, j = 0, i
            while k < len(q) and j < len(W):
                if W[j] == q[k]: k += 1; j += 1; continue
                m = k
                while m < len(q) and q[m] in NUM: m += 1
                d = re.match(r'\d+', W[j])
                if m > k and d and d.group() in digits(q[k:m]): k = m; j += 1; continue
                break
            if k == len(q): return self.words[j - 1][2] if edge == 'end' else self.words[i][1]
        for i in range(len(W)):
            if self.words[i][1] < after: continue
            k, j = 0, i
            while k < len(q) and j < len(W):
                if W[j] == q[k] or (q[k] in NUM and W[j][:1].isdigit()): k += 1; j += 1; continue
                if q[k] in NUM and k and q[k - 1] in NUM: k += 1; continue
                break
            while k < len(q) and k and q[k] in NUM: k += 1
            if k == len(q): return self.words[j - 1][2] if edge == 'end' else self.words[i][1]
        raise KeyError(f'timing: phrase not found: "{phrase}"')

    def warp(self, t):
        if not self._w: return t
        o, n = self._w['old'], self._w['new']
        for i in range(len(o) - 1):
            if t <= o[i + 1] or i == len(o) - 2: return n[i] + (t - o[i]) / (o[i + 1] - o[i]) * (n[i + 1] - n[i])


def load(script_file):
    return Timing(os.path.dirname(os.path.abspath(script_file)))
