"""Impérios Ocultos — servidor de salas para 2 jogadores.

Só usa a biblioteca padrão do Python (sem dependências). Serve os arquivos de ./public
e uma API JSON com long-polling. O servidor guarda o estado completo da partida e
manda a cada jogador só o que ele pode ver: as peças ocultas do rival nunca saem daqui.

Rodar localmente:  python3 server.py   (porta 8000, ou a variável PORT)
"""
import json
import mimetypes
import os
import random
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")
PORT = int(os.environ.get("PORT", "8000"))
POLL_SECONDS = 20          # quanto tempo um pedido de estado espera por novidade
OFFLINE_AFTER = 30         # segundos sem contato para considerar o jogador desconectado
ROOM_TTL = 3 * 3600        # salas paradas há mais tempo que isso são apagadas
TURN_SECONDS = 30          # tempo por jogada quando a sala usa relógio
GRACE_MOVE = 1.0           # folga para a animação de um lance simples
GRACE_DUEL = 5.0           # folga para a animação de um duelo
CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

# ---------------------------------------------------------------- regras (espelho do engine.js)
SIZE = 10
FLAG = 0
BOMB = 11
COUNTS = {10: 1, 9: 1, 8: 2, 7: 3, 6: 4, 5: 4, 4: 4, 3: 5, 2: 8, 1: 1, BOMB: 6, FLAG: 1}
DIRS = ((-1, 0), (1, 0), (0, -1), (0, 1))


def is_water(r, c):
    return r in (4, 5) and c in (2, 3, 6, 7)


def inside(r, c):
    return 0 <= r < SIZE and 0 <= c < SIZE


def home_rows(owner):
    return (6, 7, 8, 9) if owner == 0 else (0, 1, 2, 3)


def movable(t):
    return t not in (FLAG, BOMB)


def new_game():
    return {"board": [None] * (SIZE * SIZE), "turn": 0, "phase": "setup", "winner": None,
            "captured": [[], []], "hist": [[], []], "last": None, "next_id": 1, "ply": 0}


def piece_moves(g, idx):
    p = g["board"][idx]
    if not p or not movable(p["t"]):
        return []
    r, c = divmod(idx, SIZE)
    out = []
    for dr, dc in DIRS:
        nr, nc = r + dr, c + dc
        while inside(nr, nc) and not is_water(nr, nc):
            to = nr * SIZE + nc
            q = g["board"][to]
            if q:
                if q["o"] != p["o"]:
                    out.append(to)
                break
            out.append(to)
            if p["t"] != 2:
                break
            nr += dr
            nc += dc
    h = g["hist"][p["o"]]
    if len(h) == 3 and all(m["id"] == p["id"] for m in h):
        h0, h1, h2 = h
        if (h2["to"] == idx and h1["from"] == idx and h1["to"] == h2["from"]
                and h0["from"] == h2["from"] and h0["to"] == idx):
            out = [x for x in out if x != h2["from"]]
    return out


def has_moves(g, owner):
    return any(p and p["o"] == owner and piece_moves(g, i) for i, p in enumerate(g["board"]))


def duel(a, d):
    if d == FLAG:
        return "flag"
    if d == BOMB:
        return "win" if a == 3 else "lose"
    if a == 1 and d == 10:
        return "win"
    if a == d:
        return "tie"
    return "win" if a > d else "lose"


