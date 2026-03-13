function normalizeTextFromOpenAI(content) {
  if (!content) return '';
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (!item) return '';
        if (typeof item === 'string') return item;
        if (item.type === 'text') return item.text || '';
        return item.text || item.content || '';
      })
      .join('\n')
      .trim();
  }
  return String(content).trim();
}

async function analyzeWithOpenAICompatible({ providerName, provider, prompt, imageBase64, config }) {
  const baseUrl = String(provider.baseUrl || '').replace(/\/$/, '');
  if (!baseUrl) {
    throw new Error(`Provider ${providerName} 缺少 baseUrl`);
  }
  if (!provider.apiKey) {
    throw new Error(`Provider ${providerName} 缺少 apiKey`);
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
      ...(provider.headers || {}),
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: config.behavior.temperature,
      max_tokens: config.behavior.maxTokens,
      messages: [
        {
          role: 'system',
          content: prompt.system,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt.user,
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/png;base64,${imageBase64}`,
                detail: provider.imageDetail || 'auto',
              },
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

  const message = payload.choices?.[0]?.message;
  const text = normalizeTextFromOpenAI(message?.content);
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
  analyzeWithOpenAICompatible,
};
