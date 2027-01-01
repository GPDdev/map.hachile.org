# 区划图志 / Hachile Atlas

![Version](https://img.shields.io/badge/Hachile-2.5.1-087662)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-226b77)
![License](https://img.shields.io/badge/code-MIT-blue)

[打开地图](https://map.hachile.org/) ｜ [上海规划资料](https://map.hachile.org/#plan) ｜ [乡村档案](https://map.hachile.org/#rural)

点开全国城市，按省份选择地区，逐级查到街道、乡镇、村委会或居委会。也可以直接搜索地名，查看同名村居分属哪些区县和街镇。上海另有规划资料和乡村档案。八种界面语言共用一套数据，保留中文地名和文献摘录，方便核对原文。

## 从这几处开始

- 在[铜陵市](https://map.hachile.org/#city/3407)点“数量对比”，查看区县村居数量，点任一横条可展开下一级名录。[东莞市](https://map.hachile.org/#city/4419)直接列街镇。
- 从任意城市输入 `翠洲社区`、`cuizhou` 或 `440103001101`，可定位到[广州市荔湾区沙面街道](https://map.hachile.org/#geo/440103001101)的翠洲社区居民委员会。跨城检索街镇和村居时，输入名称开头的至少两个汉字或四个拼音字母，也可输入完整的 9 位或 12 位统计代码。
- [南京东路街道](https://map.hachile.org/#geo/310101002)可逐个点开 19 个居委会。用鼠标滚轮或双指缩放，拖动地图浏览相邻街镇。
- 搜索“潘家湾”可进入[杨湾村](https://map.hachile.org/#rural/0)。资料记载 3 个自然村、14 个村民小组，只列出了自然村的名称。
- [宣桥镇大治河以北地区](https://map.hachile.org/#plan/22)的规划区分安置点、集中居住点和保留自然村。可以直接跳到文件对应页。
- 按 `/` 聚焦搜索框，可输入汉字、连续的无声调拼音或统计代码。切换语言后保留正在查看的区划或资料链接。

## 数据范围

全国选择器有 34 组、372 个入口。直辖市、地级行政区和部分省直管县市均可直接选择。入口数与建制市数量口径不同。

| 内容 | 收录范围 | 采集和核对方法 |
| --- | --- | --- |
| 内地名录，2023-06-30 | 369 个入口，2,978 个县级及同级记录，41,351 个乡级和 620,572 个村级统计单元 | [归档、分类与特殊层级](data/MAINLAND.md) |
| 内地参考轮廓，含上海 | 县级 2,886 个、乡级 19,950 个、村级 5,165 个 | [各城市的匹配与缺口](data/GEOMETRY.md) |
| 台港澳 | [台湾](https://map.hachile.org/#city/7100) 2026 年 11 月 7,781 个村里，[香港](https://map.hachile.org/#city/8100) 2019 年 452 个选区，[澳门](https://map.hachile.org/#city/8200) 7 个堂区、26 个统计分区 | [原始名录、图形与授权](data/REGIONS.md) |
| 上海名录，含于内地统计 | 16 区，215 个街道乡镇及 19 个其他乡级统计单位，6,509 个村级统计单位 | [名录口径和历史来源](data/DIVISIONS.md) |
| 上海底图 | 16 个区、218 个乡级及 163 个村级参考轮廓 | [OpenStreetMap 数据来源、匹配与许可](data/MAP.md) |
| 上海规划 | 88 份来源，94 个条目，含全部 16 区及 71 个乡镇 | [规划资料索引](data/PLANS.md) |
| 上海行政村以下 | 57 村的历史资料，另有青浦区 11 个街镇的汇总表 | [自然村和村民小组](data/SETTLEMENTS.md) |

地图仅供参考。缺少独立轮廓时，优先显示能确认的上级范围，并保留名录查询。统计单元、实际聚落和规划单元可能重叠，也可能跨区。未收录或原文未列的数量不按零处理。原文时间、规划期和统计日期应分别解读。

## 本地运行与校验

仓库已包含生成的数据。用 HTTP 服务打开页面，浏览器直接读取 JSON，在本地检索和绘制 Canvas 地图，不需要地图密钥。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

访问 [localhost:8080](http://localhost:8080/)。开发验证使用 Node.js 22，检查代码语法、层级关系、记录关联、地图路径及语言文件。

```sh
node --check app.js
node --check map.js
node --check national.js
node tools/check-data.mjs
node tools/check-national.mjs
node tools/stage.mjs
```

## 维护与发布

- `lang/` 存放简中、繁中、英语、日语、韩语、德语、法语和意大利语文案。首页位于根目录，其他语言目录为 `fz/en/ja/ko/de/fr/it`。修改页面模板后执行 `node tools/pages.mjs`。
- 区划名录与图形按上表说明分别生成。地名变化后安装 `pypinyin==0.56.0` 并运行 `python tools/romanize.py` 更新检索词。拼音用于辅助查询，地名读音以当地用法为准。
- 调整名录或轮廓后运行 `node tools/build-index.mjs`，生成 `data/catalog.json` 和 `data/search/`。浏览器按城市读取名录和地图，跨城查询只请求对应的索引文件。用 `node tools/check-national.mjs` 校验城市、各级记录、轮廓、索引和多语言文案。
- 在 `data/plans.json` 和 `data/settlements.json` 末尾追加资料，保留原有顺序，旧的分享链接按数组下标寻址。记录原文地址、时间、地区、规划期或统计口径。无法确认的数量用 `null`，不能从一份部分名单推定总数。
- GitHub Pages 从 `main` 根目录发布。自定义域名使用 Cloudflare Workers 静态资源，需在站点根目录执行 `node tools/stage.mjs` 和 `wrangler deploy` 同步同一版本。两处均不依赖服务端数据库。

## 许可

原创程序采用 [MIT](LICENSE)。源自 OpenStreetMap 的地图数据库按 ODbL 1.0 提供，署名 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。内地区划归档遵循上游 WTFPL v2。台港澳资料保留各自[来源和授权](data/REGIONS.md)，包括台湾政府开放资料、Taiwan Atlas 的 MIT 许可和香港选举管理委员会的资料声明。政府资料链接及第三方内容保留各自的来源和使用条件。
