"""Живая проверка HTTPS-стека Mobie (ПР 4): Caddy + FastAPI + SQLite.

Запуск: python https_check.py
Скрипт использует только стандартную библиотеку, самоподписанный сертификат
localhost принимается осознанно — это локальная проверка.
"""

import json
import ssl
import sys
import time
import urllib.request

BASE = "https://localhost"


def client() -> urllib.request.OpenerDirector:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return urllib.request.build_opener(urllib.request.HTTPSHandler(context=ctx))


def call(opener, method, path, payload=None, token=None):
    url = BASE + path
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with opener.open(request, timeout=20) as response:
            body = response.read().decode("utf-8")
            return response.status, body, dict(response.headers)
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode("utf-8", "replace"), dict(error.headers)


def main() -> int:
    opener = client()
    results = []

    status, body, headers = call(opener, "GET", "/api/health")
    results.append(f"HEALTH https={status} body={body}")
    results.append(f"HSTS={headers.get('Strict-Transport-Security')}")

    status, body, _ = call(opener, "GET", "/")
    results.append(f"INDEX https={status} len={len(body)}")

    suffix = str(int(time.time()))
    username = "ht" + suffix
    status, body, _ = call(
        opener,
        "POST",
        "/api/register",
        {"username": username, "email": f"{username}@mail.ru", "password": "mobie12345"},
    )
    results.append(f"REGISTER https={status}")
    token = ""
    if status == 201:
        token = json.loads(body).get("token", "")
    results.append(f"TOKEN={bool(token)}")

    status, body, _ = call(
        opener, "POST", "/api/login", {"username": username, "password": "mobie12345"}
    )
    results.append(f"LOGIN https={status}")

    status, body, _ = call(
        opener, "POST", "/api/login", {"username": username, "password": "wrong"}
    )
    results.append(f"LOGIN_BAD https={status}")

    status, body, _ = call(opener, "GET", "/api/me", token=token)
    results.append(f"ME https={status} body={body}")
    results.append(f"ME_NOAUTH https={call(opener, 'GET', '/api/me')[0]}")

    results.append(f"ADD https={call(opener, 'POST', '/api/watchlist/dune2', token=token)[0]}")
    results.append(f"ADD2 https={call(opener, 'POST', '/api/watchlist/inception', token=token)[0]}")
    results.append(f"ADD_404 https={call(opener, 'POST', '/api/watchlist/ghost', token=token)[0]}")

    status, body, _ = call(opener, "GET", "/api/watchlist", token=token)
    results.append(f"WATCHLIST https={status} count={len(json.loads(body)) if status == 200 else '-'}")

    results.append(
        f"REMOVE https={call(opener, 'DELETE', '/api/watchlist/inception', token=token)[0]}"
    )
    status, body, _ = call(opener, "GET", "/api/watchlist", token=token)
    results.append(f"WATCHLIST_AFTER count={len(json.loads(body)) if status == 200 else '-'}")

    results.append(f"CLEAR https={call(opener, 'DELETE', '/api/watchlist', token=token)[0]}")
    status, body, _ = call(opener, "GET", "/api/watchlist", token=token)
    results.append(f"WATCHLIST_AFTER_CLEAR count={len(json.loads(body)) if status == 200 else '-'}")

    plain = urllib.request.build_opener(NoRedirect())
    try:
        with plain.open(urllib.request.Request("http://localhost/", method="GET"), timeout=20) as response:
            redirect = response.status
    except urllib.error.HTTPError as error:
        redirect = error.code
    results.append(f"HTTP_REDIRECT={redirect}")

    text = "\n".join(results)
    print(text)
    with open("https_suite.txt", "w", encoding="utf-8") as handle:
        handle.write(text + "\n")
    return 0


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


if __name__ == "__main__":
    sys.exit(main())
