"""Build the compact Victoria Harbour footprint layer from buildings.parquet.

Source: Hong Kong SAR Government, Lands Department via CSDI Portal.
The Government and relevant organisations retain the IP rights in the source data.
https://portal.csdi.gov.hk/csdi-webpage/doc/TNC
Mirror: https://huggingface.co/datasets/milleleaf/hk-buildings
Revision b3dadf06b8336cbf71b001456f8aef92b0a32ac6.
Dependencies: duckdb 2.0.1, shapely 2.2, numpy 2.5. Pass the parquet path as argv[1].
"""
from pathlib import Path
import json
import struct
import sys

import duckdb
import numpy as np
import shapely

records = duckdb.connect().execute(
    "SELECT BuildingNameTC, BaseHeight, TopHeight, geometry, BuildingNameEN, Storeys "
    "FROM read_parquet(?) WHERE TopHeight - BaseHeight > 3",
    [sys.argv[1]],
).fetchall()
geometries = shapely.from_wkb([r[3] for r in records])
lon, lat, _, _ = shapely.bounds(geometries).T
indices = np.where((lon > 114.129) & (lon < 114.207) & (lat > 22.266) & (lat < 22.320))[0]
# West, up, north. In the opening view the camera faces south from the harbour.
local = shapely.transform(geometries[indices], lambda p: (p - [114.17, 22.29]) * [-103050, 110740])
stations = ['國際金融中心二期', '中銀大廈', '中環廣場', '環球貿易廣場']
found = set()
names = []
packed = bytearray()
count = 0
for i, shape in zip(indices, local):
    name, base, top, _, english, floors = records[i]
    key = stations.index(name) + 1 if name in stations and top - base > 300 else 0
    for poly in shape.geoms:
        if poly.area < 85 or (top - base < 12 and poly.area < 460):
            continue
        simple = shapely.set_precision(poly.simplify(1 if key else 2.8), 1)
        if simple.is_empty or simple.geom_type != 'Polygon':
            continue
        xy = list(simple.exterior.coords)[:-1]
        # Little-endian 16-bit fields: ring size, landmark, heights in decimetres,
        # followed by pairs of signed local coordinates in metres.
        packed.extend(struct.pack('<HHhh', len(xy), key, round(base * 10), round(top * 10)))
        for x, z in xy:
            packed.extend(struct.pack('<hh', int(x), int(z)))
        if key:
            found.add(key)
        names.append([name or english or "", floors or 0])
        count += 1
assert len(found) == len(stations)
out = Path(__file__).resolve().parents[1] / 'data' / 'victoria-harbour.bin'
out.write_bytes(packed)
out.with_suffix('.json').write_text(json.dumps(names, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print(count, 'polygons,', len(packed), 'bytes')