def apply_move(g, frm, to):
    a = g["board"][frm]
    d = g["board"][to]
    ev = {"from": frm, "to": to, "owner": a["o"],
          "attacker": {"o": a["o"], "t": a["t"], "known": a["revealed"]},
          "defender": {"o": d["o"], "t": d["t"], "known": d["revealed"]} if d else None,
          "result": "move"}
    h = g["hist"][a["o"]]
    h.append({"id": a["id"], "from": frm, "to": to})
    if len(h) > 3:
        h.pop(0)
    a["moved"] = True
    if abs(frm - to) not in (1, SIZE):
        a["revealed"] = True
    g["board"][frm] = None
    if not d:
        g["board"][to] = a
    else:
        a["revealed"] = True
        d["revealed"] = True
        res = duel(a["t"], d["t"])
        ev["result"] = res
        if res in ("win", "flag"):
            g["board"][to] = a
            g["captured"][d["o"]].append(d["t"])
        elif res == "lose":
            g["captured"][a["o"]].append(a["t"])
            if d["t"] == BOMB:  # o Paiol explode e sai do jogo junto
                g["board"][to] = None
                g["captured"][d["o"]].append(d["t"])
        else:
            g["board"][to] = None
            g["captured"][a["o"]].append(a["t"])
            g["captured"][d["o"]].append(d["t"])
        if res == "flag":
            g["phase"] = "over"
            g["winner"] = a["o"]
    g["last"] = {"from": frm, "to": to}
    if g["phase"] != "over":
        g["turn"] = 1 - g["turn"]
        if not has_moves(g, g["turn"]):
            g["phase"] = "over"
            g["winner"] = (1 - g["turn"]) if has_moves(g, 1 - g["turn"]) else None
            ev["noMoves"] = True
    return ev


def rehide(g, mode):
    """Opção 'Peças reveladas': volta a ocultar as peças depois do duelo ou de uma rodada."""
    g["ply"] += 1
    for p in g["board"]:
        if not p:
            continue
        if not p["revealed"]:
            p.pop("seen", None)
            continue
        p.setdefault("seen", g["ply"])
        if mode == "now" or (mode == "round" and g["ply"] - p["seen"] >= 2):
            p["revealed"] = False
            p.pop("seen", None)


# ---------------------------------------------------------------- salas
LOCK = threading.Condition()
ROOMS = {}


class ApiError(Exception):
    def __init__(self, msg, status=400):
        super().__init__(msg)
        self.msg = msg
        self.status = status


def new_code():
    while True:
        code = "".join(random.choice(CODE_CHARS) for _ in range(4))
        if code not in ROOMS:
            return code


def clean_name(name):
    name = str(name or "").strip()[:16]
    return name or "Jogador"


def make_player(name):
    return {"token": secrets.token_urlsafe(16), "name": clean_name(name), "seen": time.time(),
            "ready": False, "rematch": False, "left": False}


def touch(room):
    room["version"] += 1
    room["updated"] = time.time()
    LOCK.notify_all()


def find_seat(room, token):
    for s, p in enumerate(room["players"]):
        if p and p["token"] == token:
            if not p["left"]:
                return s
            if p.get("replaced"):
                raise ApiError("Você saiu e o rival seguiu a partida contra o bot.", 403)
    raise ApiError("Você não está nesta sala.", 403)


def get_room(code):
    room = ROOMS.get(str(code or "").strip().upper())
    if not room:
        raise ApiError("Sala não encontrada. Confira o código.", 404)
    return room


def tr(i, seat):
    """Índice no tabuleiro visto por cada jogador: o assento 1 vê o tabuleiro girado 180°."""
    return i if seat == 0 else SIZE * SIZE - 1 - i


def rel(o, seat):
    """Dono relativo: 0 = você, 1 = rival."""
    return o if seat == 0 else 1 - o


def is_online(p, now):
    return bool(p) and not p["left"] and now - p["seen"] < OFFLINE_AFTER


def start_clock(room, grace):
    g = room["game"]
    g["deadline"] = time.time() + TURN_SECONDS + grace if room["timer"] and g["phase"] == "play" else None


