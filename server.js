const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function writeFileSafe(filePath, data) {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  await fs.promises.writeFile(filePath, data);
}

async function generateTemplates({ outputName, files }) {
  const safeOutputName = sanitizeFileName(outputName || 'templates');
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'tmpl-gen-'));
  const inputDir = path.join(tmpDir, 'inputs');
  const outputDir = path.join(tmpDir, 'templates');

  try {
    await fs.promises.mkdir(inputDir, { recursive: true });
    await fs.promises.mkdir(outputDir, { recursive: true });

    if (Array.isArray(files)) {
      for (const file of files) {
        if (!file || !file.name || !file.content) {
          continue;
        }
        const safeName = sanitizeFileName(file.name);
        const fileBuffer = Buffer.from(file.content, 'base64');
        await writeFileSafe(path.join(inputDir, safeName), fileBuffer);
        await writeFileSafe(path.join(outputDir, 'uploads', safeName), fileBuffer);
      }
    }

    const timestamp = new Date().toISOString();
    const summaryLines = [
      'Template Generation Summary',
      '===========================',
      `Generated at: ${timestamp}`,
      '',
      'Files included:'
    ];

    const providedFiles = (files || []).filter(f => f && f.name);
    if (providedFiles.length === 0) {
      summaryLines.push('  (no input files were provided)');
    } else {
      for (const file of providedFiles) {
        summaryLines.push(`  - ${file.name}`);
      }
    }

    await writeFileSafe(
      path.join(outputDir, 'TemplateSummary.txt'),
      summaryLines.join('\n') + '\n'
    );

    const config = {
      outputName: safeOutputName,
      generatedAt: timestamp,
      inputFiles: providedFiles.map(f => ({ name: f.name, size: f.size || null, type: f.type || null }))
    };

    await writeFileSafe(
      path.join(outputDir, 'TemplateConfig.json'),
      JSON.stringify(config, null, 2)
    );

    const tarballName = `${safeOutputName || 'templates'}-package.tar.gz`;
    const tarballPath = path.join(tmpDir, tarballName);

    await new Promise((resolve, reject) => {
      execFile('tar', ['-czf', tarballPath, '-C', tmpDir, 'templates'], (error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });

    const archive = await fs.promises.readFile(tarballPath);
    return { archive, fileName: tarballName, tmpDir };
  } catch (error) {
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
    throw error;
  }
}

function serveStatic(req, res) {
  let reqPath = new URL(req.url, `http://${req.headers.host}`).pathname;
  if (reqPath === '/') {
    reqPath = '/index.html';
  }
  const normalizedPath = path
    .normalize(reqPath)
    .replace(/^([/\\])+/, '')
    .replace(/^((\.\.)[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, normalizedPath);

  fs.promises
    .stat(filePath)
    .then((stats) => {
      if (stats.isDirectory()) {
        return path.join(filePath, 'index.html');
      }
      return filePath;
    })
    .then((resolvedPath) => fs.promises.readFile(resolvedPath))
    .then((content) => {
      const ext = path.extname(reqPath).toLowerCase();
      const mimeTypes = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8'
      };
      res.writeHead(200, {
        'Content-Type': mimeTypes[ext] || 'application/octet-stream',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(content);
    })
    .catch(() => {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      });
      res.end('Not found');
    });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
    });
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/generate') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 50 * 1024 * 1024) {
        body = '';
        req.socket.destroy();
      }
    });

    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        if (!payload.outputName || typeof payload.outputName !== 'string') {
          sendJson(res, 400, { message: 'An output name is required.' });
          return;
        }

        const result = await generateTemplates(payload);
        res.writeHead(200, {
          'Content-Type': 'application/gzip',
          'Content-Disposition': `attachment; filename="${result.fileName}"`,
          'Content-Length': result.archive.length,
          'Access-Control-Allow-Origin': '*'
        });
        res.end(result.archive, () => {
          fs.promises.rm(result.tmpDir, { recursive: true, force: true }).catch(() => {});
        });
      } catch (error) {
        console.error('Generation error:', error);
        sendJson(res, 500, { message: 'Failed to generate templates', details: error.message });
      }
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { status: 'ok' });
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`Template generator server running on port ${PORT}`);
});
