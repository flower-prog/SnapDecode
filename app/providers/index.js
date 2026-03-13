const { analyzeWithOpenAICompatible } = require('./openai-compatible');
const { analyzeWithAnthropic } = require('./anthropic');
const { analyzeWithGemini } = require('./gemini');

function buildPrompt(config, mode) {
  if (mode === 'code') {
    return {
      system: config.prompts.codeSystem,
      user: config.prompts.codeUser,
    };
  }
  return {
    system: config.prompts.translateSystem,
    user: config.prompts.translateUser,
  };
}

function getProviderSequence(config, preferredProviderName) {
  const names = [];
  if (preferredProviderName) names.push(preferredProviderName);
  if (config.providers.current) names.push(config.providers.current);
  for (const fallback of config.providers.fallback || []) {
    names.push(fallback);
  }
  return [...new Set(names)];
}

async function callProvider({ providerName, provider, prompt, imageBase64, config }) {
  switch (provider.type) {
    case 'openai-compatible':
      return analyzeWithOpenAICompatible({ providerName, provider, prompt, imageBase64, config });
    case 'anthropic':
      return analyzeWithAnthropic({ providerName, provider, prompt, imageBase64, config });
    case 'gemini':
      return analyzeWithGemini({ providerName, provider, prompt, imageBase64, config });
    default:
      throw new Error(`不支持的 provider type: ${provider.type}`);
  }
}

async function analyzeImage({ config, imageBase64, mode = 'translate', providerName }) {
  const sequence = getProviderSequence(config, providerName);
  const prompt = buildPrompt(config, mode);
  const errors = [];

  for (const name of sequence) {
    const provider = config.providers[name];
    if (!provider || provider.enabled === false) continue;

    try {
      const result = await callProvider({ providerName: name, provider, prompt, imageBase64, config });
      return {
        ...result,
        mode,
      };
    } catch (error) {
      errors.push(`${name}: ${error.message}`);
    }
  }

  throw new Error(errors.length ? errors.join(' | ') : '没有可用的 provider');
}

module.exports = {
  analyzeImage,
};