def view(room, seat):
    g = room["game"]
    me = room["players"][seat]
    foe = room["players"][1 - seat]
    now = time.time()
    board = [None] * (SIZE * SIZE)
    for j in range(SIZE * SIZE):
        p = g["board"][tr(j, seat)]
        if not p:
            continue
        mine = p["o"] == seat
        if g["phase"] == "setup" and not mine and not (foe and foe["ready"]):
            continue
        show = mine or p["revealed"] or g["phase"] == "over"
        board[j] = {"o": rel(p["o"], seat), "t": p["t"] if show else None,
                    "revealed": p["revealed"], "moved": p["moved"], "id": p["id"]}
    ev = None
    if room["ev"]:
        e = room["ev"]
        att = dict(e["attacker"], o=rel(e["attacker"]["o"], seat))
        if not e["defender"] and e["owner"] != seat:
            mover = g["board"][e["to"]]
            if not (mover and mover["revealed"]):
                att["t"] = None
        ev = {"seq": room["ev_seq"], "from": tr(e["from"], seat), "to": tr(e["to"], seat),
              "owner": rel(e["owner"], seat), "attacker": att, "result": e["result"],
              "defender": dict(e["defender"], o=rel(e["defender"]["o"], seat)) if e["defender"] else None,
              "noMoves": e.get("noMoves", False)}
    last = g["last"]
    clock = None
    paused = False
    if room["timer"] and g["phase"] == "play" and g.get("deadline"):
        paused = not all(is_online(p, now) for p in room["players"])
        clock = TURN_SECONDS if paused else max(0.0, min(TURN_SECONDS, g["deadline"] - now))
    return {
        "room": room["code"], "seat": seat, "version": room["version"], "rehide": room["rehide"],
        "phase": g["phase"],
        "turn": rel(g["turn"], seat),
        "winner": None if g["winner"] is None else rel(g["winner"], seat),
        "first": None if room["first"] is None else rel(room["first"], seat),
        "board": board,
        "captured": [g["captured"][seat], g["captured"][1 - seat]],
        "hist": [[{"id": m["id"], "from": tr(m["from"], seat), "to": tr(m["to"], seat)} for m in g["hist"][seat]], []],
        "last": {"from": tr(last["from"], seat), "to": tr(last["to"], seat)} if last else None,
        "ev": ev,
        "timer": room["timer"], "clock": clock, "paused": paused,
        "timeouts": room["timeouts"],
        "timeoutBy": None if room["timeout_by"] is None else rel(room["timeout_by"], seat),
        "me": {"name": me["name"], "ready": me["ready"], "rematch": me["rematch"]},
        "foe": None if not foe else {
            "name": foe["name"], "ready": foe["ready"], "rematch": foe["rematch"], "left": foe["left"],
            "online": is_online(foe, now)},
    }


def reset_match(room):
    room["game"] = new_game()
    room["ev"] = None
    room["first"] = None
    room["timeout_by"] = None
    for p in room["players"]:
        if p:
            p["ready"] = False
            p["rematch"] = False


# ---------------------------------------------------------------- ações da API
def api_create(data):
    rehide_mode = data.get("rehide") if data.get("rehide") in ("off", "now", "round") else "off"
    timer = TURN_SECONDS if str(data.get("timer")) == str(TURN_SECONDS) else 0
    code = new_code()
    player = make_player(data.get("name"))
    room = {"code": code, "players": [player, None], "version": 1, "updated": time.time(),
            "rehide": rehide_mode, "timer": timer, "timeouts": 0, "timeout_by": None, "ev": None, "ev_seq": 0, "first": None, "game": new_game()}
    ROOMS[code] = room
    return {"room": code, "token": player["token"], "view": view(room, 0)}


def api_join(data):
    room = get_room(data.get("room"))
    if room["players"][1] and not room["players"][1]["left"]:
        raise ApiError("Essa sala já tem dois jogadores.", 409)
    player = make_player(data.get("name"))
    room["players"][1] = player
    reset_match(room)
    touch(room)
    return {"room": room["code"], "token": player["token"], "view": view(room, 1)}


def api_ready(data, room, seat):
    g = room["game"]
    if g["phase"] != "setup":
        raise ApiError("A partida já começou.")
    if not room["players"][1 - seat]:
        raise ApiError("Espere o adversário entrar na sala.")
    layout = data.get("layout")
    if not isinstance(layout, list) or len(layout) != 40:
        raise ApiError("O exército precisa ter as 40 peças.")
    counts = dict(COUNTS)
    cells = set()
    for item in layout:
        try:
            j, t = int(item[0]), int(item[1])
        except (TypeError, ValueError, IndexError):
            raise ApiError("Montagem inválida.")
        if t not in counts or counts[t] == 0 or not (0 <= j < 100) or j // SIZE not in home_rows(0) or j in cells:
            raise ApiError("Montagem inválida.")
        counts[t] -= 1
        cells.add(j)
    for i in range(SIZE * SIZE):
        p = g["board"][i]
        if p and p["o"] == seat:
            g["board"][i] = None
    for j, t in layout:
        g["board"][tr(int(j), seat)] = {"o": seat, "t": int(t), "revealed": False, "moved": False, "id": g["next_id"]}
        g["next_id"] += 1
    room["players"][seat]["ready"] = True
    if all(p and p["ready"] for p in room["players"]):
        g["phase"] = "play"
        room["first"] = random.randint(0, 1)
        g["turn"] = room["first"]
        start_clock(room, GRACE_MOVE * 2)
    touch(room)


