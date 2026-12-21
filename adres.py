import os,pathlib
yeni=os.environ.get('RENDER_EXTERNAL_URL','').rstrip('/')
if yeni and yeni!='https://hisar-uygulamalar.onrender.com':
    for p in pathlib.Path('.').rglob('*'):
        if p.suffix in ('.html','.js') and '.git' not in p.parts:
            t=p.read_text(encoding='utf-8');s=t.replace('https://hisar-uygulamalar.onrender.com',yeni)
            if s!=t:p.write_text(s,encoding='utf-8')
