# 上海区划名录与城市选择器

## 来源和时间

上海名录来自国家统计局 2023 年统计用区划代码的[公开历史归档](https://github.com/modood/Administrative-divisions-of-China/tree/c49d495b40ac73eb1a66f6eeae5f8fd10696f035)。归档标注的统计截止日是 2023 年 6 月 30 日，发布日期是 2023 年 9 月 11 日。上游项目 modood/Administrative-divisions-of-China 采用 [WTFPL v2](https://github.com/modood/Administrative-divisions-of-China/blob/c49d495b40ac73eb1a66f6eeae5f8fd10696f035/LICENSE)。本站保留上海各条目的原名、代码和隶属关系。

国家统计局[说明](https://www.stats.gov.cn/hd/lyzx/zxgk/202509/t20250903_1960996.html)自 2024 年 10 月起停止公开具体代码。本目录用于查阅历史统计关系。统计单元、居民点和规划片区各有各的口径，不能从代码推断面积、边界、人口、自然村或村民小组的数量。

## 怎样读计数

`divisions.json` 按 16 个区编排。区、乡级、村级的 `code` 分别保留 6、9、12 位字符串。分类遵照[国家统计局编制规则](https://www.stats.gov.cn/sj/tjbz/gjtjbz/202302/t20230213_1902741.html)第二部分，按各层最后三位编码识别。

| 层级 | 代码末三位 | 字段 | 条数 |
| --- | --- | --- | ---: |
| 街道 | 001–099 | `street` | 107 |
| 镇 | 100–199 | `town` | 106 |
| 乡 | 200–399 | `township` | 2 |
| 类似乡级单位 | 400–599 | `other` | 19 |
| 居民委员会 | 001–199 | `community` | 4,917 |
| 村民委员会 | 200–399 | `village` | 1,555 |
| 类似居民委员会 | 400–499，除 498 | `other` / `communityLike` | 24 |
| 虚拟社区 | 498 | `other` / `virtualCommunity` | 8 |
| 虚拟生活区 | 598 | `other` / `virtualArea` | 5 |

乡级共 234 条，其中 215 个街道、镇、乡，另有 19 个园区、农场等类似乡级单位。村级共 6,509 条，按编码可分为 6,472 个居村委会和 37 个其他统计单元。表中斜线后是后者的 `subtype`。有 24 条名称虽以“居委会”结尾，编码仍属类似居民委员会。虚拟条目表示上级单位未设或未明确村级单位。

规则还为县直辖村级单位保留乡级代码 198，为乡直管村民小组保留村级代码 398。上海这份快照未出现上述特例，也未出现类似村民委员会。内地其他地区的例外处理见[名录说明](MAINLAND.md#特殊层级)。

上海市民政局的[年末统计](https://www.shanghai.gov.cn/cmsres/d1/d16bdc21baf24b2bb8860db0813cf786/ff20d572d129eb4b23914d0e32054a28.pdf#page=23)记载 2023 年 12 月底共有 107 个街道、106 个镇、2 个乡和 6,532 个居村委会。两份资料的统计日期与口径不同，本站保留年中名录的原始条目。

## 城市选择器

`cities.json` 包含 34 组、372 个入口。上海以外的名录详见[内地各城市](MAINLAND.md)与[台港澳](REGIONS.md)。入口包括地级市、地区、自治州、盟等，数量不代表全国城市总数。

- 和名录一样，选择器读取上游 `dist/` 目录的 2023 年数据。四个直辖市按市名各列一次，重庆的两个统计组共用一个入口。
- 河南、湖北、海南、新疆由省级单位直接管辖的县级单位直接展示名称，以六位代码区分。其余入口采用四位代码。
- [港澳台补充文件](https://github.com/modood/Administrative-divisions-of-China/blob/c49d495b40ac73eb1a66f6eeae5f8fd10696f035/dist/HK-MO-TW.json)只取省域名称。详细名录另取自当地公开资料。7100、8100、8200 是本站用于选择省域的标识，不作行政区划代码展示。

## 复现

在仓库根目录使用 Python 3.9 或更高版本。脚本只依赖标准库，固定上游提交，逐个验证 CSV 文件的 SHA-256。构建时校验代码长度、父子关系、重复代码和各类条数。

```sh
python tools/build-divisions.py --check
python tools/build-divisions.py
```

第一行只核对数据，第二行重新写入两个 JSON 文件。离线时可加 `--source-dir <目录>`，指定未经修改的 `provinces.csv`、`cities.csv`、`areas.csv`、`streets.csv`、`villages.csv` 所在目录。
