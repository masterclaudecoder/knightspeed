"""Publish the signed build and source, then verify both public downloads."""
import requests,sys,json,hashlib,pathlib,time,concurrent.futures,getpass
key = json.loads(input()) if '--stdin' in sys.argv else getpass.getpass('Release key: ')
base='https://knightspeed.carefulwasp1.chatgpt.site'
def send(params,**kw):
    for trial in range(4):
        try:
            r=requests.post(base+'/api/publish',params=params,headers={'X-Release-Key':key},timeout=60,allow_redirects=False,**kw)
            if r.status_code==200 and r.json()['ok']: return
            print('Upload status',r.status_code,params.get('part'))
            if r.status_code<500: break
        except requests.RequestException as err: print(type(err).__name__)
        time.sleep(2**trial)
    raise RuntimeError('Upload failed')
for kind,filename,url in [('source','Knightspeed-4.0.1-source.zip','/source'),('apk','Knightspeed-4.0.1.apk','/download')]:
    data=pathlib.Path(filename).read_bytes()
    sha=hashlib.sha256(data).hexdigest()
    step=4194304
    meta={'kind':kind,'id':sha}
    def upload(i):
        send(dict(meta,part=i),data=data[i*step:(i+1)*step])
        print('Part',i,'complete')
    count=(len(data)+step-1)//step
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(pool.map(upload,range(count)))
    send(meta,json={'count':count,'size':len(data),'version':'4.0.1'})
    print('Published',kind,sha)
    r=requests.get(base+url,timeout=100)
    r.raise_for_status()
    if hashlib.sha256(r.content).hexdigest()!=sha: raise RuntimeError('Download mismatch')
    print('Verified',len(r.content))
