"""Поиск по виду места. Имена, адреса и уточнённые запросы остаются у LocalSearch."""

from __future__ import annotations

import asyncio
import math
import os
import re
import time
from dataclasses import dataclass

import aiohttp

from .geocode import APP_USER_AGENT, GeocodeError, GeocodeResult, SearchOptions
from .localsearch import (
    LocalSearch, LocalSearchError, LocationRequiredError, _nearby_results,
    _position, _viewbox, haversine_meters,
)
from .router import RouteError

RADII = (300, 800, 2000, 5000, 20000)
MAX_WALKING_CANDIDATES = 10


@dataclass(frozen=True)
class Category:
    name: str
    key: str
    values: tuple[str, ...]
    aliases: tuple[str, ...]


CATEGORIES = (
    Category("Торговый центр", "shop", ("mall",), (
        "тц", "трц", "трк", "молл", "торговый комплекс", "торговый центр",
        "торгово развлекательный центр", "торговые центры", "торгового центра",
    )),
    Category("Продуктовый магазин", "shop", ("supermarket", "convenience"), (
        "супермаркет", "продукты", "магазин продуктов", "продуктовый", "за продуктами",
    )),
    Category("Аптека", "amenity", ("pharmacy",), ("аптеку", "аптеки")),
    Category("Кофейня", "amenity", ("cafe",), (
        "кафе", "кофе", "кофейню", "попить кофе", "выпить кофе", "где попить кофе",
    )),
    Category("Ресторан", "amenity", ("restaurant", "fast_food"), (
        "поесть", "перекусить", "где поесть", "где перекусить", "место где поесть",
    )),
    Category("Банкомат", "amenity", ("atm",), ("банкоматы", "снять наличные")),
    Category("Туалет", "amenity", ("toilets",), ("общественный туалет", "туалеты")),
    Category("Остановка", "highway", ("bus_stop",), (
        "остановку", "автобусная остановка", "автобусную остановку", "остановка автобуса",
        "остановка общественного транспорта",
    )),
)


def category_for(query: str) -> Category | None:
    text = " ".join(query.casefold().replace("ё", "е").replace("-", " ").strip(" .?!").split())
    text = re.sub(r"^(?:отведи |проведи |проложи маршрут )(?:меня )?", "", text)
    text = re.sub(r"^(?:в |к |на |до )?(?:ближайш(?:ий|ая|ую|его|ему|ие) |близкая )?", "", text)
    text = re.sub(r" (?:рядом(?: со мной)?|поблизости|неподалеку)$", "", text)
    return next((c for c in CATEGORIES if text == c.name.casefold() or text in c.aliases), None)


def overpass_query(category: Category, origin: dict, maximum: float) -> str:
    # Расширяем круг на стороне Overpass, без серии HTTP-запросов.
    values = "|".join(category.values)
    selector = f'nwr["{category.key}"~"^({values})$"]'
    statements = ["[out:json][timeout:5];"]
    for index, radius in enumerate(RADII):
        search = f"{selector}(around:{min(radius, maximum)},{origin['lat']},{origin['lon']});"
        if index:
            search = "if(count(nodes)+count(ways)+count(relations)<2){" + search + "};"
        statements.append(search)
        if radius >= maximum:
            break
    return "".join(statements) + "out center;"


