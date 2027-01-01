# 区划图志 / Hachile Atlas

![Version](https://img.shields.io/badge/Hachile-2.5-087662)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-226b77)
![License](https://img.shields.io/badge/code-MIT-blue)

[打开地图](https://map.hachile.org/) ｜ [上海规划资料](https://map.hachile.org/#plan) ｜ [乡村档案](https://map.hachile.org/#rural)

从一个地名查到它属于哪个街镇、对应哪个村委会，再查原始规划和历史资料。首期开放上海，城市选择器中的其他入口显示“尚未加入”。八种界面语言共用一套数据，保留中文地名和文献摘录，方便核对原文。

## 从这几处开始

- [南京东路街道](https://map.hachile.org/#geo/310101002)可逐个点开 19 个居委会。用鼠标滚轮或双指缩放，拖动地图浏览相邻街镇。
- 搜索“潘家湾”可进入[杨湾村](https://map.hachile.org/#rural/0)。资料记载 3 个自然村、14 个村民小组，只列出了自然村的名称。
- [宣桥镇大治河以北地区](https://map.hachile.org/#plan/22)的规划区分安置点、集中居住点和保留自然村。可以直接跳到文件对应页。
- 按 `/` 聚焦搜索框，可输入汉字、连续的无声调拼音或统计代码。切换语言后保留正在查看的区划或资料链接。

## 数据范围

| 内容 | 首期范围 | 采集和核对方法 |
| --- | --- | --- |
| 2023-06-30 区划名录 | 16 区，215 个街道乡镇及 19 个其他乡级统计单位，6,509 个村级统计单位 | [名录口径和历史来源](data/DIVISIONS.md) |
| 地图 | 16 个区、218 个乡级及 163 个村级参考轮廓 | [OpenStreetMap 数据来源、匹配与许可](data/MAP.md) |
| 规划 | 88 份来源，94 个条目，含全部 16 区及 71 个乡镇 | [规划资料索引](data/PLANS.md) |
| 行政村以下 | 57 村的历史资料，另有青浦区 11 个街镇的汇总表 | [自然村和村民小组](data/SETTLEMENTS.md) |

地图仅供参考。缺少独立轮廓时，地图定位到能确认的上一级。统计单元、实际聚落和规划单元可能重叠，也可能跨区。未收录或原文未列的数量不按零处理。原文时间、规划期和统计日期应分别解读。

## 本地运行与校验

仓库已包含生成的数据。用 HTTP 服务打开页面，浏览器直接读取 JSON，在本地检索和绘制 Canvas 地图，不需要地图密钥。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

访问 [localhost:8080](http://localhost:8080/)。开发验证使用 Node.js 22，检查代码语法、层级关系、记录关联、地图路径及语言文件。

```sh
node --check app.js
node --check map.js
node tools/check-data.mjs
node tools/stage.mjs
```

## 维护与发布

- `lang/` 存放简中、繁中、英语、日语、韩语、德语、法语和意大利语文案。首页位于根目录，其他语言目录为 `fz/en/ja/ko/de/fr/it`。修改页面模板后执行 `node tools/pages.mjs`。
- 区划名录与图形按上表说明分别生成。地名变化后安装 `pypinyin==0.56.0` 并运行 `python tools/romanize.py` 更新检索词。拼音用于辅助查询，地名读音以当地用法为准。
- 在 `data/plans.json` 和 `data/settlements.json` 末尾追加资料，保留原有顺序，旧的分享链接按数组下标寻址。记录原文地址、时间、地区、规划期或统计口径。无法确认的数量用 `null`，不能从一份部分名单推定总数。
- GitHub Pages 从 `main` 根目录发布。自定义域名使用 Cloudflare Workers 静态资源，需在站点根目录执行 `node tools/stage.mjs` 和 `wrangler deploy` 同步同一版本。两处均不依赖服务端数据库。

## 许可

原创程序采用 [MIT](LICENSE)。地图数据库按 ODbL 1.0 提供，署名 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。区划归档遵循上游 WTFPL v2。政府资料链接及第三方内容保留各自的来源和使用条件。
