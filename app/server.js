const http = require('http');
const { URL } = require('url');

function json(res, statusCode, data, corsEnabled = false) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
  };
  if (corsEnabled) {
    headers['Access-Control-Allow-Origin'] = '*';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, OPTIONS';
  }
  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(data, null, 2));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 20 * 1024 * 1024) {
        reject(new Error('请求体过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error('JSON 解析失败'));
      }
    });
    req.on('error', reject);
  });
}

function createApiServer({ getConfig, setConfig, analyzeBase64, startCapture, getLastResult }) {
  let server = null;

  function start() {
    const config = getConfig();
    if (!config.api?.enabled) return null;

    server = http.createServer(async (req, res) => {
      const currentConfig = getConfig();
      const corsEnabled = !!currentConfig.api?.cors;
      const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);

      if (req.method === 'OPTIONS') {
        return json(res, 204, {}, corsEnabled);
      }

      try {
        if (req.method === 'GET' && url.pathname === '/health') {
          return json(res, 200, { ok: true, name: currentConfig.app?.name || 'Photos Agent' }, corsEnabled);
        }

        if (req.method === 'GET' && url.pathname === '/config') {
          return json(res, 200, currentConfig, corsEnabled);
        }

        if (req.method === 'PUT' && url.pathname === '/config') {
          const patch = await readBody(req);
          const next = setConfig(patch);
          return json(res, 200, { ok: true, config: next }, corsEnabled);
        }

        if (req.method === 'POST' && url.pathname === '/analyze') {
          const body = await readBody(req);
          if (!body.imageBase64) {
            return json(res, 400, { ok: false, error: '缺少 imageBase64' }, corsEnabled);
          }
          const result = await analyzeBase64({
            imageBase64: body.imageBase64,
            mode: body.mode || 'translate',
            providerName: body.providerName,
          });
          return json(res, 200, { ok: true, result }, corsEnabled);
        }

        if (req.method === 'POST' && url.pathname === '/capture') {
          const body = await readBody(req);
          await startCapture(body.mode || null);
          return json(res, 202, { ok: true, started: true }, corsEnabled);
        }

        if (req.method === 'GET' && url.pathname === '/last-result') {
          return json(res, 200, { ok: true, result: getLastResult() }, corsEnabled);
        }

        return json(res, 404, { ok: false, error: 'Not found' }, corsEnabled);
      } catch (error) {
        return json(res, 500, { ok: false, error: error.message }, corsEnabled);
      }
    });

    server.listen(config.api.port, config.api.host, () => {
      console.log(`[photos-agent] API listening at http://${config.api.host}:${config.api.port}`);
    });

    return server;
  }

  function stop() {
    if (server) {
      server.close();
      server = null;
    }
  }

  return {
    start,
    stop,
  };
}

module.exports = {
  createApiServer,
};
