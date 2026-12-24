import { access, cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const out = resolve(root, 'out');
const dist = resolve(root, 'dist');
await Promise.all(['index.html', 'admin/index.html', 'admin/login/index.html'].map(file => access(join(out, file))));
const work = await mkdtemp(join(tmpdir(), 'portofolio-cpanel-'));
const publicDir = join(work, 'public_html');
const privateDir = join(work, 'private-files');
const target = join(dist, 'portofolio-cpanel.zip');

try {
  await mkdir(publicDir);
  await mkdir(privateDir);
  await cp(out, publicDir, { recursive: true });
  await cp(join(root, 'backend/api'), join(publicDir, 'api'), { recursive: true });
  await writeFile(join(publicDir, '.htaccess'),
    'Options -Indexes -MultiViews\nDirectoryIndex index.html index.php\nErrorDocument 404 /404.html\n');
  await cp(join(root, 'backend/migrations'), privateDir, { recursive: true });
  await cp(join(root, 'backend/config/config.example.php'), join(privateDir, 'portfolio-config.example.php'));
  await cp(join(root, 'backend/tools/create-admin.php'), join(privateDir, 'create-admin.php'));
  await cp(join(root, 'backend/tools/seed-demo.php'), join(privateDir, 'seed-demo.php'));
  await cp(join(root, 'src/data/demo-english.json'), join(privateDir, 'demo-english.json'));
  await cp(join(root, 'README.md'), join(work, 'README.md'));
  await mkdir(dist, { recursive: true });
  const stagedZip = join(work, 'package.zip');
  const result = spawnSync('zip', ['-q', '-r', stagedZip, 'public_html', 'private-files', 'README.md'], { cwd: work, stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Gagal membuat ZIP. Pastikan perintah zip tersedia.');
  await cp(stagedZip, target);
  console.log(target);
} finally {
  await rm(work, { recursive: true, force: true });
}
