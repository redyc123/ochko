from unittest.mock import AsyncMock, Mock

import pytest

from navigation.geocode import GeocodeError, GeocodeResult
from navigation.localsearch import LocationRequiredError, LocalSearchError
from navigation.places import PlaceSearch, category_for, overpass_query, parse_places
from navigation.router import RouteError, OsrmRouter

ORIGIN = {"lat": 57.146, "lon": 65.542}


def mall(name, offset):
    return GeocodeResult(name, ORIGIN["lat"] + offset, ORIGIN["lon"], "mall", 0.1)


def services():
    geo = Mock(search=AsyncMock(return_value=[]))
    osm = Mock(search=AsyncMock(return_value=[]))
    router = Mock(walking_distances=AsyncMock())
    return PlaceSearch(geo, osm, router, 20000)


@pytest.mark.parametrize("query,kind", [
    ("Отведи меня в торговый центр", "mall"), ("ТЦ рядом", "mall"),
    ("ТРЦ", "mall"), ("торгово-развлекательный центр", "mall"),
    ("ближайшая аптека", "pharmacy"), ("магазин продуктов", "convenience"),
    ("где попить кофе?", "cafe"), ("поесть", "fast_food"),
    ("банкомат", "atm"), ("туалет", "toilets"), ("остановка", "bus_stop"),
])
def test_category(query, kind):
    assert kind in category_for(query).values


def test_overpass_expands_and_parses_objects():
    category = category_for("ТЦ")
    q = overpass_query(category, ORIGIN, 20000)
    assert [int(s.split(",")[0]) for s in q.split("around:")[1:]] == [300, 800, 2000, 5000, 20000]
    assert "around:900," in overpass_query(category, ORIGIN, 900)
    tags = {"shop": "mall", "name": "Voyage", "name:ru": "Вояж", "addr:street": "Герцена"}
    places = parse_places({"elements": [
        {"type": "way", "center": ORIGIN, "tags": tags},
        {"type": "node", **ORIGIN, "tags": {"shop": "mall", "name": "ЦУМ"}},
        {"tags": tags}, {"tags": {"shop": "shoes"}, **ORIGIN},
        {"tags": dict(tags, access="private"), **ORIGIN},
    ]}, category)
    assert [p.displayName for p in places] == ["Вояж, Герцена", "ЦУМ"]
    with pytest.raises(LocalSearchError):
        parse_places({"remark": "timeout", "elements": []}, category)


async def test_named_mall_stays_in_address_search_and_gps_is_required():
    s = services()
    s.geocoder.search.return_value = [mall("ТЦ Вояж", .001)]
    await s.search("ТЦ Вояж", ORIGIN)
    assert s.geocoder.search.await_args.args[0] == "ТЦ Вояж"
    with pytest.raises(LocationRequiredError):
        await s.search("ТЦ", None)
    s.overpass.search.assert_not_awaited()


async def test_walking_order_before_limit_and_filter_unreachable():
    s = services()
    s.overpass.search.return_value = [
        mall("Арбат", .001), mall("Вояж", .002), mall("Вояж", .0021),
        mall("Нет пути", .003), mall("Обход", .004), mall("Другой город", .4),
    ]
    s.router.walking_distances.return_value = [1200, 280, None, 21000]
    found = await s.search("тц", ORIGIN, limit=1)
    assert [p["displayName"] for p in found] == ["Вояж"]
    assert found[0]["walkingDistanceMeters"] == 280
    assert len(s.router.walking_distances.await_args.args[1]) == 4
    s.geocoder.search.assert_not_awaited()


async def test_fallback_uses_category_and_survives_table_failure():
    s = services()
    s.overpass.search.side_effect = TimeoutError
    s.geocoder.search.side_effect = [GeocodeError(), [mall("ЦУМ", .004), mall("Вояж", .001)]]
    s.router.walking_distances.side_effect = RouteError()
    found = await s.search("торговый центр", ORIGIN)
    assert [p["displayName"] for p in found] == ["Вояж", "ЦУМ"]
    assert "walkingDistanceMeters" not in found[0]
    for call in s.geocoder.search.await_args_list:
        assert call.args[0] == "[mall]" and call.args[1].bounded


async def test_at_most_five_fallback_calls():
    s = services()
    assert await s.search("поесть", ORIGIN) == []
    assert s.geocoder.search.await_count == 5


async def test_osrm_matrix_lon_lat_and_unreachable():
    session = Mock()
    ctx = AsyncMock()
    session.get.return_value = ctx
    response = ctx.__aenter__.return_value
    response.status = 200
    response.json.return_value = {"code": "Ok", "distances": [[123, None]]}
    router = OsrmRouter(session=session, min_interval_ms=0)
    assert await router.walking_distances((65, 57), [(66, 58), (67, 59)]) == [123, None]
    url = session.get.call_args.args[0]
    assert "/routed-foot/table/v1/foot/65,57;66,58;67,59?sources=0&destinations=1;2" in url
    with pytest.raises(RouteError):
        await router.walking_distances((65, 57), [(66, 58)])
