# 台港澳名录和参考轮廓

以下条目按各来源的原有口径编排。网站不把村里、选区、堂区或统计分区折算为内地村委会和居委会。

| 文件 | 目录层级 | 参考轮廓 |
| --- | --- | --- |
| `7100.json` | 2026 年 11 月，22 个县市、368 个乡镇市区、7,781 个村里 | 22 个县市、368 个乡镇市区和 7,670 个村里，使用 2021 年发布的图形 |
| `8100.json` | 18 个区、452 个 2019 年区议会选区 | 18 个合并轮廓和 452 个当年选区，包含部分水域 |
| `8200.json` | 两套并列分类，7 个堂区、26 个统计分区 | 7 个堂区有 OpenStreetMap 参考轮廓，另有 25 个统计分区有历史参考图形 |

`regions/` 存名录，`geo/` 存图形。六、九、十二位数字串是本站导航键，仅在这版名录中表示父子关系，与政府发布的编号无关。澳门最上层的两个键只用于选择分类。每项使用来源的中文地名，另由 OpenCC 生成简体检索别名、pypinyin 生成无声调的普通话拼音。拼音不代表当地读音。

## 台湾

原资料由以下机构提供。

- 内政部户政司，2026 年 11 月[《村里戶數、單一年齡人口（新增區域代碼）》](https://data.gov.tw/dataset/77132)。取统计年月为 `11511` 的区域代码、区域名及村里名，不发布人口或户数。目录含 170 区、146 乡、38 镇、14 市，下有 1,895 村和 5,886 里。
- 内政部国土测绘中心，[《鄉鎮市區界線（TWD97經緯度）》](https://data.gov.tw/dataset/7441)及[《村里界圖（TWD97經緯度）》](https://data.gov.tw/dataset/7438)。通过 [Taiwan Atlas 2021.9.20](https://github.com/dkaoster/taiwan-atlas) 的 [towns-10t.json](https://cdn.jsdelivr.net/npm/taiwan-atlas@2021.9.20/towns-10t.json) 读取共享边线。按县市、乡镇市区的代码和地名双重核对。[历史补图](HISTORY.md)另取同版本村里图形。行政代码、县市乡镇和村里名称均匹配的 7,670 个村里才使用旧图形。
- 月报中五个私用区字形经[同代码村里资料](https://cdn.jsdelivr.net/npm/taiwan-atlas@2021.9.20/villages-10t.json)核对，U+FFFA8、U+FFFB5、U+FB56F、U+FFFC0、U+FCC79 分别显示为磘、獇、塭、萡、嵵。两处兼容表意字按[大安区里名](https://www.daan.taichung.gov.tw/983279/983387/983412/1321446)及村里资料统一为龜殼里、檨林里。

上述政府开放资料依[政府資料開放授權條款第 1 版](https://data.gov.tw/license)（Open Government Data License）公开，使用者应遵守条款并保留原资料提供机关、年份及名称。Taiwan Atlas 的 MIT 许可另附于文末。

## 香港

原始资料及知识产权归香港特别行政区政府及选举管理委员会所有。[2019 年区议会一般选举选区分界](https://data.gov.hk/tc-data/dataset/eac-eacpsi01-dcca-boundaries-2019)提供 452 条选区的原名及几何数据。区名和代码首字母的对应关系见[选区分界摘要](https://www.elections.gov.hk/dc2019/chi/summary.html)。使用时须遵守[开放数据平台条款](https://data.gov.hk/tc/terms-and-conditions)，注明来源并确认原始资料权利人。

这些选区用于查阅 2019 年的分区情况，不能据此推断现行选区、社区或法定界线。区级图形从当年的选区合并而得。原图采用香港 1980 方格网，包含部分水域，图上面积不用于计算陆地面积。

## 澳门

资料来源为澳门特别行政区政府统计暨普查局[《统计年鉴 2025》第 31、32 页](https://www.dsec.gov.mo/getAttachment/e5913d24-3c2f-4d0e-8e8e-c78ec4703f36/C_AE_PUB_2025_Y.aspx#page=31)。年鉴 2026 年 7 月出版，注明转载须指出资料来源。第 31 页提供堂区名称，第 32 页列出 26 个统计分区。两套分类彼此独立，不推断隶属关系。

堂区图形来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。使用 [Geofabrik 中国区](https://download.geofabrik.de/asia/china.html) 2026-12-31 边界提取件，按关系编号、繁体地名和 `admin_level=6` 共同确认。图形与年鉴的陆地统计范围可能有差异，不能用于复算年鉴面积。选择统计分区时改用[历史资料](HISTORY.md)的 25 个同名分区轮廓。两层互相独立。

- 嘉模堂区 [5758865](https://www.openstreetmap.org/relation/5758865)、圣方济各堂区 [5758866](https://www.openstreetmap.org/relation/5758866)。
- 花地玛堂区 [9506156](https://www.openstreetmap.org/relation/9506156)、花王堂区 [9506168](https://www.openstreetmap.org/relation/9506168)、大堂区 [12107627](https://www.openstreetmap.org/relation/12107627)、望德堂区 [12107628](https://www.openstreetmap.org/relation/12107628)、风顺堂区 [12107629](https://www.openstreetmap.org/relation/12107629)。

## 构建

使用 Python 3.11 或更高版本，在项目根目录执行下列命令。脚本直接下载锁定版本的 CSV、TopoJSON 和 JSON，或通过 `--input` 指定已下载文件所在的目录。各输入的 SHA-256 见脚本开头。澳门名录按年鉴原表录入，不需要下载 PDF。

```sh
python -m pip install pyproj==3.8.0 shapely==2.2.0 pypinyin==0.56.0 opencc-python-reimplemented==0.1.7 osmium==4.4.0
python tools/build-regions.py
```

澳门图层复用全国图层的过滤结果。用同一批 2026-12-31 Geofabrik 中国区原件、modood 的 `dist` 目录和缓存目录执行 `python tools/build-geometry.py CHINA_PBF DIST_DIR CACHE_DIR`，取产物 `CACHE_DIR/boundaries.osm.pbf` 作为下文的 `BOUNDARIES_FILE`。过滤程序还需要 NumPy。若原件或过滤器变更，先重新核对关系和输出，再更新校验值。

如已有本地源文件和澳门边界提取件，可一次重建全部六个 JSON。

```sh
python tools/build-regions.py --input SOURCE_DIR --macao-pbf BOUNDARIES_FILE
```

`SOURCE_DIR` 需要包含 `twcurrent.csv`、`towns.json` 和 `dcca2019.json`。省略 `--macao-pbf` 时不更新澳门的 OSM 图层，避免在缺少原始几何数据时覆盖现有文件。

各地采用独立绘图坐标。台湾以北纬 24 度、澳门以北纬 22.16 度作等距圆柱投影，香港原始方格网先从 EPSG:2326 转换为 EPSG:4326，再以北纬 22.35 度投影。横向向右、纵向向下，每单位约 10 米。边线经简化和整数化，`b` 是绘图范围，`c` 是轮廓内的标签点，`p` 是 SVG 路径。任一轮廓都只可作索引示意。

## Taiwan Atlas

```
MIT License

Copyright (c) 2020 Daniel Kao

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
