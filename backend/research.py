"""Live web research for a device's PUBG Mobile FPS support.

Uses DuckDuckGo's HTML endpoint (no API key). Parses result titles, snippets and
URLs, extracts FPS / refresh-rate / screen / gyro evidence, and estimates the
PUBG FPS tier with a confidence score. Never fabricates sources: if the network
or results are unavailable it returns an honest low-confidence estimate.
"""
from __future__ import annotations
import html as html_lib
import re
from urllib.parse import parse_qs, unquote, urlparse

FPS_VALUES = [20, 30, 40, 60, 90, 120]
DDG_URL = "https://html.duckduckgo.com/html/"
BING_URL = "https://www.bing.com/search"
BRAVE_URL = "https://search.brave.com/search"

def _clean(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html_lib.unescape(text)).strip()

def parse_ddg_html(page: str) -> list[dict]:
    """Parse DuckDuckGo HTML results into [{title, url, snippet}]."""
    results = []
    blocks = re.split(r'class="result[\s"]', page or "")
    for block in blocks[1:]:
        title_m = re.search(r'class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', block, re.S)
        snippet_m = re.search(r'class="result__snippet"[^>]*>(.*?)</a>', block, re.S)
        if not title_m:
            continue
        url = html_lib.unescape(title_m.group(1))
        if "uddg=" in url:
            qs = parse_qs(urlparse(url).query)
            if qs.get("uddg"):
                url = unquote(qs["uddg"][0])
        results.append({
            "title": _clean(title_m.group(2)),
            "url": url,
            "snippet": _clean(snippet_m.group(1)) if snippet_m else "",
        })
    return results[:8]

def extract_fps_mentions(text: str) -> list[int]:
    found = []
    for m in re.finditer(r"\b(20|30|40|60|90|120)\s*(?:fps|frames per second)\b", (text or "").lower()):
        found.append(int(m.group(1)))
    return found

def extract_refresh(text: str):
    vals = [int(m.group(1)) for m in re.finditer(r"\b(60|90|120|144|165)\s*hz\b", (text or "").lower())]
    return max(vals) if vals else None

def extract_screen(text: str):
    m = re.search(r"\b(\d{1,2}\.\d{1,2})\s*(?:inch|inches|\"|″)", text or "")
    return float(m.group(1)) if m else None

def analyze_sources(device_name: str, sources: list[dict]) -> dict:
    """Estimate PUBG FPS tier from parsed web sources."""
    fps_votes: dict[int, int] = {}
    refresh = None
    screen = None
    gyro_mentions = 0
    for src in sources:
        blob = f"{src.get('title','')} {src.get('snippet','')}"
        low = blob.lower()
        weight = 2 if "pubg" in low else 1
        for fps in extract_fps_mentions(blob):
            fps_votes[fps] = fps_votes.get(fps, 0) + weight
        r = extract_refresh(blob)
        if r and (refresh is None or r > refresh):
            refresh = r
        s = extract_screen(blob)
        if s and screen is None:
            screen = s
        if "gyroscope" in low or "gyro" in low:
            gyro_mentions += 1
    if fps_votes:
        # Highest FPS with meaningful support wins; ties break to higher FPS.
        best = max(fps_votes.items(), key=lambda kv: (kv[1], kv[0]))
        fps = best[0]
        total = sum(fps_votes.values())
        confidence = int(min(85, 45 + best[1] * 9 + min(len(sources), 6) * 3))
        evidence = f"Web sources mention {fps} FPS for PUBG Mobile on this device ({best[1]}/{total} weighted mentions)."
    else:
        fps = 60
        confidence = 32 if sources else 18
        evidence = ("No clear PUBG FPS mention found in web results; defaulting to a 60 FPS estimate. "
                    "Use the manual FPS override if you know your in-game FPS.")
    return {
        "device_name": device_name,
        "fps": fps,
        "confidence": confidence,
        "mode": "live-web" if sources else "offline-estimate",
        "refresh": refresh,
        "screen": screen,
        "gyro_mentioned": gyro_mentions > 0,
        "evidence": evidence,
        "sources": sources[:6],
    }

def parse_brave_html(page: str) -> list[dict]:
    """Parse Brave Search results into [{title, url, snippet}]."""
    results = []
    for m in re.finditer(r'class="title search-snippet-title[^"]*" title="([^"]+)"', page or ""):
        before = page[max(0, m.start() - 4000):m.start()]
        hrefs = re.findall(r'href="((?:https?://|/go/)[^"]+)"', before)
        after = page[m.end():m.end() + 3000]
        snippet_m = re.search(r'class="(?:generic|video)-snippet[^"]*"[^>]*>(.*?)</div>', after, re.S)
        if not hrefs:
            continue
        url = html_lib.unescape(hrefs[-1])
        if url.startswith("/"):
            url = "https://search.brave.com" + url
        results.append({"title": _clean(m.group(1)), "url": url,
                        "snippet": _clean(snippet_m.group(1)) if snippet_m else ""})
    # de-duplicate by url, keep first
    seen, out = set(), []
    for r in results:
        if r["url"] not in seen:
            seen.add(r["url"]); out.append(r)
    return out[:8]

def parse_bing_html(page: str) -> list[dict]:
    """Parse Bing search results into [{title, url, snippet}]."""
    results = []
    for block in re.split(r'class="b_algo"', page or "")[1:]:
        title_m = re.search(r'<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', block, re.S)
        snippet_m = re.search(r'<p[^>]*>(.*?)</p>', block, re.S)
        if not title_m:
            continue
        results.append({"title": _clean(title_m.group(2)),
                        "url": html_lib.unescape(title_m.group(1)),
                        "snippet": _clean(snippet_m.group(1)) if snippet_m else ""})
    return results[:8]

def _fetch_sync(query: str) -> list[dict]:
    # urllib respects system proxy settings (httpx chokes on some proxy envs).
    import urllib.parse
    import urllib.request
    headers = {"User-Agent": "Mozilla/5.0 (SensiForge research)"}
    def get(url, params):
        full = url + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(full, headers=headers)
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.read().decode("utf-8", "ignore")
    results = parse_brave_html(get(BRAVE_URL, {"q": query}))
    if not results:
        results = parse_ddg_html(get(DDG_URL, {"q": query}))
    if not results:  # search bot-check pages etc. — fall back to Bing
        results = parse_bing_html(get(BING_URL, {"q": query}))
    return results

async def fetch_search(query: str, client=None) -> list[dict]:
    if client is not None:  # injected test client with .get returning .text
        resp = await client.get(DDG_URL, params={"q": query})
        return parse_ddg_html(resp.text)
    import asyncio
    return await asyncio.to_thread(_fetch_sync, query)

async def research_device(device_name: str, client=None) -> dict:
    queries = [f"\"{device_name}\" PUBG Mobile FPS test",
               f"{device_name} specifications refresh rate gyroscope"]
    sources: list[dict] = []
    seen = set()
    errors = []
    for q in queries:
        try:
            for item in await fetch_search(q, client=client):
                if item["url"] not in seen:
                    seen.add(item["url"])
                    sources.append(item)
        except Exception as exc:  # network unavailable etc. — honest fallback
            errors.append(str(exc)[:120])
    result = analyze_sources(device_name, sources)
    if errors and not sources:
        result["evidence"] = ("Live web search unavailable right now; showing an offline estimate. "
                              "Use the manual FPS override to correct it.")
        result["mode"] = "offline-estimate"
    result["queries"] = queries
    return result
