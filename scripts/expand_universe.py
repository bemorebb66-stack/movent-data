"""Refresh public index/listing universes; keep each source's last verified list.

Only company/security facts are retained. Cash, futures, funds and SPACs are
excluded. ETF holdings are explicitly a proxy, never official index membership.
"""
import concurrent.futures as cf
import datetime as dt
import html
import json
import re
import time
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from zoneinfo import ZoneInfo

ROOT=Path(__file__).resolve().parents[1]
UNKNOWN='업종 미분류'
def download(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0 MOVENT/1.0'}),timeout=35) as response:return response.read()
        except HTTPError as error:
            if error.code not in (429,500,502,503,504) or attempt==2:raise
            time.sleep(min(15,max(2,int(error.headers.get('Retry-After','2')))))
def text(value):return html.unescape(re.sub(r'<[^>]+>','',str(value))).strip()
def domain(value):
    value=str(value or '').strip()
    if not value or value.lower()=='nan':return None
    host=urlparse(value if '://' in value else 'https://'+value).hostname
    return host.lower().removeprefix('www.') if host and '.' in host and re.fullmatch(r'[a-zA-Z0-9.-]+',host) else None
def day(value):
    value=re.sub(r'[^0-9]','',str(value))
    if len(value)==7:value=str(int(value[:3])+1911)+value[3:]
    return dt.datetime.strptime(value[:8],'%Y%m%d').date().isoformat()
def source(code,slug,name,url,date,rows,minimum,scope='index-constituents'):
    unique={r[0]:r for r in rows}
    if len(unique)<minimum:raise ValueError(f'{slug}: only {len(unique)} securities')
    if dt.date.fromisoformat(date)>dt.date.today()+dt.timedelta(days=1):raise ValueError('Future source date')
    return {'countryCode':code,'slug':slug,'name':name,'sourceUrl':url,'membershipAsOf':date,'scope':scope,'members':list(unique.values()),'sourceTotal':len(unique)}

def kodex(fund,slug,name,suffix,minimum,now):
    local=now.astimezone(ZoneInfo('Asia/Seoul'));date=local.date()-dt.timedelta(days=int(local.hour<18))
    url='https://www.samsungfund.com/api/v1/kodex/product-pdf/'+fund+'.do?gijunYMD='+date.strftime('%Y.%m.%d')
    data=json.loads(download(url))['pdf'];rows=[]
    for r in data['list']:
        code=r.get('itmNo','');name_=r.get('secNm','')
        if re.fullmatch(r'[0-9A-Z]{6}',code) and not re.search(r'스팩|기업인수목적',name_):rows.append([code+suffix,name_,UNKNOWN,UNKNOWN,None])
    return source('KR',slug,name,url,day(data['gijunYMD']),rows,minimum,'etf-proxy')
def korean_sector(industry):
    for pattern,sector in [('의약|의료','헬스케어'),('반도체|전자|컴퓨터|통신장비|전기장비','정보기술'),('은행|보험|금융|증권','금융'),('소프트웨어|정보서비스|방송|통신업|영화|오디오','통신서비스'),('자동차|소매|숙박|음식점|가구|의복|스포츠','경기소비재'),('식품|식료|음료|담배|농업|어업','필수소비재'),('화학|철강|금속|종이|고무|플라스틱|섬유|목재|비금속','소재'),('석유|석탄|광업','에너지'),('전기, 가스|수도|폐기물','유틸리티'),('부동산','부동산'),('건설|운송|기계|도매|창고|설비|사업지원','산업재')]:
        if re.search(pattern,industry):return sector
    return UNKNOWN
def kind(market,suffix):
    url='https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&marketType='+market
    s=download(url).decode('cp949',errors='replace');rows=[]
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>',s,re.S|re.I):
        c=[text(x) for x in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>',tr,re.S|re.I)]
        if len(c)>=9 and re.fullmatch(r'[0-9A-Z]{6}',c[2]) and not re.search(r'스팩|기업인수목적',c[0]):rows.append([c[2]+suffix,c[0],korean_sector(c[3]),c[3],domain(c[8])])
    return source('KR','kr-kospi' if suffix=='.KS' else 'kr-kosdaq','코스피' if suffix=='.KS' else '코스닥',url,dt.datetime.now(ZoneInfo('Asia/Seoul')).date().isoformat(),rows,600,'board-sample')
def expand(now=None):
    now=now or dt.datetime.now(dt.timezone.utc);path=ROOT/'config.json';config=json.loads(path.read_text());saved=config.setdefault('universeSources',{})
    providers={'kospi200':lambda:kodex('2ETF01','kr-kospi200','코스피 200 추종 ETF 보유종목','.KS',180,now),'kosdaq150':lambda:kodex('2ETF54','kr-kosdaq150','코스닥 150 추종 ETF 보유종목','.KQ',130,now),'kospi':lambda:kind('stockMkt','.KS'),'kosdaq':lambda:kind('kosdaqMkt','.KQ')}
    def refresh(item):
        key,fn=item
        try:return key,fn(),None
        except Exception as error:return key,None,str(error)[:200]
    errors={}
    with cf.ThreadPoolExecutor(max_workers=4) as pool:
        for key,result,error in pool.map(refresh,providers.items()):
            if result:
                previous=saved.get(key)
                if previous and (result['membershipAsOf']<previous['membershipAsOf'] or result['sourceTotal']<previous['sourceTotal']*.8):errors[key]='Source date or coverage regressed; retained previous list'
                else:saved[key]=result
            else:errors[key]=error
    for code,cfg in config['markets'].items():
        if code=='US':continue
        cfg.setdefault('baseStocks',cfg['stocks']);members={r[0]:list(r)+[None]*max(0,5-len(r)) for r in cfg['baseStocks']}
        for src in saved.values():
            if src['countryCode']!=code:continue
            for r in src['members']:
                old=members.get(r[0])
                if not old:members[r[0]]=list(r)
                else:
                    for i in [2,3,4]:
                        if (not old[i] or old[i]==UNKNOWN) and r[i] and r[i]!=UNKNOWN:old[i]=r[i]
        cfg['stocks']=list(members.values());cfg['sampleKind']='index-and-listed-universe'
    # Prefer source sector classifications across overlapping constituent lists.
    for src in saved.values():
        code=src['countryCode'];group={k:src[k] for k in ['countryCode','name','sourceUrl','membershipAsOf','scope','sourceTotal']};group['members']=[r[0] for r in src['members']]
        config.setdefault('marketGroups',{})[src['slug']]=group
    for code,definition in [('KR',['kr-kospi200','코스피 200','^KS200']),('KR',['kr-kosdaq150','코스닥 150','^KQ150'])]:
        if not any(i[0]==definition[0] for i in config['markets'][code]['indices']):config['markets'][code]['indices'].append(definition)
    config['universeRefresh']={'checkedAt':now.isoformat(),'errors':errors,'counts':{c:len(v['stocks']) for c,v in config['markets'].items() if c!='US'}}
    path.write_text(json.dumps(config,ensure_ascii=False,separators=(',',':'))+'\n')
    print('Expanded index/listing universes',json.dumps(config['universeRefresh'],ensure_ascii=False),flush=True)
    return config

if __name__=='__main__':expand()
