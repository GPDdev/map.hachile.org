# 内地城市区县及下级参考轮廓

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。本文列出的 368 个 `geo/<cityCode>.json` 文件组成 OpenStreetMap 的衍生数据库，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。下载或再利用这些几何数据时请保留署名和许可说明。地图展示请参照 [OSMF 署名指南](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)。源代码的许可与数据许可分开。

## OSM 基础轮廓覆盖

下表只统计 OSM 数据。补充的独立历史图形、乡镇估算范围以及单独的历史图层见 [HISTORY.md](HISTORY.md)。

范围按 [cities.json](cities.json) 中除上海和港澳台外的入口统计。上海单列，见 [MAP.md](MAP.md)。每座城市独立加载，轮廓仅用于浏览，不能据此认定法定界线、量算面积或定位门牌。

| 层级 | 2023 年名录条数 | 有参考轮廓 | 至少有一个该层轮廓的城市入口 |
| --- | ---: | ---: | ---: |
| 县级及同级统计单元 | 2,962 | 2,870 | 368 |
| 乡级及同级统计单元 | 41,117 | 19,732 | 338 |
| 村级及同级统计单元 | 614,063 | 5,002 | 112 |

表中村级轮廓对应统计名录中的村居等单元，不能代表自然村或村民小组。没有匹配到轮廓的条目仅保留名录。沿海区县可能含有水域。各级和相邻区域独立简化，放大时可能出现细缝、重叠、小岛缺失及跨年错位。

## 来源和时间

- 轮廓主体来自 [Geofabrik 中国提取文件](https://download.geofabrik.de/asia/china/)，使用 [2026-12-31 快照](https://download.geofabrik.de/asia/china/china-261231.osm.pbf)，数据时间为 2026-12-31 21:24:20 UTC。原文件 1,682,756,069 字节，SHA-256 为 `20d98eb26d0409da2cd1596987a12444b67f2ff2351ffda61a5c571b6dfe7eaa`。
- 福建 10 个沿海区县及西藏亚东县在区域提取文件中未能组成完整面。采用 [Overpass](https://overpass-api.de/) 查询同一 UTC 时刻的完整 OSM 关系及其成员坐标。关系编号和统计代码逐一列在 [构建脚本](../tools/build-geometry.py) 的 `SOURCES` 中。
- 重庆[江北区](https://www.openstreetmap.org/relation/2693314/history)和[渝北区](https://www.openstreetmap.org/relation/2693405/history)按 2023-06-30 23:59:59 UTC 的历史关系单独提取。两区所辖街镇的几何来源仍为 2026 年底快照。
- 名称和代码来自 [modood 存档的 2023 年统计名录](https://github.com/modood/Administrative-divisions-of-China/tree/c49d495b40ac73eb1a66f6eeae5f8fd10696f035/dist)。按 2023 年目录建立索引，不以较新的 OSM 边界改写统计隶属关系。

## 匹配方法和限制

1. 只处理 OSM 的行政边界关系。优先用区划代码与名称共同匹配，缺少可靠代码时，以轮廓最大组成面的内部点确定上级范围，再在该范围按名称唯一匹配。仅县级允许在上级范围不可用且没有代码时，用名录中全国唯一的县级名称核对。遇到竞争候选，优先保留代码和名称均匹配者。
2. 乡级统一“街道办事处”等写法。个别“地区”须满足统计代码相同、去掉乡镇或地区后缀后名称相同。村级去掉居委会、村委会、社区等后缀并统一中文序数写法。跨年改名、同名、拆并和异地飞地均可能造成错配。
3. 重庆的 `5001` 和 `5002` 统计组在同一文件中。省直辖县级入口用 6 位代码作文件名。东莞、中山、儋州、嘉峪关以名录中的同名县级条目对应市域范围。金门县两条全零下级占位码不参与匹配。
4. 6 个乡级和 24 个村级单元有独立轮廓，但上级没有匹配到轮廓。长春北湖街道和奋进乡的名称、代码与目录相符，但在底图上位于北湖科技开发区，与 2023 年名录的上级长春高新技术产业开发区轮廓分离。保留各自来源中的图形，不扩张或裁剪来强行对齐。

## 文件格式

每份文件的 `areas` 用 6、9、12 位统计代码作键。`b` 为最小横坐标、最小纵坐标、最大横坐标、最大纵坐标。`c` 为最大组成面的标注点。`p` 为 SVG 多边形路径。每座城市以本文件覆盖范围的西北角为原点，向右为东、向下为南。纬度方向每度为 11,132 格，经度方向再乘以南北边界中间纬度的余弦。每格约 10 米。县、乡、村三级简化容差分别约为 84、35、12.6 米。坐标已取整，不能直接拼接不同城市的图形。

## 复现

使用 Python 3.11 或更新版本。将上述 PBF 和统计名录的 `areas.csv`、`streets.csv`、`villages.csv` 放在仓库外。从项目根目录运行以下命令，可按实际位置替换参数。

```sh
python -m pip install osmium==4.4.0 shapely==2.2.0 numpy==2.2.6
python tools/build-geometry.py ../.tmp/sh-map/national/china.pbf ../.tmp/sh-map/division ../.tmp/sh-map/geo/cache
```

首次构建先反查关系引用的道路与节点，再将几何缓存到 `boundaries.osm.pbf` 和 `boundaries.sqlite`。脚本通过 Overpass 下载两组定时补充数据并缓存为 `coastal.json` 和 `chongqing.json`。使用不同快照时须重新核对匹配和统计，并更换缓存目录。可传 `--output` 指定单独的比对目录。默认示意图无需连接第三方服务。切换普通地图或卫星影像后，浏览器按可见范围加载外部图块。
