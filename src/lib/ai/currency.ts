// Reject foreign currencies before reserving quota or trusting model output.
// ICU supplies ISO currency codes; aliases cover names and non-ISO crypto units.
const foreignCodes = new Set(Intl.supportedValuesOf('currency').filter(code => code !== 'MMK'));
const foreignNames = /\b(?:dollars?|euros?|baht|yen|yuan|renminbi|rupees?|pounds?|sterling|ringgit|dong|won|pesos?|riyals?|dirhams?|bitcoin|ethereum|crypto|btc|eth|usdt|usdc|rmb|ntd)\b|ဒေါ်လာ|ယူရို|ဘတ်(?:ငွေ)?|ယန်း|ယွမ်|ရူပီး|ပေါင်(?:ငွေ|စတာလင်)|ရင်းဂစ်|ဝမ်|ဒေါင်|ပီဆို/iu;
export function assertMmkExtraction(text: string) {
  // MMK, kyat, ကျပ် and K are supported; currency symbols are ambiguous.
  // Even mixed MMK/foreign requests require clarification, never implicit FX.
  if (/\p{Sc}/u.test(text) || foreignNames.test(text) || /\d+\.\d+/.test(text)) {
    throw new Error('AI_CLARIFICATION_REQUIRED');
  }
  // Split letter tokens to cover attached amounts (JPY5000 / 5000sgd).
  for (const token of text.match(/[a-z]+/gi) ?? []) {
    if (foreignCodes.has(token.toUpperCase())) throw new Error('AI_CLARIFICATION_REQUIRED');
  }
}
