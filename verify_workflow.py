"""Install playwright, then run python verify_workflow.py. Add --live for the published preview."""
import os,sys,threading,http.server,json,tempfile
from functools import partial
from pathlib import Path as P
from playwright.sync_api import sync_playwright,expect
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(P(__file__).resolve().parent)))
threading.Thread(target=server.serve_forever,daemon=True).start()
n='Replay'
with tempfile.TemporaryDirectory() as temp:
 url='http://127.0.0.1:'+str(server.server_port)+'/'
 if '--live' in sys.argv:
  url='https://icecubesaad.github.io/replay-checkout/'
 with sync_playwright() as pl:
  b=pl.chromium.launch(channel=os.getenv('PW_CHANNEL') or None,headless=True)
  for w in [1440,390]:
   p=b.new_page(viewport={'width':w,'height':920},device_scale_factor=1)
   errors=[]
   p.on('pageerror',lambda ex:errors.append(str(ex)[:140]))
   p.on('response',lambda r: print('asset',r.status,r.url[:120]) if r.status>=400 and '/api/' not in r.url else None)
   p.set_default_timeout(20000)
   p.goto(url)
   def snap(l):
    p.wait_for_timeout(300)
    p.screenshot(path=str(P(os.getenv('PROOF_DIR',temp),f'{n}-{l}-{w}.png')),animations='disabled')
    assert p.evaluate('document.documentElement.scrollWidth')<=w+1
   try:
    p.click('#sampleBtn')
    expect(p.locator('#reduceBtn')).to_be_visible()
    expect(p.locator('#findingText')).to_contain_text('29.48')
    p.click('#reduceBtn')
    expect(p.locator('.timeline-legend')).to_contain_text('6 steps reduced to 4')
    expect(p.locator('#findingText')).to_contain_text('28.80')
    p.locator('#reduceBtn').scroll_into_view_if_needed()
    snap('proof')
    with p.expect_download() as download:
     p.click('#exportReportBtn')
    report=P(download.value.path()).read_text()
    assert '29.48' in report and '28.80' in report
    p.click('#undoBtn')
    expect(p.locator('#stepCounter')).to_contain_text('06')
    p.reload()
    expect(p.locator('#stepCounter')).to_contain_text('06')

    assert not errors,errors
    print(n,w,'verified',flush=True)
   except:
    print(errors,p.locator('body').inner_text()[:1300],flush=True)
    raise
   p.close()
  b.close()
 server.shutdown()
