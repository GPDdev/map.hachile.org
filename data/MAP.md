# 参考图形与数据许可

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。本项目的 `atlas.json` 与 `detail.json` 是从 OpenStreetMap 数据制作的衍生数据库，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。底图数据下载自 Geofabrik 的[上海](https://download.geofabrik.de/asia/china/shanghai.html)和[江苏](https://download.geofabrik.de/asia/china/jiangsu.html)提取文件。两份 PBF 的数据时间均为 2026-12-31 21:24:20 UTC。

| 文件 | SHA-256 |
| --- | --- |
| sh.pbf | `8C83682A53B7C40968EEB4013D37C37EF23D36433DB12257A9EBB8043A3D300E` |
| js.pbf | `9944B422E4AB6D26E534CD2503EA74B325DB939913094CB560EFFAB3175BB8EA` |

## 覆盖与局限

按上海 2023 年目录中的名称匹配 OSM 行政关系。16 个区中，静安和宝山采用辖内已匹配乡级轮廓的并集。218 个乡级轮廓覆盖 215 个街道、镇、乡以及 3 个其他乡级单位。海岸线用于裁去行政范围的海域部分，江苏数据补齐长江口背景。图形经简化，不适合量算和认定法定界线。

村居匹配要求图形内部代表点落入对应街镇，去掉社区、居委会或村委会等后缀并统一中文序数写法后，名称在街镇内唯一。跨年匹配仍可能出现同名、撤并或拆分误差。只有以下六处匹配到村级参考轮廓。

| 区 | 街镇 | 匹配 / 名录 |
| --- | --- | --- |
| 黄浦 | 南京东路街道 | 19 / 19 |
| 闵行 | 七宝镇 | 32 / 62 |
| 宝山 | 大场镇 | 31 / 89 |
| 松江 | 九里亭街道 | 15 / 15 |
| 松江 | 泗泾镇 | 41 / 42 |
| 松江 | 九亭镇 | 25 / 27 |

806 个 OSM 村落地名点仅作放大后的底图注记，没有据此建立自然村隶属关系。自然村和组名的文字索引另见 [SETTLEMENTS.md](SETTLEMENTS.md)。

## 重新生成

在仓库根目录执行。原始 PBF 及缓存不加入版本库。只使用自己刚从 PBF 生成的本地缓存，不加载来源不明的 pickle 文件。

```sh
python -m pip install osmium==4.4.0 shapely==2.2.0
python tools/extract-osm.py sh.pbf osm.bin
python tools/build-map.py osm.bin js.pbf
node tools/check-data.mjs
```

投影为上海附近的局部等距圆柱近似，坐标换算为 x = (经度 − 120) × 9520、y = (32 − 纬度) × 11120，1 单位约 10 米。每个区域有路径 p、边框 b、标注位置 c 和 OSM 关系 id。组合区没有单一的关系 id。更新上游快照后应复核海岸线拼接、辖区重名和边界变化，更新计数和界面说明。