def api_move(data, room, seat):
    g = room["game"]
    if g["phase"] != "play":
        raise ApiError("A partida não está em andamento.")
    if g["turn"] != seat:
        raise ApiError("Não é a sua vez.")
    try:
        frm, to = tr(int(data["from"]), seat), tr(int(data["to"]), seat)
    except (KeyError, TypeError, ValueError):
        raise ApiError("Lance inválido.")
    if not (0 <= frm < 100) or not g["board"][frm] or g["board"][frm]["o"] != seat or to not in piece_moves(g, frm):
        raise ApiError("Lance inválido.")
    room["ev"] = apply_move(g, frm, to)
    room["ev_seq"] += 1
    if g["phase"] == "play":
        rehide(g, room["rehide"])
    start_clock(room, GRACE_DUEL if room["ev"]["defender"] else GRACE_MOVE)
    touch(room)


def api_rematch(data, room, seat):
    if room["game"]["phase"] != "over":
        raise ApiError("A partida ainda não acabou.")
    room["players"][seat]["rematch"] = True
    if all(p and p["rematch"] for p in room["players"]):
        reset_match(room)
    touch(room)


def api_leave(data, room, seat):
    room["players"][seat]["left"] = True
    touch(room)


def api_away(data, room, seat):
    """A aba foi fechada (ou recarregada): avisa o rival na hora, sem esperar o tempo de desconexão."""
    room["players"][seat]["seen"] = time.time() - OFFLINE_AFTER
    touch(room)


def api_takeover(data, room, seat):
    """O rival saiu: este jogador segue a partida contra o bot no próprio navegador.
    Só aqui o tabuleiro inteiro é enviado; a sala é encerrada para os dois."""
    g = room["game"]
    foe = room["players"][1 - seat]
    if g["phase"] != "play":
        raise ApiError("A partida não está em andamento.")
    if is_online(foe, time.time()):
        raise ApiError("O rival voltou para a partida.", 409)
    board = [None] * (SIZE * SIZE)
    for j in range(SIZE * SIZE):
        p = g["board"][tr(j, seat)]
        if p:
            board[j] = {"o": rel(p["o"], seat), "t": p["t"], "revealed": p["revealed"], "moved": p["moved"], "id": p["id"]}
    hist = [[{"id": m["id"], "from": tr(m["from"], seat), "to": tr(m["to"], seat)} for m in g["hist"][o]] for o in (seat, 1 - seat)]
    last = g["last"]
    game = {"board": board, "turn": rel(g["turn"], seat), "phase": "play", "winner": None,
            "captured": [g["captured"][seat], g["captured"][1 - seat]], "hist": hist,
            "last": {"from": tr(last["from"], seat), "to": tr(last["to"], seat)} if last else None}
    if foe:
        foe["left"] = True
        foe["replaced"] = True
    room["players"][seat]["left"] = True
    g["deadline"] = None
    touch(room)
    return game


ROOM_ACTIONS = {"ready": api_ready, "move": api_move, "rematch": api_rematch, "leave": api_leave,
                "away": api_away, "takeover": api_takeover}


def cleanup_loop():
    while True:
        time.sleep(300)
        with LOCK:
            now = time.time()
            for code in [c for c, r in ROOMS.items() if now - r["updated"] > ROOM_TTL]:
                del ROOMS[code]