def parse_places(data: dict, category: Category) -> list[GeocodeResult]:
    if not isinstance(data, dict) or data.get("remark") or not isinstance(data.get("elements"), list):
        raise LocalSearchError("Неполный ответ Overpass")
    results = []
    for item in data["elements"]:
        if not isinstance(item, dict):
            continue
        tags = item.get("tags")
        point = item.get("center", item)
        if not isinstance(tags, dict) or not isinstance(point, dict):
            continue
        kind = tags.get(category.key)
        if kind not in category.values or tags.get("access") in ("private", "no"):
            continue
        try:
            lat, lon = float(point["lat"]), float(point["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        name = tags.get("name:ru") or tags.get("name") or tags.get("brand") or tags.get("operator")
        address = [tags.get("addr:street"), tags.get("addr:housenumber")]
        label = ", ".join(filter(None, [name or category.name, *address]))
        results.append(GeocodeResult(label, lat, lon, kind, 0.0))
    return results


class OverpassClient:
    def __init__(self) -> None:
        self.url = os.getenv("OVERPASS_URL", "https://overpass-api.de/api/interpreter")
        self._lock = asyncio.Lock()
        self._last_request = 0.0
        self._cache = {}

    async def search(self, category: Category, origin: dict, maximum: float) -> list[GeocodeResult]:
        query = overpass_query(category, origin, maximum)
        async with self._lock:
            now = time.monotonic()
            cached = self._cache.get(query)
            if cached and now - cached[0] < 600:
                return cached[1]
            await asyncio.sleep(max(0, self._last_request + 1 - now))
            self._last_request = time.monotonic()
            async with aiohttp.ClientSession(headers={"User-Agent": APP_USER_AGENT}) as session:
                async with session.get(self.url, params={"data": query}) as response:
                    response.raise_for_status()
                    result = parse_places(await response.json(), category)
            if len(self._cache) >= 128:
                self._cache.pop(next(iter(self._cache)))
            self._cache[query] = (time.monotonic(), result)
            return result


def unique_places(results, origin, maximum):
    unique = []
    for place in _nearby_results(results, origin, maximum):
        # Один ТЦ может быть отмечен и точкой, и контуром здания.
        if any(other.displayName.casefold() == place.displayName.casefold()
               and haversine_meters(other.lat, other.lon, place.lat, place.lon) < 40
               for other in unique):
            continue
        unique.append(place)
        if len(unique) == MAX_WALKING_CANDIDATES:
            break
    return unique


class PlaceSearch:
    def __init__(self, geocoder, overpass, router, maximum: float):
        self.geocoder = geocoder
        self.overpass = overpass
        self.router = router
        self.maximum = maximum

    async def search(self, query: str, position: dict | None, limit: int = 5) -> list[dict]:
        category = category_for(query)
        if not category:
            results = await LocalSearch(self.geocoder, self.maximum).search(query, position, limit)
            return [place.to_json() for place in results]
        origin = _position(position)
        if not origin:
            raise LocationRequiredError("Нужна текущая позиция: включите GPS или укажите точку на карте.")
        limit = max(1, min(limit, MAX_WALKING_CANDIDATES))
        try:
            async with asyncio.timeout(6):
                places = await self.overpass.search(category, origin, self.maximum)
        except (TimeoutError, aiohttp.ClientError, ValueError, LocalSearchError):
            places = []
        nearby = unique_places(places, origin, self.maximum)
        if not nearby:
            nearby = await self._fallback(category, origin)
        if not nearby:
            return []
        try:
            async with asyncio.timeout(4):
                distances = await self.router.walking_distances(
                    (origin["lon"], origin["lat"]), [(p.lon, p.lat) for p in nearby]
                )
        except (RouteError, TimeoutError, aiohttp.ClientError, ValueError):
            # При сбое матрицы оставляем порядок по прямой. Сам маршрут проверит OSRM.
            return [p.to_json() for p in nearby[:limit]]
        ranked = [
            dict(p.to_json(), walkingDistanceMeters=d)
            for p, d in zip(nearby, distances, strict=True)
            if d is not None and math.isfinite(d) and 0 <= d <= self.maximum
        ]
        ranked.sort(key=lambda p: p["walkingDistanceMeters"])
        return ranked[:limit]

    async def _fallback(self, category: Category, origin: dict) -> list[GeocodeResult]:
        # Не более пяти запросов, включая обе категории для еды и продуктов.
        queries = [f"[{value}]" for value in category.values]
        radii = RADII if len(queries) == 1 else (800, 5000, RADII[-1])
        plans = [(q, radius) for radius in radii for q in queries][:5]
        found = []
        responded = False
        seen = set()
        deadline = time.monotonic() + 8
        for query, radius in plans:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            radius = min(radius, self.maximum)
            if (query, radius) in seen:
                continue
            seen.add((query, radius))
            try:
                async with asyncio.timeout(min(3, remaining)):
                    results = await self.geocoder.search(query, SearchOptions(_viewbox(origin, radius), 40, True))
            except (TimeoutError, aiohttp.ClientError, ValueError, GeocodeError, LocalSearchError):
                continue
            responded = True
            found.extend(p for p in results if p.type in category.values)
            nearby = unique_places(found, origin, self.maximum)
            if len(nearby) >= 2 and query == queries[-1]:
                return nearby
        if not responded:
            raise LocalSearchError("Сервисы поиска мест недоступны. Повторите позже.")
        return unique_places(found, origin, self.maximum)
