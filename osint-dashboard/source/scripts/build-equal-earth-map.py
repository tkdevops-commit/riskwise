"""Render an Equal Earth SVG from Natural Earth country GeoJSON."""

import argparse
from html import escape
import json
from math import asin, cos, radians, sin, sqrt
from pathlib import Path


def equal_earth(longitude, latitude):
    theta = asin(sqrt(3) / 2 * sin(radians(latitude)))
    a1, a2, a3, a4 = 1.340264, -0.081106, 0.000893, 0.003796
    x = 2 * sqrt(3) * radians(longitude) * cos(theta)
    x /= 3 * (a1 + 3 * a2 * theta**2 + 7 * a3 * theta**6 + 9 * a4 * theta**8)
    y = theta * (a1 + a2 * theta**2 + a3 * theta**6 + a4 * theta**8)
    return 600 + 216 * x, 297 - 216 * y


def path_for(geometry, project=equal_earth):
    polygons = geometry["coordinates"]
    if geometry["type"] == "Polygon":
        polygons = [polygons]
    rings = []
    for polygon in polygons:
        for ring in polygon:
            points = " ".join(
                f"{x:.2f},{y:.2f}" for x, y in (project(*point) for point in ring[:-1])
            )
            rings.append(f"M{points}Z")
    return "".join(rings)


def country_code(properties):
    if properties["ADM0_A3"] == "KOS":
        return "XKX"
    return properties["ISO_A3_EH"] if properties["ISO_A3_EH"] != "-99" else properties["ADM0_A3"]


def merge_countries(countries, detailed_countries):
    main_codes = {country_code(feature["properties"]) for feature in countries}
    small_countries = [
        feature for feature in detailed_countries
        if country_code(feature["properties"]) not in main_codes
    ]
    return countries + small_countries, main_codes


def render(countries, main_codes):
    yield '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="594" viewBox="0 0 1200 594">'
    yield '<title>Equal Earth world map</title>'
    yield '<desc>Equal Earth projection with country boundaries from Natural Earth.</desc>'
    yield '<g fill="#fff" fill-rule="evenodd" stroke="#8a8478" stroke-width=".85" stroke-linejoin="round">'
    for feature in countries:
        properties = feature["properties"]
        code = escape(country_code(properties), quote=True)
        label = escape(properties["ADMIN"], quote=True)
        path = path_for(feature["geometry"])
        yield f'<g data-country="{code}" data-name="{label}"><title>{label}</title><path d="{path}"/>'
        if country_code(properties) not in main_codes:
            x, y = equal_earth(properties["LABEL_X"], properties["LABEL_Y"])
            yield f'<circle data-marker="" cx="{x:.2f}" cy="{y:.2f}" r="3" visibility="hidden"/>'
        yield '</g>'
    yield '</g></svg>'


def equirectangular(longitude, latitude):
    return longitude + 180, 90 - latitude


def globe_boundaries(countries, main_codes):
    for feature in countries:
        properties = feature["properties"]
        code = country_code(properties)
        x, y = equirectangular(properties["LABEL_X"], properties["LABEL_Y"])
        yield {
            "code": code,
            "name": properties["ADMIN"],
            "path": path_for(feature["geometry"], equirectangular),
            "center": [x, y],
            "marker": code not in main_codes,
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("countries", type=Path)
    parser.add_argument("detailed_countries", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--globe-output", type=Path)
    args = parser.parse_args()
    countries = json.loads(args.countries.read_text())["features"]
    detailed_countries = json.loads(args.detailed_countries.read_text())["features"]
    countries, main_codes = merge_countries(countries, detailed_countries)
    args.output.write_text("\n".join(render(countries, main_codes)) + "\n", encoding="utf-8")
    if args.globe_output:
        data = list(globe_boundaries(countries, main_codes))
        args.globe_output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")
