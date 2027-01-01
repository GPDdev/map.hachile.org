"""Build supplementary unaccented pinyin for name lookup. Chinese names remain canonical."""
import json
from pathlib import Path
from pypinyin import lazy_pinyin, load_phrases_dict
load_phrases_dict({k:[[s] for s in v.split()] for k,v in {
    '长治':'cháng zhì','朝阳市':'cháo yáng shì','阿勒泰':'ā lè tài','长春':'cháng chūn',
    '长沙':'cháng shā','六安':'lù ān','蚌埠':'bèng bù','厦门':'xià mén','番禺':'pān yú',
    '长白山':'cháng bái shān','丽水':'lí shuǐ','台州':'tāi zhōu','乐清':'yuè qīng',
    '乐亭':'lào tíng','重庆':'chóng qìng','澳门':'ào mén','香港':'xiāng gǎng',
    '闵行':'mǐn háng','莘庄':'xīn zhuāng','宝山':'bǎo shān','七宝':'qī bǎo',
    '徐泾':'xú jīng','重固':'chóng gù','浦东':'pǔ dōng','嘉定':'jiā dìng',
    '南翔':'nán xiáng','上海':'shàng hǎi','崇明':'chóng míng','淮海':'huái hǎi',
    '长宁':'cháng níng','长兴':'cháng xīng','长征':'cháng zhēng','长风':'cháng fēng',
    '长寿':'cháng shòu','长桥':'cháng qiáo','长海':'cháng hǎi','长白':'cháng bái',
    '车墩':'chē dūn','漕泾':'cáo jīng','颛桥':'zhuān qiáo','月浦':'yuè pǔ',
    '莘松':'xīn sōng','莘凌':'xīn líng','大场':'dà chǎng','堡镇':'bǎo zhèn',
    '沪东':'hù dōng','乐山':'lè shān','西藏':'xī zàng','真如':'zhēn rú',
}.items()})
root=Path(__file__).resolve().parents[1]/'data'
def get(k):return json.loads((root/(k+'.json')).read_text(encoding='utf8'))
roman={}
def add(name):roman[name]=''.join(lazy_pinyin(name))
for d in get('divisions')['districts']:
    add(d['name'])
    for t in d['towns']:
        add(t['name'])
        for u in t['units']:add(u['name'])
for p in get('cities'):
    add(p['name'])
    for c in p['cities']:add(c['name'])
for r in get('settlements'):
    for name in [r['village'],*r['naturalNames'],*r['groupNames']]:add(name)
(root/'roman.json').write_text(json.dumps(roman,ensure_ascii=False,separators=(',',':')),encoding='utf8')
