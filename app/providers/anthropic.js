function normalizeAnthropicText(content) {
  if (!Array.isArray(content)) return '';
  return content
    .map((item) => {
      if (item?.type === 'text') return item.text || '';
      return '';
    })
    .join('\n')
    .trim();
}

async function analyzeWithAnthropic({ providerName, provider, prompt, imageBase64, config }) {
  const baseUrl = String(provider.baseUrl || 'https://api.anthropic.com').replace(/\/$/, '');
  if (!provider.apiKey) {
    throw new Error(`Provider ${providerName} 缺少 apiKey`);
  }

  const response = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': provider.apiKey,
      'anthropic-version': provider.anthropicVersion || '2023-06-01',
      ...(provider.headers || {}),
    },
    body: JSON.stringify({
      model: provider.model,
      system: prompt.system,
      temperature: config.behavior.temperature,
      max_tokens: config.behavior.maxTokens,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: 'image/png',
                data: imageBase64,
              },
            },
            {
              type: 'text',
              text: prompt.user,
            },
          ],
        },
      ],
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error?.message || payload.message || `HTTP ${response.status}`);
  }

  const text = normalizeAnthropicText(payload.content);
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
  analyzeWithAnthropic,
};
