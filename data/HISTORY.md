# 历史村界与底图

## 两种查阅方式

- 按 2023 年内地名录查询。保留 [OSM 原有轮廓](GEOMETRY.md)，旧图只补缺。新增 458,742 个村级轮廓和 114 个独立乡级轮廓。另有 18,235 个乡级范围由旧村界合并估算，地图上用虚线表示，可能有空洞、重叠、跨界和缺块。
- 独立查看历史图层。内地 361 个城市入口有 685,870 块可定位的地块，包含村居、旧网格、农林场和其他地块。其中 446,454 块直接复用名录模式下的历史图形，239,416 块单独绘制。数字标签用于区分地块，不能当作统计代码。名录模式和历史模式不能相加统计村数。

[上海](https://map.hachile.org/#geo/310101002)的旧图有许多网格号但没有居委会名称。只有能定位到本市并能生成有效图形的 7,254 块进入历史图层。对照本地 OSM 街镇，纠偏版有 6,913 个内部点落入同名街镇，另一版为 5,774 个，因此选择纠偏版。旧版街坊号不用于推断居委会。

## 来源和限制

[全国村界汇编 v2026.06](https://github.com/thedavidweng/china-village-boundaries/releases/tag/v2026.06) 含多版重复图形。按[整理者说明](https://github.com/thedavidweng/china-village-boundaries#来源与数据说明)，资料约来自 2010 至 2022 年，具体年份和权属未核实。CC0 仅适用于整理工作，不能据此认定原始资料为公有领域。本项目只提供个人研究用的概化图形和筛选后的地名，不发布原始调查表、备注或联系方式。若发现权利或匹配问题，请[提交城市、地名和资料来源](https://github.com/GPDdev/map.hachile.org/issues)。

[台港澳口径与授权](REGIONS.md)分列。台湾村里以 2021 年 Taiwan Atlas 对照 2026 年 11 月名录。澳门堂区保留 OSM 原图，另按名称和区域匹配 25 个统计分区。香港沿用选区原始资料。

## 从图形到条目

1. 按上游清单核对文件 SHA-256 和记录总数，预先简化图形。坐标以来源标明的 WGS84 处理。名录、原有边线和历史资料各有时点，不能保证局部完全对齐。
2. 用内部点、上级区县、规范化地名、街镇前缀和已有街镇图形筛选候选。不同地籍和统计编码即使相同也须有名称依据。多候选无法区分、相距过远等情况跳过。对能够明确归属的同名分块合并。自动匹配仍可能有误。
3. 缺乡级原图时，优先使用明确同名同区县的独立乡镇资料。其余按街镇名称或已匹配的村居归属归组。旧代码分组至少要有两个一致的村居，且须占已投票村居的 78% 和原组的 33% 以上。至少两块历史图形才合并，未补全空白地带。
4. 单独的历史图层每省只取一个主版本。按内部点落入的城市分片，不自动认定现行隶属关系。跨城歧义、退化图形和无法定位的地块不显示。只对与名录模式路径完全相同的历史图形复用引用。

### 文件格式

- `grids.json` 记录每个城市的经纬度原点和两个缩放系数。以绘图坐标除以对应系数再加上原点得到经纬度。在线底图使用 Web Mercator，按纬度分段重投影。坐标取整和简化会引入偏差。
- `history/<入口>.bin` 是 gzip 压缩的 JSON。按名录键记录包围框 `b`、标签点 `c`、SVG 路径 `p` 和来源号 `s`。来源号对应 [manifest.json](https://github.com/thedavidweng/china-village-boundaries/releases/download/v2026.06/manifest.json) 中从 0 开始的 artifacts 序号。80 表示 Taiwan Atlas，100 及以上表示从序号减去 100 对应的旧村界合并而来。
- `survey/<入口>.bin` 也是 gzip JSON，包含来源号及按源顺序排列的 [地名或空串, 路径对象或名录键]。仅在点击历史图层时加载。缺少地名的上海网格保留原六位网格号，其他匿名地块使用片内序号。
- 覆盖数字指可关联的条目数。它不代表地域面积、测绘精度、现行法定界线或完整程度。

## 重建

在仓库外准备 `WORK/manifest.json` 和 `WORK/village/`。清单的 SHA-256 为 `3e743d5ba2d6bc503721c5239a436717b7170984132477529262b97baccb1367`。从同一发行版下载 `tools/build-history.py` 中 PROVINCES 引用序号对应的 GeoParquet 文件，保留清单中的文件名。使用新的缓存目录。将 [villages-10t.json](https://cdn.jsdelivr.net/npm/taiwan-atlas@2021.9.20/villages-10t.json) 和台湾月报 `twcurrent.csv` 放在与 WORK 并列的 `regions/` 中。先准备仓库中的基础轮廓、名录和 grids.json，见 [GEOMETRY.md](GEOMETRY.md) 和 [REGIONS.md](REGIONS.md)。

```sh
python -m pip install numpy shapely==2.2.0 pyarrow==27.0.0 pyproj==3.8.0 opencc-python-reimplemented==0.1.7 pypinyin==0.56.0
python tools/prepare-archive.py WORK
python tools/build-history.py WORK
python tools/build-survey.py WORK
node tools/build-index.mjs
node tools/check-national.mjs
node tools/check-layers.mjs
```

更换资料后重新比较覆盖数量和抽样位置。程序代码许可不涵盖第三方底图或历史图形。
