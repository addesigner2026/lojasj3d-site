const { aplicarHeadersSeguranca, sendJson } = require("./_security");

module.exports = function handler(req, res) {
  aplicarHeadersSeguranca(req, res, "GET, OPTIONS");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  return sendJson(res, 200, {
    status: "online",
    servidor: "Loja SJ 3D (Vercel Serverless)",
    plataforma: "Vercel",
    banco: "Supabase Cloud",
    horario: new Date().toISOString()
  });
};
