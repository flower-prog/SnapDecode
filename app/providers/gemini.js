function normalizeGeminiText(payload) {
  const parts = payload.candidates?.[0]?.content?.parts || [];
  return parts
    .map((part) => part?.text || '')
    .join('\n')
    .trim();
}

async function analyzeWithGemini({ providerName, provider, prompt, imageBase64, config }) {
  const baseUrl = String(provider.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  if (!provider.apiKey) {
    throw new Error(`Provider ${providerName} 缺少 apiKey`);
  }

  const url = `${baseUrl}/v1beta/models/${encodeURIComponent(provider.model)}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(provider.headers || {}),
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: prompt.system }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt.user },
            {
              inlineData: {
                mimeType: 'image/png',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: config.behavior.temperature,
        maxOutputTokens: config.behavior.maxTokens,
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error?.message || payload.message || `HTTP ${response.status}`);
  }

  const text = normalizeGeminiText(payload);
  if (!text) {
    throw new Error(`Provider ${providerName} 返回了空内容`);
  }

  return {
    provider: providerName,
    model: provider.model,
    text,
    raw: payload,
  };
}

module.exports = {
  analyzeWithGemini,
};