# ---------------------------------------------------------------- HTTP
class Handler(BaseHTTPRequestHandler):
    server_version = "ImperiosOcultos/1.0"

    def log_message(self, fmt, *args):  # registros curtos
        if "/api/state" not in (str(args[0]) if args else ""):
            super().log_message(fmt, *args)

    def send_json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/healthz":
            return self.send_json({"ok": True})
        if url.path == "/api/state":
            return self.state(parse_qs(url.query))
        return self.static(url.path)

    def do_POST(self):
        url = urlparse(self.path)
        try:
            length = min(int(self.headers.get("Content-Length") or 0), 20000)
            data = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(data, dict):
                raise ValueError
        except ValueError:
            return self.send_json({"error": "Pedido inválido."}, 400)
        action = url.path.rsplit("/", 1)[-1]
        try:
            with LOCK:
                if url.path == "/api/create":
                    return self.send_json(api_create(data))
                if url.path == "/api/join":
                    return self.send_json(api_join(data))
                if url.path.startswith("/api/") and action in ROOM_ACTIONS:
                    room = get_room(data.get("room"))
                    seat = find_seat(room, data.get("token"))
                    room["players"][seat]["seen"] = time.time()
                    out = ROOM_ACTIONS[action](data, room, seat)
                    if action == "takeover":
                        return self.send_json({"game": out})
                    return self.send_json({"view": view(room, seat)})
            return self.send_json({"error": "Não encontrado."}, 404)
        except ApiError as e:
            return self.send_json({"error": e.msg}, e.status)

    def state(self, q):
        code = (q.get("room") or [""])[0]
        token = (q.get("token") or [""])[0]
        try:
            since = int((q.get("v") or ["0"])[0])
        except ValueError:
            since = 0
        deadline = time.time() + POLL_SECONDS
        try:
            with LOCK:
                room = get_room(code)
                seat = find_seat(room, token)
                player = room["players"][seat]
                was_offline = time.time() - player["seen"] >= OFFLINE_AFTER
                player["seen"] = time.time()
                if was_offline:
                    touch(room)  # avisa o rival que você voltou
                while room["version"] == since and time.time() < deadline and ROOMS.get(code.upper()) is room:
                    LOCK.wait(timeout=max(0.1, deadline - time.time()))
                    player["seen"] = time.time()
                return self.send_json({"view": view(room, seat)})
        except ApiError as e:
            return self.send_json({"error": e.msg}, e.status)

    def static(self, path):
        if path in ("", "/"):
            path = "/index.html"
        full = os.path.normpath(os.path.join(ROOT, path.lstrip("/")))
        if not full.startswith(ROOT + os.sep) or not os.path.isfile(full):
            self.send_response(404)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write("Não encontrado".encode("utf-8"))
            return
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        with open(full, "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def pass_turn(room):
    """Tempo esgotado: a vez passa para o rival sem lance."""
    g = room["game"]
    loser = g["turn"]
    g["turn"] = 1 - loser
    room["timeouts"] += 1
    room["timeout_by"] = loser
    if not has_moves(g, g["turn"]):
        g["phase"] = "over"
        g["winner"] = loser if has_moves(g, loser) else None
    else:
        rehide(g, room["rehide"])
    start_clock(room, GRACE_MOVE)
    touch(room)


def clock_loop():
    while True:
        time.sleep(0.25)
        with LOCK:
            now = time.time()
            for room in ROOMS.values():
                g = room["game"]
                if not room["timer"] or g["phase"] != "play" or not g.get("deadline"):
                    continue
                if not all(is_online(p, now) for p in room["players"]):
                    g["deadline"] = now + TURN_SECONDS  # pausado enquanto alguém está fora
                elif now >= g["deadline"]:
                    pass_turn(room)


def watch_presence():
    """Acorda as esperas de tempos em tempos para avisar quem ficou desconectado."""
    while True:
        time.sleep(10)
        with LOCK:
            now = time.time()
            for room in ROOMS.values():
                for p in room["players"]:
                    if p and not p["left"] and OFFLINE_AFTER <= now - p["seen"] < OFFLINE_AFTER + 10:
                        touch(room)
                        break


if __name__ == "__main__":
    mimetypes.add_type("application/javascript", ".js")
    threading.Thread(target=cleanup_loop, daemon=True).start()
    threading.Thread(target=watch_presence, daemon=True).start()
    threading.Thread(target=clock_loop, daemon=True).start()
    httpd = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    httpd.daemon_threads = True
    print("Impérios Ocultos rodando em http://localhost:%d" % PORT, flush=True)
    httpd.serve_forever()
