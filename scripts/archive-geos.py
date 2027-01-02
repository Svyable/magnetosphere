import urllib.request, re, datetime as dt, hashlib, json, struct, base64, math, concurrent.futures, sys
BASE="https://opendap.nccs.nasa.gov/dods/GEOS-5/fp/0.25_deg/assim/tavg3_2d_aer_Nx"
LAYERS={"salt":"ssexttau","dust":"duexttau","aerosols":"totexttau"}
W,H=144,91
def requested(url,maxbytes):
 import time
 last_error=None
 for i in range(2):
  try:
   with urllib.request.urlopen(url,timeout=60) as r:b=r.read(maxbytes+1)
   break
  except Exception as exc:
   last_error=exc
   if i==1:raise
   time.sleep(5)
 if len(b)>maxbytes: raise ValueError("response too large")
 return b
def attr(text,k):
 m=re.search(r"\b"+k+r'\s*\{([^{}]+)\}',text)
 if not m:raise ValueError("missing "+k)
 return m.group(1)
def string(text,k):
 m=re.search(r'String\s+'+k+r'\s+"([^"]+)"',text)
 if not m: raise ValueError(k)
 return m.group(1)
def numeric(text,k):
 m=re.search(r'Float(?:32|64)\s+'+k+r'\s+([-+0-9.Ee]+)',text)
 if not m:raise ValueError(k)
 return float(m.group(1))
def time_meta(raw):
 text=raw.decode("ascii")
 lon,lat,t=map(lambda key:attr(text,key),("lon","lat","time"))
 if string(lon,"units")!="degrees_east" or string(lat,"units")!="degrees_north":raise ValueError("grid units")
 if (numeric(lon,"minimum"),numeric(lon,"maximum"),numeric(lon,"resolution"),numeric(lat,"minimum"),numeric(lat,"maximum"),numeric(lat,"resolution"))!=(-180,179.6875,.3125,-90,90,.25):raise ValueError("grid registration")
 if string(lon,"grads_size")!="1152" or string(lat,"grads_size")!="721":raise ValueError("grid size")
 if string(t,"grads_step")!="180mn" or string(t,"units")!="days since 1-1-1 00:00:0.0" or numeric(t,"resolution")!=.125:raise ValueError("time metadata changed")
 count=int(string(t,"grads_size")); first=dt.datetime.strptime(string(t,"grads_min"),"%H:%Mz%d%b%Y").replace(tzinfo=dt.timezone.utc)
 last=dt.datetime.strptime(string(t,"maximum"),"%H:%Mz%d%b%Y").replace(tzinfo=dt.timezone.utc)
 if first+dt.timedelta(hours=3*(count-1))!=last or count<3:raise ValueError("time count")
 for v in LAYERS.values():
  a=attr(text,v)
  if numeric(a,"_FillValue")!=1e15 or numeric(a,"missing_value")!=1e15 or "optical depth" not in string(a,"long_name"):raise ValueError("variable metadata")
 return count,first,last
def parse_ascii(raw,var,start,end,origin):
 lines=[s.strip() for s in raw.decode("ascii").splitlines() if s.strip()]
 n=end-start+1
 if lines[0]!=f"{var}, [{n}][{H}][{W}]":raise ValueError("data header: "+lines[0])
 fields=[]
 for t in range(n):
  field=[]
  for y in range(H):
   vals=lines[1+t*H+y].split(",")
   if vals[0]!=f"[{t}][{y}]" or len(vals)!=W+1:raise ValueError("grid index")
   for v in vals[1:]:
    f=float(v)
    if f>=9.99e14:field.append(None)
    elif not math.isfinite(f) or f<0 or f>100:raise ValueError("unexpected optical depth")
    else:field.append(f)
  fields.append(field)
 tail=lines[1+n*H:]
 if len(tail)!=6 or tail[0]!=f"time, [{n}]" or tail[2]!=f"lat, [{H}]" or tail[4]!=f"lon, [{W}]":raise ValueError("map format "+repr(tail[:1]))
 maps=[[float(x) for x in tail[j].split(",")] for j in (1,3,5)]
 if maps[0]!=[origin+i*.125 for i in range(start,end+1)] or maps[1]!=[-90+2*i for i in range(H)] or maps[2]!=[-180+2.5*i for i in range(W)]:raise ValueError("map axes mismatch")
 return fields
def iso(t):return t.strftime("%Y-%m-%dT%H:%M:%SZ")
def build():
 das=requested(BASE+".das",100000);count,first,last=time_meta(das)
 t0=requested(BASE+".ascii?time[0:1:0]",10000).decode("ascii").strip().splitlines()
 if t0[0]!="time, [1]" or len(t0)!=2:raise ValueError("origin time format")
 origin=float(t0[1]);start=count-3;end=count-1
 retrieved=dt.datetime.now(dt.timezone.utc)
 def layer(pair):
  key,var=pair
  url=BASE+f".ascii?{var}[{start}:1:{end}][0:8:720][0:8:1144]"
  raw=requested(url,1800000);fields=parse_ascii(raw,var,start,end,origin)
  frames=[]
  for i,field in enumerate(fields):
   finite=[v for v in field if v is not None]
   if len(finite)<.95*len(field) or max(finite)<=0:raise ValueError("field coverage")
   # ASCII source values become little-endian float32, exact source fill sentinel becomes NaN.
   data=struct.pack("<"+"f"*len(field),*(float("nan") if v is None else v for v in field))
   stamp=first+dt.timedelta(hours=3*(start+i))
   frames.append({"centerUtc":iso(stamp),"valid":len(finite),"min":min(finite),"max":max(finite),"values":base64.b64encode(data).decode("ascii")})
  return {"schema":1,"layer":key,"variable":var.upper(),"collection":"tavg3_2d_aer_Nx","kind":"assimilation-model","units":"dimensionless optical depth","width":W,"height":H,"lat":{"origin":-90,"step":2},"lon":{"origin":-180,"step":2.5},"encoding":"float32-le-base64-south-to-north","source":url,"sourceBytes":len(raw),"sourceSha256":hashlib.sha256(raw).hexdigest(),"catalogSha256":hashlib.sha256(das).hexdigest(),"catalogFirst":iso(first),"catalogLast":iso(last),"sourceOriginTime":origin,"sourceIndices":[start,end],"retrievedUtc":iso(retrieved),"frames":frames}
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:products=list(ex.map(layer,LAYERS.items()))
 after=requested(BASE+".das",100000);c2,f2,_=time_meta(after)
 if f2!=first or c2<count:raise ValueError("source time origin shifted")
 return products
if __name__=="__main__":
 import argparse,pathlib
 parser=argparse.ArgumentParser(description="Retrieve three bounded GEOS-FP assimilation fields per optical-depth layer into a NEW archive directory. No site deployment.")
 parser.add_argument("--output",type=pathlib.Path,required=True)
 args=parser.parse_args()
 if args.output.exists():raise SystemExit("Refusing to overwrite an existing immutable archive directory")
 products=build()
 args.output.mkdir(parents=True,exist_ok=False)
 for product in products:
  out=args.output/(product["layer"]+".json")
  out.write_text(json.dumps(product,separators=(",",":"),allow_nan=False)+"\n")
  print(out.name,hashlib.sha256(out.read_bytes()).hexdigest(),product["sourceSha256"])

