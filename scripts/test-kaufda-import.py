"""Exercise the KaufDA migration against a disposable PostgreSQL database."""
import os, pathlib, subprocess, time, uuid
root = pathlib.Path(__file__).resolve().parent.parent
name = 'together-kaufda-test-' + uuid.uuid4().hex[:8]
def run(*args, check=True):
    return subprocess.run(['docker', '--host=unix:///var/run/docker.sock', *args], capture_output=True, text=True, check=check)
try:
    run('run','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','-d','postgres:17-alpine')
    for _ in range(60):
        if run('exec',name,'pg_isready','-U','postgres',check=False).returncode == 0: break
        time.sleep(.5)
    else: raise RuntimeError('PostgreSQL did not start')
    run('cp',str(root / 'supabase'),name+':/tmp/supabase')
    run('cp',str(root / 'tests'),name+':/tmp/tests')
    result=run('exec',name,'psql','-X','-q','-U','postgres','-v','ON_ERROR_STOP=1','-f','/tmp/tests/sql/kaufda_import.sql')
    print('KaufDA SQL test passed:',result.stdout.strip().splitlines()[-2:])
    fixtures = list(filter(None, os.environ.get('KAUFDA_PAGES_FIXTURES', '').split(':')))
    for fixture in fixtures:
        run('cp', fixture, name+':/tmp/pages.json')
        result=run('exec',name,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-c',"select public.kaufda_parse_pages(pg_read_file('/tmp/pages.json'), (select q from public.kaufda_import_queue q where stage='pages' and brochure_id is not null order by id limit 1));")
        print('Actual brochure: imported', result.stdout.strip(), 'fixed-price offers')
except subprocess.CalledProcessError as error:
    raise RuntimeError(error.stderr) from error
finally:
    run('rm','-f','-v',name,check=False)
